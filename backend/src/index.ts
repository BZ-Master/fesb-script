import express, { NextFunction, Request, Response } from 'express';
import cors from 'cors';
import fs from 'fs';
import path from 'path';
import multer from 'multer';
import { config } from './config.js';
import { HttpError } from './lib/http.js';
import { ensureStorage, storageName } from './lib/files.js';
import authRoutes from './routes/auth.js';
import courseRoutes from './routes/courses.js';
import scriptRoutes from './routes/scripts.js';
import commentRoutes from './routes/comments.js';
import userRoutes from './routes/users.js';

const app = express();

app.disable('x-powered-by');
app.use(cors({ origin: config.corsOrigin }));
app.use(express.json({ limit: '100kb' }));

// Osnovna sigurnosna zaglavlja
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

// API rute
app.get('/api/health', (_req, res) => {
  res.json({ status: 'OK', message: 'FESB/SCRIPT poslužitelj radi.' });
});
app.use('/api/auth', authRoutes);
app.use('/api', courseRoutes); // /api/degrees, /api/courses
app.use('/api/scripts', scriptRoutes);
app.use('/api/comments', commentRoutes);
app.use('/api', userRoutes); // /api/users/me, /api/admin/...

app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'Nepostojeća API ruta.' });
});

// U produkciji poslužitelj isporučuje i izgrađeni frontend (jednostranična aplikacija).
if (fs.existsSync(config.frontendDist)) {
  app.use(express.static(config.frontendDist));
  app.get(/^(?!\/api).*/, (_req, res) => {
    res.sendFile(path.join(config.frontendDist, 'index.html'));
  });
}

// Centralna obrada grešaka – korisnik uvijek dobiva jasnu poruku (NZ-05).
app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof HttpError) {
    res.status(err.status).json({ error: err.message });
    return;
  }
  if (err instanceof multer.MulterError) {
    const message =
      err.code === 'LIMIT_FILE_SIZE'
        ? 'Datoteka je prevelika. Najveća dopuštena veličina je 10 MB.'
        : err.code === 'LIMIT_UNEXPECTED_FILE'
          ? 'Neočekivano polje datoteke. Pošaljite jednu datoteku u polju "file".'
          : 'Greška pri učitavanju datoteke.';
    res.status(400).json({ error: message });
    return;
  }
  if (err instanceof SyntaxError && 'body' in err) {
    res.status(400).json({ error: 'Neispravan format zahtjeva (JSON).' });
    return;
  }
  console.error(err);
  res.status(500).json({ error: 'Došlo je do greške na poslužitelju. Pokušajte ponovno.' });
});

ensureStorage()
  .catch((e) => console.error(`[upozorenje] ${(e as Error).message}`))
  .finally(() => {
    app.listen(config.port, () => {
      console.log(`FESB/SCRIPT poslužitelj pokrenut na http://localhost:${config.port}`);
      console.log(`Pohrana datoteka: ${storageName}`);
    });
  });
