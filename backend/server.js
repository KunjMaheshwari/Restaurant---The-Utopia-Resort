import 'dotenv/config';
import { createApp } from './app.js';
import { connectDB } from './config/db.js';
import { validateEnv } from './config/env.js';

const port = Number(process.env.PORT) || 4000;

const startServer = async () => {
  try {
    validateEnv();
    await connectDB();
    const app = createApp();
    app.listen(port, () => {
      console.log(`Server started on http://localhost:${port}`);
    });
  } catch (error) {
    console.error('Failed to start server:', error.message);
    process.exit(1);
  }
};

startServer();
