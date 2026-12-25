import 'dotenv/config';
import validator from 'validator';
import { getPrisma, disconnectPrisma } from '../config/prisma.js';

const seedAdmin = async () => {
  const email = String(process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const displayName = String(process.env.ADMIN_NAME || 'Utopia Resort Administrator').trim();

  if (!validator.isEmail(email)) {
    console.error('Please set a valid ADMIN_EMAIL in your environment to provision the admin allowlist.');
    process.exit(1);
  }

  const prisma = getPrisma();
  if (!prisma) {
    console.error('DATABASE_URL is required to seed admin_users in Supabase PostgreSQL.');
    process.exit(1);
  }

  const admin = await prisma.adminUser.upsert({
    where: { email },
    create: {
      email,
      displayName: displayName.slice(0, 100),
      role: 'admin',
      isActive: true,
      provisionedBy: 'seed_script',
    },
    update: {
      isActive: true,
      displayName: displayName.slice(0, 100),
    },
  });

  console.log(`Admin allowlist entry ready for role=${admin.role} (id=${admin.id}). Sign in via Supabase Email OTP.`);
  await disconnectPrisma();
};

seedAdmin().catch(async (err) => {
  console.error('Failed to seed admin:', err.message);
  await disconnectPrisma();
  process.exit(1);
});
