import { MongoClient, type Db } from "mongodb";

export const DB_NAME = "team_tasks";

const uri = process.env.MONGODB_URI ?? `mongodb://127.0.0.1:27017/${DB_NAME}`;

type MongoCache = {
  uri: string;
  client: MongoClient;
  promise: Promise<MongoClient>;
};

const globalForMongo = globalThis as typeof globalThis & { _mongo?: MongoCache };

export async function getDb(): Promise<Db> {
  if (!globalForMongo._mongo || globalForMongo._mongo.uri !== uri) {
    const client = new MongoClient(uri);
    globalForMongo._mongo = { uri, client, promise: client.connect() };
  }
  const client = await globalForMongo._mongo.promise;
  return client.db(DB_NAME);
}
