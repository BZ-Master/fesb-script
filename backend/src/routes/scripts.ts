// Modul za upravljanje skriptama + ocjenjivanje, favoriti i komentari vezani uz skriptu.
import { Router } from 'express';
import { Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import {
  badRequest,
  forbidden,
  notFound,
  requireId,
  requireText,
  toId,
  wrap,
} from '../lib/http.js';
import { acceptUploadedFile, removeStoredFile, sendStoredFile, StoredFile, upload } from '../lib/files.js';
import { ratingFor, ratingStats, scriptInclude, serializeScript, serializeScripts } from '../lib/scripts.js';
import { AuthRequest, canManage, optionalAuth, requireAuth } from '../middlewares/auth.js';
import { serializeComment } from './comments.js';

const router = Router();

const SORTS = {
  newest: { uploadDate: 'desc' },
  oldest: { uploadDate: 'asc' },
  title_asc: { title: 'asc' },
  title_desc: { title: 'desc' },
  downloads: { downloads: 'desc' },
} satisfies Record<string, Prisma.ScriptOrderByWithRelationInput>;
type SortKey = keyof typeof SORTS | 'rating';

/**
 * POPIS SKRIPTI (FZ-09, FZ-11, FZ-12) – dostupno i gostima.
 * GET /api/scripts?degree=110&semester=1&course=3&search=kolokvij&sort=newest&page=1&pageSize=12
 *   sort: newest | oldest | title_asc | title_desc | downloads | rating
 *   author=<userId> – skripte jednog korisnika
 */
router.get(
  '/',
  optionalAuth,
  wrap<AuthRequest>(async (req, res) => {
    const q = req.query;
    const degree = toId(q.degree);
    const semester = toId(q.semester);
    const course = toId(q.course);
    const author = toId(q.author);
    const search = typeof q.search === 'string' ? q.search.trim().slice(0, 100) : '';
    const sort: SortKey = (typeof q.sort === 'string' && (q.sort in SORTS || q.sort === 'rating') ? q.sort : 'newest') as SortKey;
    const page = Math.max(1, toId(q.page) ?? 1);
    const pageSize = Math.min(50, Math.max(1, toId(q.pageSize) ?? 12));

    const where: Prisma.ScriptWhereInput = {
      ...(course ? { courseId: course } : {}),
      ...(author ? { userId: author } : {}),
      ...(degree || semester
        ? { course: { ...(degree ? { degreeCode: degree } : {}), ...(semester ? { semester } : {}) } }
        : {}),
      ...(search
        ? {
            OR: [
              { title: { contains: search, mode: 'insensitive' } },
              { description: { contains: search, mode: 'insensitive' } },
              { course: { name: { contains: search, mode: 'insensitive' } } },
            ],
          }
        : {}),
    };

    const total = await prisma.script.count({ where });
    let rows;
    if (sort === 'rating') {
      // Sortiranje po prosječnoj ocjeni: dohvat ID-eva, sortiranje po AVG, pa stranica.
      const all = await prisma.script.findMany({ where, select: { id: true, uploadDate: true } });
      const stats = await ratingStats(all.map((s) => s.id));
      all.sort(
        (a, b) =>
          (stats.get(b.id)?.avg ?? 0) - (stats.get(a.id)?.avg ?? 0) ||
          (stats.get(b.id)?.count ?? 0) - (stats.get(a.id)?.count ?? 0) ||
          b.uploadDate.getTime() - a.uploadDate.getTime(),
      );
      const pageIds = all.slice((page - 1) * pageSize, page * pageSize).map((s) => s.id);
      const found = await prisma.script.findMany({ where: { id: { in: pageIds } }, include: scriptInclude });
      rows = pageIds.map((id) => found.find((f) => f.id === id)!).filter(Boolean);
    } else {
      rows = await prisma.script.findMany({
        where,
        include: scriptInclude,
        orderBy: [SORTS[sort], { id: 'desc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      });
    }

    res.json({ items: await serializeScripts(rows, req.user), total, page, pageSize });
  }),
);

/** OMILJENE SKRIPTE prijavljenog korisnika (FZ-13): GET /api/scripts/favorites */
router.get(
  '/favorites',
  requireAuth,
  wrap<AuthRequest>(async (req, res) => {
    const favs = await prisma.favoriteScript.findMany({
      where: { userId: req.user!.id },
      orderBy: { dateAdded: 'desc' },
      include: { script: { include: scriptInclude } },
    });
    const items = await serializeScripts(
      favs.map((f) => f.script),
      req.user,
    );
    res.json(items.map((s, i) => ({ ...s, dateAdded: favs[i].dateAdded })));
  }),
);

/** DETALJI SKRIPTE (FZ-07): GET /api/scripts/:id */
router.get(
  '/:id',
  optionalAuth,
  wrap<AuthRequest>(async (req, res) => {
    const id = requireId(req.params.id, 'ID skripte');
    const script = await prisma.script.findUnique({ where: { id }, include: scriptInclude });
    if (!script) throw notFound('Skripta ne postoji ili je obrisana.');

    const [rating, fav, mine] = await Promise.all([
      ratingFor(id),
      req.user ? prisma.favoriteScript.findUnique({ where: { userId_scriptId: { userId: req.user.id, scriptId: id } } }) : null,
      req.user ? prisma.rating.findUnique({ where: { userId_scriptId: { userId: req.user.id, scriptId: id } } }) : null,
    ]);

    res.json({ ...serializeScript(script, req.user, rating, !!fav), myRating: mine?.value ?? null });
  }),
);

// ---------- Učitavanje, uređivanje i brisanje (FZ-03, FZ-04, FZ-05) ----------

function readScriptFields(body: Record<string, unknown>) {
  return {
    title: requireText(body?.title, 'Naziv', { min: 3, max: 200 }),
    description: requireText(body?.description, 'Opis', { min: 10, max: 5000 }),
    courseId: requireId(body?.courseId, 'kolegij'),
  };
}

async function assertCourseExists(courseId: number) {
  if (!(await prisma.course.findUnique({ where: { id: courseId } }))) throw badRequest('Odabrani kolegij ne postoji.');
}

/** UČITAVANJE SKRIPTE: POST /api/scripts (multipart/form-data: title, description, courseId, file) */
router.post(
  '/',
  requireAuth,
  upload.single('file'),
  wrap<AuthRequest>(async (req, res) => {
    if (!req.file) throw badRequest('Odaberite datoteku (.pdf, .docx ili .pptx, najviše 10 MB).');
    // Najprije provjera polja, pa tek onda spremanje datoteke u pohranu.
    const fields = readScriptFields(req.body);
    await assertCourseExists(fields.courseId);
    const stored = await acceptUploadedFile(req.file);
    try {
      // Script i File spremaju se u jednoj transakciji (okvir za modeliranje, 3.4.2).
      const script = await prisma.script.create({
        data: { ...fields, userId: req.user!.id, file: { create: stored } },
        include: scriptInclude,
      });
      res.status(201).json(serializeScript(script, req.user, { avg: null, count: 0 }, false));
    } catch (err) {
      removeStoredFile(stored.directory);
      throw err;
    }
  }),
);

async function loadOwnedScript(req: AuthRequest) {
  const id = requireId(req.params.id, 'ID skripte');
  const script = await prisma.script.findUnique({ where: { id }, include: { file: true } });
  if (!script) throw notFound('Skripta ne postoji ili je obrisana.');
  if (!canManage(req.user, script.userId)) throw forbidden('Možete mijenjati samo vlastite skripte.');
  return script;
}

/** UREĐIVANJE SKRIPTE: PUT /api/scripts/:id (multipart; datoteka nije obavezna – ako je poslana, zamjenjuje staru) */
router.put(
  '/:id',
  requireAuth,
  upload.single('file'),
  wrap<AuthRequest>(async (req, res) => {
    const existing = await loadOwnedScript(req);
    const fields = readScriptFields(req.body);
    await assertCourseExists(fields.courseId);
    const stored: StoredFile | null = req.file ? await acceptUploadedFile(req.file) : null;
    try {
      const script = await prisma.script.update({
        where: { id: existing.id },
        data: {
          ...fields,
          ...(stored ? { file: { upsert: { create: stored, update: stored } } } : {}),
        },
        include: scriptInclude,
      });
      if (stored && existing.file) removeStoredFile(existing.file.directory);

      const fav = await prisma.favoriteScript.findUnique({
        where: { userId_scriptId: { userId: req.user!.id, scriptId: script.id } },
      });
      res.json(serializeScript(script, req.user, await ratingFor(script.id), !!fav));
    } catch (err) {
      if (stored) removeStoredFile(stored.directory);
      throw err;
    }
  }),
);

/**
 * BRISANJE SKRIPTE: DELETE /api/scripts/:id
 * Briše se i datoteka te (kaskadno u bazi) svi komentari, ocjene i favoriti vezani uz skriptu (FZ-04).
 */
router.delete(
  '/:id',
  requireAuth,
  wrap<AuthRequest>(async (req, res) => {
    const script = await loadOwnedScript(req);
    await prisma.script.delete({ where: { id: script.id } });
    removeStoredFile(script.file?.directory);
    res.status(204).end();
  }),
);

/** PREUZIMANJE (FZ-06, FZ-08, NZ-09): GET /api/scripts/:id/download – dostupno svima */
router.get(
  '/:id/download',
  wrap(async (req, res) => {
    const id = requireId(req.params.id, 'ID skripte');
    const file = await prisma.file.findUnique({ where: { scriptId: id } });
    if (!file) throw notFound('Skripta ili njezina datoteka ne postoji.');
    // Atomarno povećanje brojača u bazi (UPDATE ... SET n = n + 1) prije isporuke,
    // a ako datoteke nema u pohrani, povećanje se poništava (NZ-09).
    await prisma.script.update({ where: { id }, data: { downloads: { increment: 1 } } });
    if (!(await sendStoredFile(res, file))) {
      await prisma.script.update({ where: { id }, data: { downloads: { decrement: 1 } } });
      throw notFound('Datoteka nije pronađena u pohrani.');
    }
  }),
);

// ---------- Ocjenjivanje (FZ-14, FZ-15, FZ-16) ----------

/** PUT /api/scripts/:id/rating  { value: 1–5 } – novi zapis ili izmjena postojećeg; vraća novi prosjek. */
router.put(
  '/:id/rating',
  requireAuth,
  wrap<AuthRequest>(async (req, res) => {
    const scriptId = requireId(req.params.id, 'ID skripte');
    const value = Number(req.body?.value);
    if (!Number.isInteger(value) || value < 1 || value > 5) throw badRequest('Ocjena mora biti cijeli broj od 1 do 5.');
    if (!(await prisma.script.findUnique({ where: { id: scriptId }, select: { id: true } }))) {
      throw notFound('Skripta ne postoji.');
    }
    await prisma.rating.upsert({
      where: { userId_scriptId: { userId: req.user!.id, scriptId } },
      create: { userId: req.user!.id, scriptId, value },
      update: { value },
    });
    const stats = await ratingFor(scriptId);
    res.json({ myRating: value, avgRating: stats.avg, ratingCount: stats.count });
  }),
);

/** DELETE /api/scripts/:id/rating – uklanjanje vlastite ocjene; prosjek se ažurira (NZ-10). */
router.delete(
  '/:id/rating',
  requireAuth,
  wrap<AuthRequest>(async (req, res) => {
    const scriptId = requireId(req.params.id, 'ID skripte');
    await prisma.rating.deleteMany({ where: { userId: req.user!.id, scriptId } });
    const stats = await ratingFor(scriptId);
    res.json({ myRating: null, avgRating: stats.avg, ratingCount: stats.count });
  }),
);

// ---------- Omiljene skripte (FZ-13) ----------

router.post(
  '/:id/favorite',
  requireAuth,
  wrap<AuthRequest>(async (req, res) => {
    const scriptId = requireId(req.params.id, 'ID skripte');
    if (!(await prisma.script.findUnique({ where: { id: scriptId }, select: { id: true } }))) {
      throw notFound('Skripta ne postoji.');
    }
    await prisma.favoriteScript.upsert({
      where: { userId_scriptId: { userId: req.user!.id, scriptId } },
      create: { userId: req.user!.id, scriptId },
      update: {},
    });
    res.json({ isFavorite: true });
  }),
);

router.delete(
  '/:id/favorite',
  requireAuth,
  wrap<AuthRequest>(async (req, res) => {
    const scriptId = requireId(req.params.id, 'ID skripte');
    await prisma.favoriteScript.deleteMany({ where: { userId: req.user!.id, scriptId } });
    res.json({ isFavorite: false });
  }),
);

// ---------- Komentari uz skriptu (FZ-17, FZ-18) ----------

router.get(
  '/:id/comments',
  optionalAuth,
  wrap<AuthRequest>(async (req, res) => {
    const scriptId = requireId(req.params.id, 'ID skripte');
    const comments = await prisma.comment.findMany({
      where: { scriptId },
      orderBy: { publishDate: 'desc' },
      include: { user: { select: { id: true, username: true } } },
    });
    res.json(comments.map((c) => serializeComment(c, req.user)));
  }),
);

router.post(
  '/:id/comments',
  requireAuth,
  wrap<AuthRequest>(async (req, res) => {
    const scriptId = requireId(req.params.id, 'ID skripte');
    const text = requireText(req.body?.text, 'Komentar', { max: 2000 });
    if (!(await prisma.script.findUnique({ where: { id: scriptId }, select: { id: true } }))) {
      throw notFound('Skripta ne postoji.');
    }
    const comment = await prisma.comment.create({
      data: { text, scriptId, userId: req.user!.id },
      include: { user: { select: { id: true, username: true } } },
    });
    res.status(201).json(serializeComment(comment, req.user));
  }),
);

export default router;
