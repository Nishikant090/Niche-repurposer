const express = require('express');
const cors = require('cors');
const generateRoute = require('./routes/generate');

const app = express();
const PORT = 5000;

// Middleware
app.use(cors({ origin: 'http://localhost:3000' }));
app.use(express.json({ limit: '50kb' }));  // transcripts can be long

// Routes
app.use('/generate', generateRoute);

// Health check
app.get('/', (req, res) => {
  res.json({
    status: 'Server is running ✅',
    endpoints: {
      generate: 'POST /generate',
    },
  });
});

// Global error handler
app.use((err, req, res, next) => {
  console.error('Unhandled error:', err);
  res.status(500).json({ error: 'Internal server error' });
});

app.listen(PORT, () => {
  console.log(`✅ Server running at http://localhost:${PORT}`);
});