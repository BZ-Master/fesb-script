import { Router } from 'express';
import multer from 'multer';
import path from 'path';
import { prisma } from '../lib/prisma.js';
import { authenticateToken, AuthRequest } from '../middlewares/auth.js';

const router = Router();

// Konfiguracija spremanja datoteka u uploads/ mapu
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, 'uploads/');
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
    cb(null, uniqueSuffix + path.extname(file.originalname));
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 20 * 1024 * 1024 }, // Maksimalno 20 MB
  fileFilter: (req, file, cb) => {
    const allowed = ['.pdf', '.doc', '.docx', '.zip'];
    const ext = path.extname(file.originalname).toLowerCase();
    if (allowed.includes(ext)) {
      cb(null, true);
    } else {
      cb(new Error('Dopušteni su samo PDF, DOCX i ZIP formati.'));
    }
  },
});

// DOHVAT SVIH SKRIPTI (s pretragom i filterom): GET /api/scripts?courseId=1&search=kolokvij
router.get('/', async (req, res) => {
  try {
    const { courseId, search } = req.query;

    const scripts = await prisma.script.findMany({
      where: {
        ...(courseId ? { courseId: Number(courseId) } : {}),
        ...(search
          ? {
              OR: [
                { title: { contains: String(search) } },
                { description: { contains: String(search) } },
              ],
            }
          : {}),
      },
      include: {
        author: { select: { id: true, name: true } },
        course: { select: { id: true, name: true, study: true, year: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    res.json(scripts);
  } catch (error) {
    res.status(500).json({ error: 'Greška pri dohvatu skripti.' });
  }
});

// UPLOAD NOVE SKRIPTE: POST /api/scripts (zahtijeva prijavu + form-data s poljem "file")
router.post('/', authenticateToken, upload.single('file'), async (req: AuthRequest, res) => {
  try {
    const { title, description, courseId } = req.body;
    const file = req.file;

    if (!file) {
      return res.status(400).json({ error: 'Datoteka skripte je obavezna.' });
    }
    if (!title || !courseId) {
      return res.status(400).json({ error: 'Naslov i ID kolegija su obavezni.' });
    }

    const script = await prisma.script.create({
      data: {
        title,
        description: description || null,
        fileUrl: `/uploads/${file.filename}`,
        fileName: file.originalname,
        authorId: req.user!.userId,
        courseId: Number(courseId),
      },
      include: {
        author: { select: { id: true, name: true } },
        course: true,
      },
    });

    res.status(201).json(script);
  } catch (error) {
    res.status(500).json({ error: 'Greška pri uploadu skripte.' });
  }
});

// PREUZIMANJE SKRIPTE + POVEĆANJE BROJAČA: GET /api/scripts/:id/download
router.get('/:id/download', async (req, res) => {
  try {
    const scriptId = Number(req.params.id);

    const script = await prisma.script.update({
      where: { id: scriptId },
      data: { downloads: { increment: 1 } },
    });

    const filePath = path.join(process.cwd(), script.fileUrl);
    res.download(filePath, script.fileName);
  } catch (error) {
    res.status(404).json({ error: 'Skripta nije pronađena.' });
  }
});

export default router;