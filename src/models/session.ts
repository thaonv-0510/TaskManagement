import type { Db } from "mongodb";

export type SessionDocument = {
  token: string;
  userId: string;
  createdAt: string;
  expiresAt: Date;
};

export const sessionModel = {
  name: "sessions",

  get(db: Db) {
    return db.collection<SessionDocument>(this.name);
  },

  async ensureIndexes(db: Db) {
    const collection = this.get(db);
    await Promise.all([
      collection.createIndex({ token: 1 }, { unique: true }),
      collection.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
    ]);
  },
};
