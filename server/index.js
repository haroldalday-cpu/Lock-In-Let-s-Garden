import 'dotenv/config';
import express from 'express';
import categoriesRouter from './routes/categories.js';

const app = express();

app.use(express.json());

const PORT = process.env.PORT || 3000;

app.get('/api/health', (req, res) => {
  res.json({ status: 'healthy' });
});

app.use('/api/categories', categoriesRouter);

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
