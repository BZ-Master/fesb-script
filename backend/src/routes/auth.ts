// Modul za registraciju i prijavu (FZ-01, FZ-02)
import { Router } from 'express';
import bcrypt from 'bcrypt';
import { prisma } from '../lib/prisma.js';
import { badRequest, conflict, unauthorized, wrap } from '../lib/http.js';
import { AuthRequest, requireAuth, signToken } from '../middlewares/auth.js';

const router = Router();

const USERNAME_RE = /^[a-zA-Z0-9._-]{3,30}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const publicUser = (u: { id: number; username: string; email: string; admin: boolean }) => ({
  id: u.id,
  username: u.username,
  email: u.email,
  admin: u.admin,
});

// REGISTRACIJA: POST /api/auth/register  { username, email, password }
router.post(
  '/register',
  wrap(async (req, res) => {
    const username = String(req.body?.username ?? '').trim();
    const email = String(req.body?.email ?? '').trim().toLowerCase();
    const password = String(req.body?.password ?? '');

    if (!USERNAME_RE.test(username)) {
      throw badRequest('Korisničko ime mora imati 3–30 znakova (slova, brojevi, točka, crtica ili podvlaka).');
    }
    if (!EMAIL_RE.test(email) || email.length > 255) throw badRequest('Unesite ispravnu e-mail adresu.');
    if (password.length < 8) throw badRequest('Lozinka mora imati najmanje 8 znakova.');
    if (password.length > 72) throw badRequest('Lozinka smije imati najviše 72 znaka.');

    const existing = await prisma.user.findFirst({
      where: { OR: [{ username: { equals: username, mode: 'insensitive' } }, { email }] },
      select: { username: true, email: true },
    });
    if (existing) {
      throw conflict(
        existing.email === email ? 'Račun s tom e-mail adresom već postoji.' : 'To korisničko ime je zauzeto.',
      );
    }

    const user = await prisma.user.create({
      data: { username, email, password: await bcrypt.hash(password, 10) },
    });

    res.status(201).json({ token: signToken(user.id), user: publicUser(user) });
  }),
);

// PRIJAVA: POST /api/auth/login  { identifier (korisničko ime ili e-mail), password }
router.post(
  '/login',
  wrap(async (req, res) => {
    const identifier = String(req.body?.identifier ?? req.body?.email ?? req.body?.username ?? '').trim();
    const password = String(req.body?.password ?? '');
    if (!identifier || !password) throw badRequest('Unesite korisničko ime ili e-mail i lozinku.');

    const user = await prisma.user.findFirst({
      where: identifier.includes('@')
        ? { email: identifier.toLowerCase() }
        : { username: { equals: identifier, mode: 'insensitive' } },
    });
    // Ista poruka za nepostojećeg korisnika i krivu lozinku – ne otkrivamo koji računi postoje.
    if (!user || !(await bcrypt.compare(password, user.password))) {
      throw unauthorized('Neispravno korisničko ime / e-mail ili lozinka.');
    }

    res.json({ token: signToken(user.id), user: publicUser(user) });
  }),
);

// TRENUTNI KORISNIK: GET /api/auth/me
router.get(
  '/me',
  requireAuth,
  wrap<AuthRequest>(async (req, res) => {
    res.json({ user: publicUser(req.user!) });
  }),
);

export default router;
