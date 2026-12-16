import dotenv from 'dotenv';
import path from 'path';

dotenv.config();

const isProduction = process.env.NODE_ENV === 'production';

function readJwtSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (secret && secret.length >= 32) return secret;
  if (isProduction) {
    throw new Error('JWT_SECRET mora biti postavljen (najmanje 32 znaka) u produkciji.');
  }
  console.warn('[upozorenje] JWT_SECRET nije postavljen ili je prekratak – koristi se razvojni ključ.');
  return 'razvojni-kljuc-samo-za-lokalni-rad-ne-koristiti-u-produkciji';
}

export const config = {
  isProduction,
  port: Number(process.env.PORT) || 5000,
  jwtSecret: readJwtSecret(),
  jwtExpiresIn: '7d' as const,
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173',
  uploadDir: path.resolve(process.env.UPLOAD_DIR || path.join(process.cwd(), 'uploads')),
  // Supabase Storage – ako nije postavljeno, datoteke se spremaju u uploadDir
  supabaseUrl: process.env.SUPABASE_URL?.trim() || '',
  supabaseServiceKey: process.env.SUPABASE_SERVICE_KEY?.trim() || '',
  storageBucket: process.env.SUPABASE_BUCKET?.trim() || 'skripte',
  // FZ-05: najviše 10 MB, samo .pdf, .docx i .pptx
  maxFileSize: 10 * 1024 * 1024,
  allowedFormats: ['pdf', 'docx', 'pptx'] as const,
  frontendDist: path.resolve(process.cwd(), '..', 'fesb-script', 'dist'),
};
