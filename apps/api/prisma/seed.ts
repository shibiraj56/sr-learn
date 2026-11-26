import 'dotenv/config';
import { PrismaClient, Role } from '@prisma/client';
import { hashPassword } from '../src/utils/password.js';

const prisma = new PrismaClient();

const INITIAL_TRACKS = [
  {
    name: 'Web Development',
    description:
      'Modern frontend engineering with HTML5, CSS3, Tailwind CSS, JavaScript, TypeScript, and React.',
    recommendedDurationWeeks: 6,
  },
  {
    name: 'Full Stack Development',
    description:
      'End-to-end web application development with React, TypeScript, Node.js, Express, PostgreSQL, and REST APIs.',
    recommendedDurationWeeks: 8,
  },
  {
    name: 'Data Analytics',
    description:
      'Data cleaning, exploratory analysis, SQL querying, visualization, and business reporting workflows.',
    recommendedDurationWeeks: 6,
  },
  {
    name: 'Backend Development',
    description:
      'Server-side engineering, API design, database modeling, and enterprise services including C# and .NET.',
    recommendedDurationWeeks: 8,
  },
];

async function main() {
  const email = process.env.SEED_ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.SEED_ADMIN_PASSWORD;
  const fullName = process.env.SEED_ADMIN_NAME?.trim() || 'SR Code Labs Admin';

  if (!email || !password) {
    throw new Error(
      'SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD environment variables are required to seed the initial admin.',
    );
  }

  if (password.length < 6) {
    throw new Error('SEED_ADMIN_PASSWORD must be at least 6 characters long.');
  }

  const existing = await prisma.user.findUnique({ where: { email } });

  if (existing) {
    if (existing.role !== Role.ADMIN) {
      await prisma.user.update({
        where: { id: existing.id },
        data: { role: Role.ADMIN },
      });
      console.log(`Admin user already exists (ensured ADMIN role): ${email} (id: ${existing.id})`);
    } else {
      console.log(`Admin user already exists: ${email} (id: ${existing.id})`);
    }
  } else {
    const passwordHash = await hashPassword(password);
    const admin = await prisma.user.create({
      data: {
        fullName,
        email,
        passwordHash,
        role: Role.ADMIN,
        isActive: true,
      },
      select: {
        id: true,
        email: true,
      },
    });
    console.log(`Seeded initial admin account: ${admin.email} (id: ${admin.id})`);
  }

  for (const track of INITIAL_TRACKS) {
    await prisma.internshipTrack.upsert({
      where: { name: track.name },
      update: {},
      create: {
        name: track.name,
        description: track.description,
        recommendedDurationWeeks: track.recommendedDurationWeeks,
        isActive: true,
      },
    });
  }

  console.log(`Verified ${INITIAL_TRACKS.length} initial internship tracks.`);
}

main()
  .catch((error) => {
    console.error('Seed failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
