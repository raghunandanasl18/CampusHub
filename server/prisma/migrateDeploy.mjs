import { execSync } from 'child_process';

const rawUrl = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL || '';
const directUrl = rawUrl.includes('-pooler.') ? rawUrl.replace('-pooler.', '.') : rawUrl;

execSync('npx prisma migrate deploy', {
  stdio: 'inherit',
  env: directUrl ? { ...process.env, DATABASE_URL: directUrl } : process.env,
});
