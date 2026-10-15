import mongoose from 'mongoose';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';

let local;
export async function connect(uri, directory = '.data/mongo', port = 27179) {
  if (!uri) {
    console.log('Starting local MongoDB. First run downloads the MongoDB binary. Please wait…');
    const dbPath = path.resolve(directory);
    await mkdir(dbPath, { recursive: true });
    const { MongoMemoryServer } = await import('mongodb-memory-server-core');
    // Persist the same port with the database. A replica set remembers its host.
    local = await MongoMemoryServer.create({
      binary: { version: '7.0.24' },
      instance: {
        dbPath,
        port,
        portGeneration: false,
        ip: '127.0.0.1',
        replSet: 'shopkartRS',
        storageEngine: 'wiredTiger',
        args: [
          '--wiredTigerCacheSizeGB',
          '0.25',
          ...(process.platform === 'win32' ? [] : ['--nounixsocket']),
        ],
      },
    });
    // A single-member replica set supports multi-document checkout transactions.
    const client = new mongoose.mongo.MongoClient(local.getUri(), { directConnection: true });
    try {
      await client.db('admin').command({
        replSetInitiate: {
          _id: 'shopkartRS',
          members: [{ _id: 0, host: '127.0.0.1:' + port }],
        },
      });
    } catch (err) {
      if (err.code !== 23) throw err; // already initialized on a previous launch
    } finally {
      await client.close();
    }
    uri = local.getUri('shopkart') + '?replicaSet=shopkartRS';
  }
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 15000 });
  const hello = await mongoose.connection.db.admin().command({ hello: 1 });
  if (!hello.setName && hello.msg !== 'isdbgrid') {
    throw new Error('Checkout needs a MongoDB replica set. Leave MONGO_URI blank or use Atlas.');
  }
}

export async function disconnect() {
  await mongoose.disconnect();
  if (local) await local.stop({ doCleanup: false });
}
