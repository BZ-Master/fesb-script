import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import authRoutes from './routes/auth.js';
import courseRoutes from './routes/courses.js';
import scriptRoutes from './routes/scripts.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors({ origin: 'http://localhost:5173' }));
app.use(express.json());

// Javni pristup uploadanim datotekama
app.use('/uploads', express.static(path.join(process.cwd(), 'uploads')));

// API Rute
app.use('/api/auth', authRoutes);
app.use('/api/courses', courseRoutes);
app.use('/api/scripts', scriptRoutes);

app.get('/api/health', (req, res) => {
  res.json({ status: 'OK', message: 'FESB-Script backend uspješno radi!' });
});

app.listen(PORT, () => {
  console.log(`Server je pokrenut na: http://localhost:${PORT}`);
});