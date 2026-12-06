import { Router } from 'express';
import { prisma } from '../lib/prisma.js';
import { authenticateToken } from '../middlewares/auth.js';

const router = Router();

// DOHVAT SVIH KOLEGIJA: GET /api/courses?study=Računarstvo&year=1
router.get('/', async (req, res) => {
  try {
    const { study, year } = req.query;

    const courses = await prisma.course.findMany({
      where: {
        ...(study ? { study: String(study) } : {}),
        ...(year ? { year: Number(year) } : {}),
      },
      include: {
        _count: { select: { scripts: true } }, // Vraća i broj skripti po kolegiju
      },
      orderBy: [{ year: 'asc' }, { semester: 'asc' }, { name: 'asc' }],
    });

    res.json(courses);
  } catch (error) {
    res.status(500).json({ error: 'Greška pri dohvatu kolegija.' });
  }
});

// DODAVANJE KOLEGIJA: POST /api/courses (zahtijeva prijavu)
router.post('/', authenticateToken, async (req, res) => {
  try {
    const { name, code, year, semester, study } = req.body;

    if (!name || !year || !semester || !study) {
      return res.status(400).json({ error: 'Naziv, godina, semestar i smjer su obavezni.' });
    }

    const course = await prisma.course.create({
      data: {
        name,
        code: code || null,
        year: Number(year),
        semester: Number(semester),
        study,
      },
    });

    res.status(201).json(course);
  } catch (error) {
    res.status(500).json({ error: 'Greška pri kreiranju kolegija.' });
  }
});

export default router;