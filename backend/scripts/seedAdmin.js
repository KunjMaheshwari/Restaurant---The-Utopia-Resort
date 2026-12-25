import 'dotenv/config';
import bcrypt from 'bcrypt';
import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';
import userModel from '../models/userModel.js';
import { provisionEnvAdmin } from '../src/utils/adminProvision.js';

const seedAdmin = async () => {
  await connectDB();

  // Preferred secure flow: ADMIN_USERNAME + ADMIN_PASSWORD_HASH (bcrypt hash)
  if (process.env.ADMIN_USERNAME && process.env.ADMIN_PASSWORD_HASH) {
    const result = await provisionEnvAdmin();
    console.log('Admin provisioning result:', result.action || result.reason);
    await mongoose.disconnect();
    return;
  }

  // Fallback legacy flow for local dev setup using ADMIN_EMAIL + ADMIN_PASSWORD
  const email = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const username = (process.env.ADMIN_USERNAME || '').trim().toLowerCase() || undefined;
  const password = process.env.ADMIN_PASSWORD || '';
  const name = (process.env.ADMIN_NAME || 'Utopia Resort Admin').trim();

  if ((!email && !username) || password.length < 8) {
    console.error(
      'Set ADMIN_USERNAME + ADMIN_PASSWORD_HASH (recommended) OR ADMIN_EMAIL + ADMIN_PASSWORD (min 8 chars).'
    );
    process.exit(1);
  }

  const targetEmail = email || `${username}@admin.theutopiaresort.internal`;
  const existing = await userModel.findOne(username ? { $or: [{ username }, { email: targetEmail }] } : { email: targetEmail });
  if (existing) {
    existing.role = 'admin';
    existing.isActive = true;
    if (username && !existing.username) existing.username = username;
    await existing.save();
    console.log('Promoted existing administrator record.');
  } else {
    const hashedPassword = await bcrypt.hash(password, 12);
    await userModel.create({
      name,
      username,
      email: targetEmail,
      password: hashedPassword,
      role: 'admin',
      emailVerified: true,
      isActive: true,
    });
    console.log('Created administrator account.');
  }
  await mongoose.disconnect();
};

seedAdmin().catch((err) => {
  console.error('Failed to seed admin:', err.message);
  process.exit(1);
});
