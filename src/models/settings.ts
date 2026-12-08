import type { Db } from "mongodb";

export type SettingsDocument = {
  _id: string;
  initialized: boolean;
};

export const settingsModel = {
  name: "settings",
  id: "app",

  get(db: Db) {
    return db.collection<SettingsDocument>(this.name);
  },
};
