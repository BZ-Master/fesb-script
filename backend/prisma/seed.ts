/**
 * Početni podaci: studijski smjerovi i kolegiji (hijerarhija smjer → semestar → kolegij),
 * administratorski račun iz .env te po želji (SEED_DEMO=true) primjeri skripti za isprobavanje.
 * Skripta je idempotentna – može se pokrenuti više puta.
 */
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcrypt';
import crypto from 'crypto';
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';

dotenv.config();
const prisma = new PrismaClient();

// Primjer kataloga – administrator kroz aplikaciju može dodavati i brisati smjerove i kolegije.
const CATALOG: { code: number; name: string; semesters: Record<number, string[]> }[] = [
  {
    code: 110,
    name: 'Računarstvo',
    semesters: {
      1: ['Programiranje 1', 'Matematika 1', 'Fizika 1', 'Osnove elektrotehnike'],
      2: ['Programiranje 2', 'Matematika 2', 'Digitalna logika'],
      3: ['Algoritmi i strukture podataka', 'Objektno orijentirano programiranje', 'Vjerojatnost i statistika'],
      4: ['Baze podataka', 'Operacijski sustavi', 'Računalne mreže'],
      5: ['Programsko inženjerstvo', 'Web programiranje'],
      6: ['Umjetna inteligencija', 'Sigurnost računalnih sustava'],
    },
  },
  {
    code: 120,
    name: 'Elektrotehnika i informacijska tehnologija',
    semesters: {
      1: ['Matematika 1', 'Fizika 1', 'Osnove elektrotehnike 1'],
      2: ['Matematika 2', 'Osnove elektrotehnike 2'],
      3: ['Elektronika 1', 'Signali i sustavi'],
      4: ['Elektromagnetska polja', 'Električni strojevi'],
    },
  },
  {
    code: 130,
    name: 'Strojarstvo',
    semesters: {
      1: ['Matematika 1', 'Tehničko crtanje'],
      2: ['Statika', 'Matematika 2'],
      3: ['Termodinamika 1', 'Kinematika'],
      4: ['Mehanika fluida', 'Elementi strojeva'],
    },
  },
  {
    code: 140,
    name: 'Brodogradnja',
    semesters: {
      1: ['Matematika 1', 'Tehničko crtanje'],
      3: ['Osnove brodogradnje'],
      4: ['Hidromehanika broda'],
    },
  },
  {
    code: 150,
    name: 'Industrijsko inženjerstvo',
    semesters: {
      1: ['Matematika 1', 'Uvod u industrijsko inženjerstvo'],
      2: ['Ekonomika poduzeća'],
    },
  },
];

async function seedCatalog() {
  for (const degree of CATALOG) {
    await prisma.degree.upsert({
      where: { code: degree.code },
      update: { name: degree.name },
      create: { code: degree.code, name: degree.name },
    });
    for (const [sem, courses] of Object.entries(degree.semesters)) {
      for (const name of courses) {
        const semester = Number(sem);
        await prisma.course.upsert({
          where: { degreeCode_semester_name: { degreeCode: degree.code, semester, name } },
          update: {},
          create: { name, semester, degreeCode: degree.code },
        });
      }
    }
  }
  console.log(`✔ Smjerovi i kolegiji: ${await prisma.degree.count()} smjerova, ${await prisma.course.count()} kolegija`);
}

async function seedAdmin() {
  const username = process.env.ADMIN_USERNAME?.trim();
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (!username || !email || !password) {
    console.log('ℹ Administrator nije stvoren: postavite ADMIN_USERNAME, ADMIN_EMAIL i ADMIN_PASSWORD u .env');
    return null;
  }
  const existing = await prisma.user.findFirst({ where: { OR: [{ username }, { email }] } });
  if (existing) {
    await prisma.user.update({ where: { id: existing.id }, data: { admin: true } });
    console.log(`✔ Administrator "${existing.username}" već postoji (uloga potvrđena)`);
    return existing;
  }
  const admin = await prisma.user.create({
    data: { username, email, password: await bcrypt.hash(password, 10), admin: true },
  });
  console.log(`✔ Stvoren administrator "${username}"`);
  return admin;
}

/** Minimalan ispravan PDF s nekoliko redaka teksta (za demo skripte). */
function makePdf(lines: string[]): Buffer {
  const ascii = (s: string) =>
    s
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/đ/g, 'd')
      .replace(/Đ/g, 'D')
      .replace(/[()\\]/g, '');
  const text = lines.map((l, i) => `BT /F1 ${i === 0 ? 20 : 12} Tf 60 ${760 - i * 28} Td (${ascii(l)}) Tj ET`).join('\n');
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    `<< /Length ${Buffer.byteLength(text)} >>\nstream\n${text}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ];
  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [];
  objects.forEach((obj, i) => {
    offsets.push(Buffer.byteLength(pdf));
    pdf += `${i + 1} 0 obj\n${obj}\nendobj\n`;
  });
  const xref = Buffer.byteLength(pdf);
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  pdf += offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('');
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(pdf, 'latin1');
}

async function seedDemo(adminId: number | null) {
  if (process.env.SEED_DEMO !== 'true') return;
  if ((await prisma.script.count()) > 0) {
    console.log('ℹ Demo skripte preskočene: baza već ima skripti');
    return;
  }
  const password = process.env.DEMO_PASSWORD;
  if (!password) {
    console.log('ℹ Demo podaci preskočeni: postavite DEMO_PASSWORD u .env');
    return;
  }
  const hash = await bcrypt.hash(password, 10);
  const users = [];
  for (const username of ['ana.student', 'marko_fesb', 'ivana.k']) {
    users.push(
      await prisma.user.upsert({
        where: { username },
        update: {},
        create: { username, email: `${username.replace(/[._]/g, '')}@example.com`, password: hash },
      }),
    );
  }

  const course = async (degreeCode: number, semester: number, name: string) =>
    (await prisma.course.findUniqueOrThrow({ where: { degreeCode_semester_name: { degreeCode, semester, name } } })).id;

  const demo = [
    { t: 'Matematika 1 – riješeni kolokviji 2024/25', d: 'Svi zadaci s prvog i drugog kolokvija s detaljnim postupcima: limesi, derivacije i primjene derivacija.', c: [110, 1, 'Matematika 1'], u: 0, dl: 142 },
    { t: 'Programiranje 1 – skripta za ispit', d: 'Sažetak gradiva iz C-a: pokazivači, polja, stringovi, strukture i rad s datotekama, s primjerima koda.', c: [110, 1, 'Programiranje 1'], u: 1, dl: 98 },
    { t: 'Baze podataka – SQL zadaci s rješenjima', d: 'Zbirka SQL upita (SELECT, JOIN, GROUP BY, podupiti) poredana od lakših prema težima, s rješenjima.', c: [110, 4, 'Baze podataka'], u: 2, dl: 77 },
    { t: 'Fizika 1 – formule i teorija', d: 'Kratki podsjetnik formula iz mehanike, titranja i valova za pismeni dio ispita.', c: [120, 1, 'Fizika 1'], u: 0, dl: 61 },
    { t: 'Termodinamika 1 – bilješke s predavanja', d: 'Uredne bilješke: prvi i drugi zakon termodinamike, kružni procesi, entropija, s riješenim primjerima.', c: [130, 3, 'Termodinamika 1'], u: 1, dl: 34 },
    { t: 'Algoritmi i strukture podataka – pitanja za usmeni', d: 'Popis čestih pitanja s usmenog ispita i kratki odgovori: sortiranja, stabla, grafovi i složenost.', c: [110, 3, 'Algoritmi i strukture podataka'], u: 2, dl: 55 },
  ];

  const uploadDir = path.resolve(process.env.UPLOAD_DIR || path.join(process.cwd(), 'uploads'));
  fs.mkdirSync(uploadDir, { recursive: true });

  for (const [i, s] of demo.entries()) {
    const buf = makePdf([s.t, '', ...s.d.match(/.{1,80}(\s|$)/g)!.map((l) => l.trim()), '', 'Demo materijal - FESB/SCRIPT']);
    const directory = `${Date.now()}-${crypto.randomBytes(8).toString('hex')}.pdf`;
    fs.writeFileSync(path.join(uploadDir, directory), buf);
    const created = await prisma.script.create({
      data: {
        title: s.t,
        description: s.d,
        downloads: s.dl,
        uploadDate: new Date(Date.now() - (demo.length - i) * 86400000 * 3),
        courseId: await course(...(s.c as [number, number, string])),
        userId: users[s.u].id,
        file: {
          create: {
            fileName: `${s.t.replace(/[^\p{L}\p{N} _-]+/gu, '').trim().replace(/\s+/g, '_')}.pdf`,
            directory,
            size: BigInt(buf.length),
            format: 'pdf',
          },
        },
      },
    });
    // Ocjene i komentari ostalih demo korisnika
    for (const [j, other] of users.entries()) {
      if (j === s.u) continue;
      await prisma.rating.create({ data: { scriptId: created.id, userId: other.id, value: 3 + ((i + j) % 3) } });
    }
    await prisma.comment.create({
      data: {
        scriptId: created.id,
        userId: users[(s.u + 1) % users.length].id,
        text: ['Odlično objašnjeno, puno mi je pomoglo za kolokvij!', 'Hvala na trudu, jako pregledno.', 'Fali par zadataka s roka, ali ostalo top.'][i % 3],
      },
    });
  }
  if (adminId) {
    const first = await prisma.script.findFirst({ orderBy: { id: 'asc' } });
    if (first) await prisma.favoriteScript.create({ data: { userId: adminId, scriptId: first.id } }).catch(() => {});
  }
  console.log(`✔ Demo podaci: ${users.length} korisnika, ${demo.length} skripti s ocjenama i komentarima`);
}

async function main() {
  await seedCatalog();
  const admin = await seedAdmin();
  await seedDemo(admin?.id ?? null);
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
