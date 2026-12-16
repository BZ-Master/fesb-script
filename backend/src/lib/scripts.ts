// Zajedničke funkcije za prikaz skripti (FZ-07, FZ-08, FZ-15).
import { Prisma } from '@prisma/client';
import { prisma } from './prisma.js';
import { AuthUser, canManage } from '../middlewares/auth.js';

export const scriptInclude = {
  course: { include: { degree: true } },
  author: { select: { id: true, username: true } },
  file: true,
  _count: { select: { comments: true } },
} satisfies Prisma.ScriptInclude;

type ScriptRow = Prisma.ScriptGetPayload<{ include: typeof scriptInclude }>;

export interface RatingStats {
  avg: number | null;
  count: number;
}

/** Prosječna ocjena (AVG) i broj ocjena za skup skripti – uvijek izračunato iz tablice rating (NZ-10). */
export async function ratingStats(scriptIds: number[]): Promise<Map<number, RatingStats>> {
  const map = new Map<number, RatingStats>();
  if (scriptIds.length === 0) return map;
  const rows = await prisma.rating.groupBy({
    by: ['scriptId'],
    where: { scriptId: { in: scriptIds } },
    _avg: { value: true },
    _count: { value: true },
  });
  for (const r of rows) {
    map.set(r.scriptId, {
      avg: r._avg.value === null ? null : Math.round(r._avg.value * 100) / 100,
      count: r._count.value,
    });
  }
  return map;
}

export async function ratingFor(scriptId: number): Promise<RatingStats> {
  return (await ratingStats([scriptId])).get(scriptId) ?? { avg: null, count: 0 };
}

export async function favoriteIds(user: AuthUser | undefined, scriptIds: number[]): Promise<Set<number>> {
  if (!user || scriptIds.length === 0) return new Set();
  const rows = await prisma.favoriteScript.findMany({
    where: { userId: user.id, scriptId: { in: scriptIds } },
    select: { scriptId: true },
  });
  return new Set(rows.map((r) => r.scriptId));
}

export function serializeScript(
  s: ScriptRow,
  user: AuthUser | undefined,
  rating: RatingStats | undefined,
  isFavorite: boolean,
) {
  return {
    id: s.id,
    title: s.title,
    description: s.description,
    uploadDate: s.uploadDate,
    downloads: s.downloads,
    course: {
      id: s.course.id,
      name: s.course.name,
      semester: s.course.semester,
      degree: { code: s.course.degree.code, name: s.course.degree.name },
    },
    author: s.author,
    file: s.file
      ? { name: s.file.fileName, size: Number(s.file.size), format: s.file.format }
      : null,
    avgRating: rating?.avg ?? null,
    ratingCount: rating?.count ?? 0,
    commentCount: s._count.comments,
    isFavorite,
    canEdit: canManage(user, s.userId),
  };
}

/** Serijalizira popis skripti s ocjenama i oznakom favorita u dva dodatna upita. */
export async function serializeScripts(rows: ScriptRow[], user: AuthUser | undefined) {
  const ids = rows.map((r) => r.id);
  const [stats, favs] = await Promise.all([ratingStats(ids), favoriteIds(user, ids)]);
  return rows.map((r) => serializeScript(r, user, stats.get(r.id), favs.has(r.id)));
}
