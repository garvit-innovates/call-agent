import mongoose from 'mongoose';
import { env } from './env.js';

let isConnected = false;

export async function connectDatabase() {
  try {
    mongoose.set('strictQuery', true);
    await mongoose.connect(env.mongodbUri, {
      serverSelectionTimeoutMS: 5000,
    });
    isConnected = true;
    console.log('[DB] Connected to MongoDB');
    return true;
  } catch (err) {
    isConnected = false;
    console.error('[DB] MongoDB connection failed:', err.message);
    return false;
  }
}

export function getDatabaseStatus() {
  const state = mongoose.connection.readyState;
  // 0 = disconnected, 1 = connected, 2 = connecting, 3 = disconnecting
  return {
    connected: isConnected && state === 1,
    readyState: state,
  };
}
