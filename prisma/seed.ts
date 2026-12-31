import { seedDemoData } from '../src/services/demo/demoService';
import { prisma } from '../src/config/db';
import { logger } from '../src/utils/logger';

async function main() {
  const result = await seedDemoData();
  logger.info({ result }, 'Database seeded with demo data (all isDemo=true)');
  logger.info('Demo accounts use the unique SEED_*_PASSWORD values supplied in the environment; no default credentials are provided.');
}

main().catch((e) => { logger.error({ err: e }, 'seed failed'); process.exit(1); }).finally(() => prisma.$disconnect());
