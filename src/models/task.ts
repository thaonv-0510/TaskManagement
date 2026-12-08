import type { Db } from "mongodb";
import type { Task } from "@/lib/types";

export type TaskDocument = Task & { order: number };

export const taskModel = {
  name: "tasks",

  get(db: Db) {
    return db.collection<TaskDocument>(this.name);
  },

  async ensureIndexes(db: Db) {
    const collection = this.get(db);
    await Promise.all([
      collection.createIndex({ id: 1 }, { unique: true }),
      collection.createIndex({ order: 1 }),
    ]);
  },

  toTask(doc: TaskDocument): Task {
    return {
      id: doc.id,
      title: doc.title,
      description: doc.description,
      assignees: doc.assignees,
      priority: doc.priority,
      status: doc.status,
      doneQty: doc.doneQty,
      totalQty: doc.totalQty,
      unit: doc.unit,
      dueDate: doc.dueDate,
      rating: doc.rating,
      finishedAt: doc.finishedAt,
      createdAt: doc.createdAt,
    };
  },
};
