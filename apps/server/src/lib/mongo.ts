// 
import { MongoClient, type Db } from "mongodb";
import { loadEnv, requireEnv } from "../config/env.js";

let client: MongoClient | undefined;
let database: Db | undefined;
let connectionPromise: Promise<Db> | undefined;

export async function connectMongo(): Promise<Db> {
  if (database) return database;

  if (connectionPromise) return connectionPromise;

  connectionPromise = (async () => {
    const env = loadEnv();
    const uri = requireEnv("MONGODB_URI", env);

    const newClient = new MongoClient(uri, {
      maxPoolSize: 10,
      serverSelectionTimeoutMS: 10_000,
    });

    try {
      await newClient.connect();

      client = newClient;
      database = newClient.db(env.MONGODB_DB);

      return database;
    } catch (error) {
      await newClient.close().catch(() => undefined);
      throw error;
    }
  })();

  try {
    return await connectionPromise;
  } catch (error) {
    connectionPromise = undefined;
    throw error;
  }
}

export function getDb(): Db {
  if (!database) {
    throw new Error("MongoDB is not connected. Call connectMongo() first.");
  }

  return database;
}

export async function closeMongo(): Promise<void> {
  const currentClient = client;

  client = undefined;
  database = undefined;
  connectionPromise = undefined;

  await currentClient?.close();
}
