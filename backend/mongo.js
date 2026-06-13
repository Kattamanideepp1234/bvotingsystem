import mongoose from 'mongoose';
import { config } from './config.js';

export async function connectToMongo() {
  mongoose.set('strictQuery', true);
  await mongoose.connect(config.mongodbUri);
}
