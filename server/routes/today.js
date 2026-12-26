import { Router } from 'express';
import { and, asc, eq, gte, lte } from 'drizzle-orm';
import { db } from '../db/index.js';
import { categories, dayRecords, taskLogs, tasks } from '../db/schema.js';
import { addDays, weekStart } from '../lib/dates.js';
import { closeOutDays, getStreaks } from '../services/closeOut.js';
import { isActive, isCompleted, isDue } from '../services/scoring.js';
import { getSettings, todayFor } from '../services/settings.js';

const router = Router();

/**
 * Everything the Today page needs: today's tasks with their logs, weekly-quota progress,
 * and streaks. Closes out any finished days first.
 */
router.get('/', async (req, res) => {
  const settingsRow = await getSettings();
  const today = todayFor(settingsRow);
  await closeOutDays(today, settingsRow);

  const monday = weekStart(today);
  const [allTasks, cats, weekLogs, [todayRecord], [yesterdayRecord]] = await Promise.all([
    db.select().from(tasks).orderBy(asc(tasks.categoryId), asc(tasks.id)),
    db.select().from(categories),
    db
      .select()
      .from(taskLogs)
      .where(and(gte(taskLogs.date, monday), lte(taskLogs.date, today))),
    db.select().from(dayRecords).where(eq(dayRecords.date, today)),
    db
      .select()
      .from(dayRecords)
      .where(eq(dayRecords.date, addDays(today, -1))),
  ]);

  const categoryById = new Map(cats.map((c) => [c.id, c]));
  const todayLogs = new Map(weekLogs.filter((l) => l.date === today).map((l) => [l.taskId, l]));

  const items = allTasks
    .filter((t) => (t.frequency === 'times_per_week' ? isActive(t, today) : isDue(t, today)))
    .map((task) => {
      const log = todayLogs.get(task.id) ?? null;
      const item = {
        ...task,
        category: categoryById.get(task.categoryId) ?? null,
        log: log && { value: log.value, proofNote: log.proofNote, loggedAt: log.loggedAt },
        completed: isCompleted(task, log),
        weekly: null,
      };
      if (task.frequency === 'times_per_week') {
        const doneDays = weekLogs.filter(
          (l) => l.taskId === task.id && isCompleted(task, l),
        ).length;
        item.weekly = { done: doneDays, target: task.timesPerWeek };
      }
      return item;
    });

  const requiredToday = items.filter((i) => i.isRequired && i.frequency !== 'times_per_week');
  const requiredDone = requiredToday.filter((i) => i.completed).length;
  const todayComplete = requiredToday.length > 0 && requiredDone === requiredToday.length;

  // `beforeToday` lets the page update the streak itself as tasks are ticked off.
  const beforeToday = await getStreaks(false);
  const current = beforeToday.current + (todayComplete ? 1 : 0);

  res.json({
    date: today,
    weekStart: monday,
    locked: Boolean(todayRecord), // only if the day deadline was moved back after close-out
    tasks: items,
    summary: { required: requiredToday.length, requiredDone, complete: todayComplete },
    yesterday: yesterdayRecord ?? null,
    streak: { current, best: Math.max(beforeToday.best, current), beforeToday },
  });
});

export default router;
