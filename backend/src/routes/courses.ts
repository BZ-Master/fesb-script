// Hijerarhija studijski smjer → semestar → kolegij (FZ-10, NZ-08)
import { Router } from 'express';
import { prisma } from '../lib/prisma.js';
import { badRequest, conflict, notFound, requireId, requireText, wrap } from '../lib/http.js';
import { requireAdmin } from '../middlewares/auth.js';

const router = Router();

/**
 * GET /api/degrees – svi smjerovi s kolegijima grupiranim po semestrima i brojem skripti.
 * Javno (i za goste).
 */
router.get(
  '/degrees',
  wrap(async (_req, res) => {
    const degrees = await prisma.degree.findMany({
      orderBy: { name: 'asc' },
      include: {
        courses: {
          orderBy: [{ semester: 'asc' }, { name: 'asc' }],
          include: { _count: { select: { scripts: true } } },
        },
      },
    });

    res.json(
      degrees.map((d) => {
        const semesters = new Map<number, { id: number; name: string; scriptCount: number }[]>();
        for (const c of d.courses) {
          if (!semesters.has(c.semester)) semesters.set(c.semester, []);
          semesters.get(c.semester)!.push({ id: c.id, name: c.name, scriptCount: c._count.scripts });
        }
        return {
          code: d.code,
          name: d.name,
          scriptCount: d.courses.reduce((sum, c) => sum + c._count.scripts, 0),
          semesters: [...semesters.entries()].map(([semester, courses]) => ({ semester, courses })),
        };
      }),
    );
  }),
);

// ---- Administracija smjerova i kolegija ----

// POST /api/degrees  { code, name }
router.post(
  '/degrees',
  requireAdmin,
  wrap(async (req, res) => {
    const code = requireId(req.body?.code, 'kod smjera');
    const name = requireText(req.body?.name, 'Naziv smjera', { max: 255 });
    if (await prisma.degree.findUnique({ where: { code } })) throw conflict('Smjer s tim kodom već postoji.');
    res.status(201).json(await prisma.degree.create({ data: { code, name } }));
  }),
);

// DELETE /api/degrees/:code
router.delete(
  '/degrees/:code',
  requireAdmin,
  wrap(async (req, res) => {
    const code = requireId(req.params.code, 'kod smjera');
    const scripts = await prisma.script.count({ where: { course: { degreeCode: code } } });
    if (scripts > 0) throw conflict('Smjer ima skripte. Najprije obrišite ili premjestite skripte.');
    await prisma.degree.delete({ where: { code } }).catch(() => {
      throw notFound('Smjer ne postoji.');
    });
    res.status(204).end();
  }),
);

// POST /api/courses  { name, semester, degreeCode }
router.post(
  '/courses',
  requireAdmin,
  wrap(async (req, res) => {
    const name = requireText(req.body?.name, 'Naziv kolegija', { max: 255 });
    const semester = Number(req.body?.semester);
    if (!Number.isInteger(semester) || semester < 1 || semester > 12) throw badRequest('Semestar mora biti broj od 1 do 12.');
    const degreeCode = requireId(req.body?.degreeCode, 'smjer');
    if (!(await prisma.degree.findUnique({ where: { code: degreeCode } }))) throw badRequest('Odabrani smjer ne postoji.');
    const exists = await prisma.course.findFirst({ where: { degreeCode, semester, name } });
    if (exists) throw conflict('Taj kolegij već postoji u odabranom semestru.');
    res.status(201).json(await prisma.course.create({ data: { name, semester, degreeCode } }));
  }),
);

// DELETE /api/courses/:id
router.delete(
  '/courses/:id',
  requireAdmin,
  wrap(async (req, res) => {
    const id = requireId(req.params.id, 'kolegij');
    const scripts = await prisma.script.count({ where: { courseId: id } });
    if (scripts > 0) throw conflict('Kolegij ima skripte. Najprije obrišite ili premjestite skripte.');
    await prisma.course.delete({ where: { id } }).catch(() => {
      throw notFound('Kolegij ne postoji.');
    });
    res.status(204).end();
  }),
);

export default router;
