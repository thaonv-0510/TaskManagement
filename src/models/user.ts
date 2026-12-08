import type { Db } from "mongodb";
import type { User } from "@/lib/types";

export type UserDocument = User;

export const userModel = {
  name: "users",

  get(db: Db) {
    return db.collection<UserDocument>(this.name);
  },

  async ensureIndexes(db: Db) {
    const collection = this.get(db);
    await collection.createIndex({ id: 1 }, { unique: true });
    await collection.createIndex({ username: 1 }, { unique: true });
    await collection.createIndex({ code: 1 }, { unique: true });
  },
};
