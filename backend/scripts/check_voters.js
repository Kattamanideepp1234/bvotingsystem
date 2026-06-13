import mongoose from 'mongoose';
import { config } from '../config.js';
import { Voter } from '../models/Voter.js';

async function main() {
  await mongoose.connect(config.mongodbUri, { dbName: undefined });
  const ids = ['ADMIN001', 'mani1234', 'VOTER001'];
  for (const id of ids) {
    const v = await Voter.findOne({ voterId: id });
    console.log(id, v ? { voterId: v.voterId, registrationStatus: v.registrationStatus, rejectionReason: v.rejectionReason } : 'NOT FOUND');
  }
  await mongoose.disconnect();
}

main().catch((e) => {
  console.error('ERROR', e.message);
  process.exit(1);
});