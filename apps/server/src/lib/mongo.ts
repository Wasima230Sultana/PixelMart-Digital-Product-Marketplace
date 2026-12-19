import { MongoClient, type Db } from "mongodb";
import { loadEnv, requireEnv } from "../config/env.js";

let client: MongoClient | undefined;
let database: Db | undefined;

export async function connectMongo(): Promise<Db> {
  if (database) return database;
  const env = loadEnv();
  const uri = requireEnv("MONGODB_URI", env);
  client = new MongoClient(uri, {
    maxPoolSize: 20,
    serverSelectionTimeoutMS: 10_000,
  });
  await client.connect();
  database = client.db(env.MONGODB_DB);
  return database;
}

export function getDb(): Db {
  if (!database) {
    throw new Error("MongoDB is not connected. Call connectMongo() first.");
  }
  return database;
}

export async function closeMongo(): Promise<void> {
  await client?.close();
  client = undefined;
  database = undefined;
}
