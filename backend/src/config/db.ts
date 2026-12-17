import mongoose from 'mongoose';
import { env } from './env';

export async function connectDb(uri: string = env.MONGODB_URI) {
  mongoose.set('strictQuery', true);
  await mongoose.connect(uri);
  console.log('MongoDB connected');
}

export async function disconnectDb() {
  await mongoose.disconnect();
}
