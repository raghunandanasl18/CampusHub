import { PrismaClient } from '@prisma/client';
import { execSync } from 'child_process';

const prisma = new PrismaClient();

try {
  const userCount = await prisma.user.count();
  if (userCount === 0) {
    console.log('Empty database detected — running prisma db seed...');
    execSync('npx prisma db seed', { stdio: 'inherit' });
  } else {
    console.log(`Database already has ${userCount} users — skipping seed.`);
  }
} finally {
  await prisma.$disconnect();
}
