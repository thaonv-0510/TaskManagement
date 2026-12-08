import type { Db } from "mongodb";
import type { Permission } from "@/lib/types";

export type PermissionDocument = Permission;

export const permissionModel = {
  name: "permissions",

  get(db: Db) {
    return db.collection<PermissionDocument>(this.name);
  },

  async ensureIndexes(db: Db) {
    await this.get(db).createIndex({ id: 1 }, { unique: true });
  },
};
