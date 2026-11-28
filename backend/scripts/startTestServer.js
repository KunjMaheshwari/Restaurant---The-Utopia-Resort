import mongoose from 'mongoose';
import bcrypt from 'bcrypt';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../app.js';
import userModel from '../models/userModel.js';
import foodModel from '../models/foodModel.js';

const PORT = Number(process.env.TEST_BACKEND_PORT || 4001);

const run = async () => {
  process.env.NODE_ENV = 'test';
  process.env.JWT_SECRET = 'utopia-e2e-isolated-secret-key-2026';
  process.env.DELIVERY_CHARGE_INR = '50';
  process.env.ALLOWED_ORIGINS =
    'http://127.0.0.1:4173,http://127.0.0.1:4174,http://localhost:4173,http://localhost:4174';

  const mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());

  const adminHash = await bcrypt.hash('UtopiaAdmin#2026', 10);
  await userModel.create({
    name: 'QA Test Admin',
    email: 'qa-admin@theutopiaresort.com',
    password: adminHash,
    role: 'admin',
  });

  await foodModel.insertMany([
    {
      name: 'Paneer Tikka Masala',
      description: 'Chargrilled cottage cheese simmered in rich tomato-cashew gravy.',
      price: 320,
      category: 'Pure Veg',
      image: '/assets/food/pure-veg-dish-1.webp',
      available: true,
      featured: true,
    },
    {
      name: 'Dal Tadka Royal',
      description: 'Slow-simmered yellow lentils tempered with roasted cumin and ghee.',
      price: 220,
      category: 'Pure Veg',
      image: '/assets/food/pure-veg-dish-2.jpg',
      available: true,
    },
    {
      name: 'Veg Hakka Noodles',
      description: 'Wok-tossed noodles with crisp garden vegetables.',
      price: 210,
      category: 'Noodles',
      image: '/assets/food/pure-veg-dish-3.webp',
      available: true,
    },
  ]);

  const app = createApp();
  const server = app.listen(PORT, '127.0.0.1', () => {
    console.log(`E2E_BACKEND_READY http://127.0.0.1:${PORT}`);
  });

  const shutdown = async () => {
    server.close();
    await mongoose.disconnect();
    await mongoServer.stop();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
};

run().catch((err) => {
  console.error('Failed to start E2E backend:', err);
  process.exit(1);
});
