// Modul za upravljanje datotekama: provjera formata i veličine, pohrana, brisanje, isporuka.
//
// Pohrana:
//  - Supabase Storage (privatni spremnik), ako su u .env postavljeni SUPABASE_URL i SUPABASE_SERVICE_KEY
//  - inače lokalna mapa uploads/ (za razvoj bez Supabasea)
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type { Response } from 'express';
import multer from 'multer';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { config } from '../config.js';
import { badRequest } from './http.js';

type Format = (typeof config.allowedFormats)[number];

export const MIME_TYPES: Record<string, string> = {
  pdf: 'application/pdf',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
};

const extOf = (name: string) => path.extname(name).slice(1).toLowerCase();

/** Multer šalje naziv u latin1; vraćamo ispravne hrvatske znakove (č, ć, š, ž, đ). */
export function decodeOriginalName(name: string): string {
  const decoded = Buffer.from(name, 'latin1').toString('utf8');
  return decoded.includes('�') ? name : decoded;
}

// ---------------- Pohrana ----------------

interface StorageDriver {
  name: string;
  put(key: string, data: Buffer, contentType: string): Promise<void>;
  remove(key: string): Promise<void>;
  /** Šalje datoteku korisniku; vraća false ako datoteka ne postoji. */
  send(res: Response, key: string, downloadName: string, contentType: string): Promise<boolean>;
}

function localDriver(): StorageDriver {
  fs.mkdirSync(config.uploadDir, { recursive: true });
  // path.basename štiti od "../" u ključu
  const full = (key: string) => path.resolve(config.uploadDir, path.basename(key));
  return {
    name: `lokalna mapa (${config.uploadDir})`,
    put: (key, data) => fs.promises.writeFile(full(key), data),
    remove: (key) => fs.promises.unlink(full(key)).catch(() => {}),
    send: async (res, key, downloadName, contentType) => {
      if (!fs.existsSync(full(key))) return false;
      res.setHeader('Content-Type', contentType);
      res.download(full(key), downloadName);
      return true;
    },
  };
}

function supabaseDriver(url: string, serviceKey: string, bucket: string): StorageDriver {
  const client: SupabaseClient = createClient(url, serviceKey, { auth: { persistSession: false } });
  const storage = () => client.storage.from(bucket);
  return {
    name: `Supabase Storage (spremnik "${bucket}")`,
    put: async (key, data, contentType) => {
      const { error } = await storage().upload(key, data, { contentType, upsert: false });
      if (error) throw new Error(`Supabase Storage: ${error.message}`);
    },
    remove: async (key) => {
      await storage().remove([key]);
    },
    send: async (res, key, downloadName) => {
      // Kratkotrajna potpisana poveznica (60 s) s izvornim nazivom datoteke.
      // Naziv dodajemo sami: opcija { download } u supabase-js kodira ga dvaput (č → %25C4%258D).
      const { data, error } = await storage().createSignedUrl(key, 60);
      if (error || !data?.signedUrl) return false;
      res.redirect(302, `${data.signedUrl}&download=${encodeURIComponent(downloadName)}`);
      return true;
    },
  };
}

const driver: StorageDriver =
  config.supabaseUrl && config.supabaseServiceKey
    ? supabaseDriver(config.supabaseUrl, config.supabaseServiceKey, config.storageBucket)
    : localDriver();

export const storageName = driver.name;

/** Stvara privatni spremnik u Supabaseu ako još ne postoji (poziva se pri pokretanju). */
export async function ensureStorage(): Promise<void> {
  if (!(config.supabaseUrl && config.supabaseServiceKey)) return;
  const client = createClient(config.supabaseUrl, config.supabaseServiceKey, { auth: { persistSession: false } });
  const { data } = await client.storage.getBucket(config.storageBucket);
  if (data) return;
  const { error } = await client.storage.createBucket(config.storageBucket, {
    public: false,
    fileSizeLimit: config.maxFileSize,
    allowedMimeTypes: Object.values(MIME_TYPES),
  });
  if (error) throw new Error(`Ne mogu stvoriti spremnik "${config.storageBucket}": ${error.message}`);
  console.log(`Stvoren Supabase Storage spremnik "${config.storageBucket}"`);
}

// ---------------- Učitavanje ----------------

export const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: config.maxFileSize, files: 1 },
  fileFilter: (_req, file, cb) => {
    if ((config.allowedFormats as readonly string[]).includes(extOf(file.originalname))) cb(null, true);
    else cb(badRequest('Dopušteni su samo formati .pdf, .docx i .pptx.'));
  },
});

/**
 * Provjera sadržaja (ne samo nastavka): PDF počinje s "%PDF-",
 * a .docx i .pptx su ZIP arhive koje počinju s "PK\x03\x04".
 */
export function verifyFileContent(buf: Buffer, format: string): boolean {
  if (format === 'pdf') return buf.subarray(0, 5).toString('latin1') === '%PDF-';
  return buf[0] === 0x50 && buf[1] === 0x4b && buf[2] === 0x03 && buf[3] === 0x04;
}

export interface StoredFile {
  fileName: string;
  directory: string;
  size: bigint;
  format: Format;
}

/** Nasumičan ključ datoteke u pohrani, npr. "2026/12/1797443533399-accbac368b7ef34c.pdf". */
function newKey(format: string): string {
  const d = new Date();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  return `${d.getFullYear()}/${month}/${d.getTime()}-${crypto.randomBytes(8).toString('hex')}.${format}`;
}

/** Provjerava i sprema datoteku iz zahtjeva; vraća podatke za zapis File u bazi. */
export async function storeFile(data: Buffer, originalName: string): Promise<StoredFile> {
  const format = extOf(originalName) as Format;
  if (!(config.allowedFormats as readonly string[]).includes(format)) {
    throw badRequest('Dopušteni su samo formati .pdf, .docx i .pptx.');
  }
  if (!verifyFileContent(data, format)) throw badRequest(`Datoteka nije ispravan .${format} dokument.`);
  const key = newKey(format);
  await driver.put(key, data, MIME_TYPES[format]);
  return { fileName: originalName.slice(0, 255), directory: key, size: BigInt(data.length), format };
}

export function acceptUploadedFile(file: Express.Multer.File): Promise<StoredFile> {
  return storeFile(file.buffer, decodeOriginalName(file.originalname));
}

export function removeStoredFile(key: string | null | undefined): void {
  if (!key) return;
  driver.remove(key).catch((e) => console.error('Brisanje datoteke nije uspjelo:', e));
}

export function sendStoredFile(res: Response, file: { directory: string; fileName: string; format: string }) {
  return driver.send(res, file.directory, file.fileName, MIME_TYPES[file.format] ?? 'application/octet-stream');
}
