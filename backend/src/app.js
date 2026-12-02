const express = require('express');
const boardRoutes = require('./routes/boardRoutes');

function createApp() {
  const app = express();

  app.use(express.json());

  app.use('/api', boardRoutes);

  app.use((err, _req, res, _next) => {
    console.error('[API Error]', err);
    res.status(500).json({ error: err.message || 'Internal Server Error' });
  });

  return app;
}

module.exports = { createApp };
