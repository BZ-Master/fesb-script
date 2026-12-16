import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { prisma } from '../lib/prisma.js';
import { forbidden, unauthorized } from '../lib/http.js';

export interface AuthUser {
  id: number;
  username: string;
  email: string;
  admin: boolean;
}

export interface AuthRequest extends Request {
  user?: AuthUser;
}

interface TokenPayload {
  userId: number;
}

export function signToken(userId: number): string {
  return jwt.sign({ userId } satisfies TokenPayload, config.jwtSecret, { expiresIn: config.jwtExpiresIn });
}

/**
 * Čita token iz zaglavlja "Authorization: Bearer <token>" i učitava korisnika iz baze.
 * Uloga (admin) uvijek se čita iz baze, pa promjena uloge vrijedi odmah.
 */
async function resolveUser(req: Request): Promise<AuthUser | null> {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) return null;
  const token = header.slice(7);
  let payload: TokenPayload;
  try {
    payload = jwt.verify(token, config.jwtSecret) as TokenPayload;
  } catch {
    throw unauthorized('Prijava je istekla. Prijavite se ponovno.');
  }
  const user = await prisma.user.findUnique({
    where: { id: payload.userId },
    select: { id: true, username: true, email: true, admin: true },
  });
  if (!user) throw unauthorized('Korisnički račun više ne postoji.');
  return user;
}

/** Gost ili prijavljeni korisnik – korisnik se postavlja ako postoji ispravan token. */
export const optionalAuth = (req: AuthRequest, _res: Response, next: NextFunction) => {
  resolveUser(req)
    .then((user) => {
      if (user) req.user = user;
      next();
    })
    .catch(() => next()); // neispravan token na javnoj ruti = gost
};

/** Samo registrirani korisnici (FZ-02). */
export const requireAuth = (req: AuthRequest, _res: Response, next: NextFunction) => {
  resolveUser(req)
    .then((user) => {
      if (!user) return next(unauthorized());
      req.user = user;
      next();
    })
    .catch(next);
};

/** Samo administratori (FZ-03, modul za administracijsko upravljanje). */
export const requireAdmin = (req: AuthRequest, res: Response, next: NextFunction) => {
  requireAuth(req, res, (err?: unknown) => {
    if (err) return next(err);
    if (!req.user?.admin) return next(forbidden('Ova radnja dostupna je samo administratorima.'));
    next();
  });
};

/** Vlasnik sadržaja ili administrator (FZ-03, FZ-04, FZ-19, NZ-07). */
export function canManage(user: AuthUser | undefined, ownerId: number): boolean {
  return !!user && (user.admin || user.id === ownerId);
}
