import type { Db } from "mongodb";
import type { LogEntry } from "@/lib/types";

export type LogDocument = LogEntry;

export const logModel = {
  name: "logs",

  get(db: Db) {
    return db.collection<LogDocument>(this.name);
  },

  async ensureIndexes(db: Db) {
    await this.get(db).createIndex({ at: -1 });
  },

  toLog(doc: LogDocument): LogEntry {
    return {
      id: doc.id,
      at: doc.at,
      actor: doc.actor,
      message: doc.message,
      taskId: doc.taskId,
    };
  },
};
