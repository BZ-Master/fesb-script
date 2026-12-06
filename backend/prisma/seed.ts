import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const courses = [
    { name: 'Programiranje 1', code: 'RAC101', year: 1, semester: 1, study: 'Računarstvo' },
    { name: 'Matematika 1', code: 'MAT101', year: 1, semester: 1, study: 'Računarstvo' },
    { name: 'Fizika 1', code: 'FIZ101', year: 1, semester: 1, study: 'Elektrotehnika i informacijska tehnologija' },
    { name: 'Baze podataka', code: 'RAC204', year: 2, semester: 4, study: 'Računarstvo' },
    { name: 'Termodinamika 1', code: 'STR201', year: 2, semester: 3, study: 'Strojarstvo' },
  ];

  for (const course of courses) {
    await prisma.course.upsert({
      where: { code: course.code },
      update: {},
      create: course,
    });
  }

  console.log('Početni kolegiji su uspješno dodani u bazu!');
}

main()
  .catch((e) => console.error(e))
  .finally(async () => await prisma.$disconnect());