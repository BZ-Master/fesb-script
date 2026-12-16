import { NextFunction, Request, RequestHandler, Response } from 'express';

/** Greška s HTTP statusom i porukom koja se smije prikazati korisniku (NZ-05). */
export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

export const badRequest = (msg: string) => new HttpError(400, msg);
export const unauthorized = (msg = 'Morate biti prijavljeni.') => new HttpError(401, msg);
export const forbidden = (msg = 'Nemate ovlasti za ovu radnju.') => new HttpError(403, msg);
export const notFound = (msg = 'Traženi sadržaj ne postoji.') => new HttpError(404, msg);
export const conflict = (msg: string) => new HttpError(409, msg);

/** Omata async rutu tako da se greške proslijede centralnom handleru. */
export const wrap =
  <Req extends Request = Request>(fn: (req: Req, res: Response, next: NextFunction) => Promise<unknown>): RequestHandler =>
  (req, res, next) => {
    fn(req as Req, res, next).catch(next);
  };

/** Pozitivan cijeli broj iz parametra ili null. */
export function toId(value: unknown): number | null {
  const n = Number(value);
  return Number.isInteger(n) && n > 0 ? n : null;
}

export function requireId(value: unknown, what = 'ID'): number {
  const id = toId(value);
  if (id === null) throw badRequest(`Neispravan ${what}.`);
  return id;
}

export function requireText(value: unknown, field: string, { min = 1, max = 10000 } = {}): string {
  const text = typeof value === 'string' ? value.trim() : '';
  if (text.length < min) {
    throw badRequest(min <= 1 ? `Polje "${field}" je obavezno.` : `Polje "${field}" mora imati najmanje ${min} znakova.`);
  }
  if (text.length > max) throw badRequest(`Polje "${field}" smije imati najviše ${max} znakova.`);
  return text;
}
