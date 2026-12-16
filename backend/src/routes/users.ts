// Modul za upravljanje korisnicima (profil) i modul za administracijsko upravljanje.
import { Router } from 'express';
import bcrypt from 'bcrypt';
import { prisma } from '../lib/prisma.js';
import { badRequest, notFound, requireId, unauthorized, wrap } from '../lib/http.js';
import { removeStoredFile } from '../lib/files.js';
import { AuthRequest, requireAdmin, requireAuth } from '../middlewares/auth.js';

const router = Router();

/** PROFIL: GET /api/users/me – osobni podaci i statistika. */
router.get(
  '/users/me',
  requireAuth,
  wrap<AuthRequest>(async (req, res) => {
    const u = await prisma.user.findUniqueOrThrow({
      where: { id: req.user!.id },
      select: {
        id: true,
        username: true,
        email: true,
        admin: true,
        createdAt: true,
        _count: { select: { scripts: true, favorites: true, comments: true, ratings: true } },
      },
    });
    const downloads = await prisma.script.aggregate({ where: { userId: u.id }, _sum: { downloads: true } });
    res.json({
      id: u.id,
      username: u.username,
      email: u.email,
      admin: u.admin,
      createdAt: u.createdAt,
      stats: {
        scripts: u._count.scripts,
        favorites: u._count.favorites,
        comments: u._count.comments,
        ratings: u._count.ratings,
        downloads: downloads._sum.downloads ?? 0,
      },
    });
  }),
);

/** PROMJENA LOZINKE: PUT /api/users/me/password { currentPassword, newPassword } */
router.put(
  '/users/me/password',
  requireAuth,
  wrap<AuthRequest>(async (req, res) => {
    const current = String(req.body?.currentPassword ?? '');
    const next = String(req.body?.newPassword ?? '');
    if (next.length < 8 || next.length > 72) throw badRequest('Nova lozinka mora imati 8–72 znaka.');
    const user = await prisma.user.findUniqueOrThrow({ where: { id: req.user!.id } });
    if (!(await bcrypt.compare(current, user.password))) throw unauthorized('Trenutna lozinka nije ispravna.');
    await prisma.user.update({ where: { id: user.id }, data: { password: await bcrypt.hash(next, 10) } });
    res.json({ ok: true });
  }),
);

// ---------------- Administracija ----------------

/** Pregled sustava: GET /api/admin/stats */
router.get(
  '/admin/stats',
  requireAdmin,
  wrap(async (_req, res) => {
    const [users, scripts, comments, ratings, downloads] = await Promise.all([
      prisma.user.count(),
      prisma.script.count(),
      prisma.comment.count(),
      prisma.rating.count(),
      prisma.script.aggregate({ _sum: { downloads: true } }),
    ]);
    res.json({ users, scripts, comments, ratings, downloads: downloads._sum.downloads ?? 0 });
  }),
);

/** Svi komentari (najnoviji prvi) za moderiranje: GET /api/admin/comments?search= */
router.get(
  '/admin/comments',
  requireAdmin,
  wrap(async (req, res) => {
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
    const comments = await prisma.comment.findMany({
      where: search ? { text: { contains: search, mode: 'insensitive' } } : {},
      orderBy: { publishDate: 'desc' },
      take: 200,
      include: {
        user: { select: { id: true, username: true } },
        script: { select: { id: true, title: true } },
      },
    });
    res.json(
      comments.map((c) => ({
        id: c.id,
        text: c.text,
        publishDate: c.publishDate,
        editDate: c.editDate,
        author: c.user,
        script: c.script,
      })),
    );
  }),
);

/** Svi korisnici: GET /api/admin/users */
router.get(
  '/admin/users',
  requireAdmin,
  wrap(async (_req, res) => {
    const users = await prisma.user.findMany({
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        username: true,
        email: true,
        admin: true,
        createdAt: true,
        _count: { select: { scripts: true, comments: true } },
      },
    });
    res.json(users.map(({ _count, ...u }) => ({ ...u, scriptCount: _count.scripts, commentCount: _count.comments })));
  }),
);

/** Dodjela / oduzimanje administratorske uloge: PATCH /api/admin/users/:id { admin: boolean } */
router.patch(
  '/admin/users/:id',
  requireAdmin,
  wrap<AuthRequest>(async (req, res) => {
    const id = requireId(req.params.id, 'ID korisnika');
    if (typeof req.body?.admin !== 'boolean') throw badRequest('Polje "admin" mora biti true ili false.');
    if (id === req.user!.id && req.body.admin === false) throw badRequest('Ne možete sami sebi oduzeti administratorsku ulogu.');
    const user = await prisma.user.update({ where: { id }, data: { admin: req.body.admin } }).catch(() => {
      throw notFound('Korisnik ne postoji.');
    });
    res.json({ id: user.id, admin: user.admin });
  }),
);

/** Brisanje korisnika (i svih njegovih skripti, datoteka, komentara, ocjena): DELETE /api/admin/users/:id */
router.delete(
  '/admin/users/:id',
  requireAdmin,
  wrap<AuthRequest>(async (req, res) => {
    const id = requireId(req.params.id, 'ID korisnika');
    if (id === req.user!.id) throw badRequest('Ne možete obrisati vlastiti račun iz administracije.');
    const files = await prisma.file.findMany({ where: { script: { userId: id } }, select: { directory: true } });
    await prisma.user.delete({ where: { id } }).catch(() => {
      throw notFound('Korisnik ne postoji.');
    });
    files.forEach((f) => removeStoredFile(f.directory));
    res.status(204).end();
  }),
);

export default router;
