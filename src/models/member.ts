import type { Db } from "mongodb";
import type { Member } from "@/lib/types";

export type MemberDocument = Member;

export const memberModel = {
  name: "members",

  get(db: Db) {
    return db.collection<MemberDocument>(this.name);
  },

  async ensureIndexes(db: Db) {
    const collection = this.get(db);
    await Promise.all([
      collection.createIndex({ id: 1 }, { unique: true }),
      collection.createIndex({ code: 1 }, { unique: true }),
    ]);
  },
};
