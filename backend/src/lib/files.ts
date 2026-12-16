// Modul za upravljanje datotekama: provjera formata i veličine, pohrana, brisanje, isporuka.
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import multer from 'multer';
import { config } from '../config.js';
import { badRequest } from './http.js';

fs.mkdirSync(config.uploadDir, { recursive: true });

type Format = (typeof config.allowedFormats)[number];

const extOf = (name: string) => path.extname(name).slice(1).toLowerCase();

/** Multer šalje naziv u latin1; vraćamo ispravne hrvatske znakove (č, ć, š, ž, đ). */
export function decodeOriginalName(name: string): string {
  const decoded = Buffer.from(name, 'latin1').toString('utf8');
  return decoded.includes('�') ? name : decoded;
}

export const upload = multer({
  storage: multer.diskStorage({
    destination: config.uploadDir,
    filename: (_req, file, cb) => {
      cb(null, `${Date.now()}-${crypto.randomBytes(8).toString('hex')}.${extOf(file.originalname)}`);
    },
  }),
  limits: { fileSize: config.maxFileSize, files: 1 },
  fileFilter: (_req, file, cb) => {
    if ((config.allowedFormats as readonly string[]).includes(extOf(file.originalname))) cb(null, true);
    else cb(badRequest('Dopušteni su samo formati .pdf, .docx i .pptx.'));
  },
});

/**
 * Provjera sadržaja (ne samo nastavka): PDF počinje s "%PDF-",
 * a .docx i .pptx su ZIP arhive koje počinju s "PK".
 */
export function verifyFileContent(fullPath: string, format: string): boolean {
  const fd = fs.openSync(fullPath, 'r');
  try {
    const buf = Buffer.alloc(5);
    fs.readSync(fd, buf, 0, 5, 0);
    if (format === 'pdf') return buf.toString('latin1') === '%PDF-';
    return buf[0] === 0x50 && buf[1] === 0x4b && buf[2] === 0x03 && buf[3] === 0x04;
  } finally {
    fs.closeSync(fd);
  }
}

export interface StoredFile {
  fileName: string;
  directory: string;
  size: bigint;
  format: Format;
}

/** Provjerava datoteku koju je multer spremio; ako ne valja, briše je i baca grešku. */
export function acceptUploadedFile(file: Express.Multer.File): StoredFile {
  const format = extOf(file.originalname) as Format;
  const fullPath = path.join(config.uploadDir, file.filename);
  if (!verifyFileContent(fullPath, format)) {
    removeStoredFile(file.filename);
    throw badRequest(`Datoteka nije ispravan .${format} dokument.`);
  }
  return {
    fileName: decodeOriginalName(file.originalname).slice(0, 255),
    directory: file.filename,
    size: BigInt(file.size),
    format,
  };
}

/** Apsolutna putanja datoteke u pohrani; štiti od "../" u nazivu. */
export function storedFilePath(directory: string): string {
  const full = path.resolve(config.uploadDir, path.basename(directory));
  return full;
}

export function removeStoredFile(directory: string | null | undefined): void {
  if (!directory) return;
  fs.promises.unlink(storedFilePath(directory)).catch(() => {
    /* datoteka već ne postoji */
  });
}

export const MIME_TYPES: Record<string, string> = {
  pdf: 'application/pdf',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
};
