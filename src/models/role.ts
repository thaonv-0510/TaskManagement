import type { Db } from "mongodb";
import type { Role } from "@/lib/types";

export type RoleDocument = Role;

export const roleModel = {
  name: "roles",

  get(db: Db) {
    return db.collection<RoleDocument>(this.name);
  },

  async ensureIndexes(db: Db) {
    await this.get(db).createIndex({ id: 1 }, { unique: true });
  },
};
