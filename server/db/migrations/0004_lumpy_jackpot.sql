ALTER TYPE "public"."day_status" ADD VALUE 'rest';--> statement-breakpoint
ALTER TABLE "tasks" ADD COLUMN "requires_note" boolean DEFAULT false NOT NULL;