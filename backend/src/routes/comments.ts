// Modul za upravljanje komentarima (FZ-17 – FZ-19, NZ-07)
import { Router } from 'express';
import { prisma } from '../lib/prisma.js';
import { forbidden, notFound, requireId, requireText, wrap } from '../lib/http.js';
import { AuthRequest, AuthUser, canManage, requireAuth } from '../middlewares/auth.js';

const router = Router();

export function serializeComment(
  c: { id: number; text: string; publishDate: Date; editDate: Date | null; userId: number; user: { id: number; username: string } },
  user: AuthUser | undefined,
) {
  return {
    id: c.id,
    text: c.text,
    publishDate: c.publishDate,
    editDate: c.editDate,
    author: c.user,
    canEdit: !!user && user.id === c.userId, // uređivati smije samo autor
    canDelete: canManage(user, c.userId), // brisati smije autor ili administrator
  };
}

async function loadComment(req: AuthRequest) {
  const id = requireId(req.params.id, 'ID komentara');
  const comment = await prisma.comment.findUnique({ where: { id } });
  if (!comment) throw notFound('Komentar ne postoji ili je obrisan.');
  return comment;
}

/** UREĐIVANJE VLASTITOG KOMENTARA: PUT /api/comments/:id { text } – postavlja edit_date. */
router.put(
  '/:id',
  requireAuth,
  wrap<AuthRequest>(async (req, res) => {
    const comment = await loadComment(req);
    if (comment.userId !== req.user!.id) throw forbidden('Možete uređivati samo vlastite komentare.');
    const text = requireText(req.body?.text, 'Komentar', { max: 2000 });
    const updated = await prisma.comment.update({
      where: { id: comment.id },
      data: { text, editDate: new Date() },
      include: { user: { select: { id: true, username: true } } },
    });
    res.json(serializeComment(updated, req.user));
  }),
);

/** BRISANJE KOMENTARA: DELETE /api/comments/:id – autor ili administrator. */
router.delete(
  '/:id',
  requireAuth,
  wrap<AuthRequest>(async (req, res) => {
    const comment = await loadComment(req);
    if (!canManage(req.user, comment.userId)) throw forbidden('Možete brisati samo vlastite komentare.');
    await prisma.comment.delete({ where: { id: comment.id } });
    res.status(204).end();
  }),
);

export default router;
