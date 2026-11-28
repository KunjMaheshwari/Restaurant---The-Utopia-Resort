import 'dotenv/config';
import bcrypt from 'bcrypt';
import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';
import userModel from '../models/userModel.js';

const seedAdmin = async () => {
  const email = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD || '';
  const name = (process.env.ADMIN_NAME || 'Utopia Resort Admin').trim();

  if (!email || password.length < 8) {
    console.error('Please set ADMIN_EMAIL and ADMIN_PASSWORD (min 8 chars) in your environment.');
    process.exit(1);
  }

  await connectDB();
  const existing = await userModel.findOne({ email });
  if (existing) {
    existing.role = 'admin';
    await existing.save();
    console.log(`Promoted existing user ${email} to admin.`);
  } else {
    const hashedPassword = await bcrypt.hash(password, 12);
    await userModel.create({ name, email, password: hashedPassword, role: 'admin' });
    console.log(`Created admin user ${email}.`);
  }
  await mongoose.disconnect();
};

seedAdmin().catch((err) => {
  console.error('Failed to seed admin:', err.message);
  process.exit(1);
});
