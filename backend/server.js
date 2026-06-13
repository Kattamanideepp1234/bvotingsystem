import cors from 'cors';
import express from 'express';
import { initializeBlockchain } from './blockchain.js';
import { config } from './config.js';
import { ensureCandidateIndexes } from './models/Candidate.js';
import { ensureVoteIndexes } from './models/Vote.js';
import { connectToMongo } from './mongo.js';
import router from './routes.js';
import { seedDatabase } from './seed.js';

const app = express();

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || origin.startsWith('http://localhost')) {
        return callback(null, true);
      }

      return callback(new Error('Not allowed by CORS'));
    },
    credentials: true,
  })
);
app.use(express.json());

app.use('/api', router);

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({
    message: err.message || 'Internal server error.',
  });
});

async function startServer() {
  await connectToMongo();
  await ensureCandidateIndexes();
  await seedDatabase();
  await ensureVoteIndexes();
  await initializeBlockchain();

  app.listen(config.port, () => {
    console.log(`Voting backend running on http://localhost:${config.port}`);
    console.log(
      `Ganache private key source: ${config.ganachePrivateKeySource} (ending in ...${config.ganachePrivateKeyTail})`
    );
  });
}

startServer().catch((error) => {
  console.error('Failed to start backend:', error.message);
  process.exit(1);
});
