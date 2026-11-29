require('dotenv').config();
const { initDatabase } = require('./db');
const { createApp } = require('./app');

const PORT = Number(process.env.PORT) || 5000;

async function start() {
  const dbStatus = await initDatabase();
  const app = createApp();

  app.listen(PORT, () => {
    console.log(
      `[Sprint Risk Studio API] Running on http://localhost:${PORT} (DB mode: ${dbStatus.mode})`
    );
  });
}

start();
