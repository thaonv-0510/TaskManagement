import type { Collection, Db } from "mongodb";
import { MANAGER, MEMBERS, SEED_LOGS, SEED_TASKS } from "@/lib/data";
import { getDb } from "@/lib/mongodb";
import { logModel, type LogDocument } from "@/models/log";
import { memberModel } from "@/models/member";
import { settingsModel } from "@/models/settings";
import { taskModel, type TaskDocument } from "@/models/task";
import { userModel } from "@/models/user";
import {
  createLoginSession,
  createMemberAccount,
  deleteMemberAccount,
  deleteSession,
  ensureAccess,
  findUserByLogin,
  resetAdminPin,
  updateMemberAccount,
  userForPinChange,
  viewerForToken,
} from "@/server/access";
import { BoardError } from "@/server/errors";
import { hashPin, verifyPin } from "@/server/pin";

const PIN_PATTERN = /^\d{4,6}$/;
const NON_DIGITS = /\D/g;
import type { Priority, Task, TaskDraft } from "@/lib/types";
import { PRIORITIES, UNITS } from "@/lib/types";

export { BoardError };

function isDuplicate(error: unknown) {
  return typeof error === "object" && error !== null && "code" in error && (error as { code: number }).code === 11000;
}

async function insertLog(logs: Collection<LogDocument>, message: string, taskId?: string) {
  const entry: LogDocument = {
    id: `L${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
    at: new Date().toISOString(),
    actor: MANAGER.name,
    message,
    taskId,
  };
  await logs.insertOne({ ...entry });
  return entry;
}

async function ensureReady(db: Db) {
  await Promise.all([
    ensureAccess(db),
    taskModel.ensureIndexes(db),
    logModel.ensureIndexes(db),
    memberModel.ensureIndexes(db),
  ]);
  const tasks = taskModel.get(db);
  const logs = logModel.get(db);
  const settings = settingsModel.get(db);
  const members = memberModel.get(db);

  if ((await members.countDocuments()) === 0) {
    try {
      await members.insertMany(MEMBERS.map((member) => ({ ...member })));
    } catch (error) {
      if (!isDuplicate(error)) throw error;
    }
  }

  const existing = await settings.findOne({ _id: settingsModel.id });
  if (!existing) {
    try {
      await settings.insertOne({ _id: settingsModel.id, initialized: false });
    } catch (error) {
      if (!isDuplicate(error)) throw error;
    }
  }

  const current = await settings.findOne({ _id: settingsModel.id });
  if (current?.initialized) return;

  if ((await tasks.countDocuments()) === 0) {
    try {
      await tasks.insertMany(
        SEED_TASKS.map((task, order) => ({
          ...task,
          assignees: [...task.assignees],
          order,
        })),
      );
      await logs.insertMany(SEED_LOGS.map((entry) => ({ ...entry })));
    } catch (error) {
      if (!isDuplicate(error)) throw error;
    }
  }

  await settings.updateOne({ _id: settingsModel.id }, { $set: { initialized: true } });
}

async function readBoard(db: Db) {
  const [tasks, logs, members] = await Promise.all([
    taskModel.get(db).find().sort({ order: 1, id: 1 }).toArray(),
    logModel.get(db).find().sort({ at: -1 }).limit(300).toArray(),
    memberModel.get(db).find().toArray(),
  ]);
  return {
    tasks: tasks.map((task) => taskModel.toTask(task)),
    logs: logs.map((entry) => logModel.toLog(entry)),
    members: members
      .toSorted((left, right) => left.name.localeCompare(right.name, "vi"))
      .map((member) => ({ id: member.id, name: member.name, code: member.code, shift: member.shift })),
  };
}

export async function getBoard(token: string | null) {
  const db = await getDb();
  await ensureReady(db);
  const [board, viewer] = await Promise.all([readBoard(db), viewerForToken(db, token)]);
  return { ...board, viewer };
}

async function requireTask(tasks: Collection<TaskDocument>, id: string) {
  const task = await tasks.findOne({ id });
  if (!task) throw new BoardError("Không tìm thấy công việc.");
  return task;
}

async function saveTask(tasks: Collection<TaskDocument>, id: string, patch: Partial<Task>) {
  const updated = await tasks.findOneAndUpdate({ id }, { $set: patch }, { returnDocument: "after" });
  if (!updated) throw new BoardError("Không tìm thấy công việc.");
  return taskModel.toTask(updated);
}

function readNote(body: object) {
  const note = "note" in body ? body.note : "";
  return typeof note === "string" ? note.trim() : "";
}

function readString(value: unknown, label: string) {
  if (typeof value !== "string" || !value.trim()) throw new BoardError(`${label} không hợp lệ.`);
  return value.trim();
}

function readDraft(value: unknown): TaskDraft {
  if (!value || typeof value !== "object") throw new BoardError("Thiếu nội dung công việc.");
  const draft = value as Partial<TaskDraft>;
  const title = readString(draft.title, "Tiêu đề");
  const description =
    typeof draft.description === "string" && draft.description.trim()
      ? draft.description.trim()
      : `Công đoạn ${title}. Ghi nhận sản lượng theo ca và gửi duyệt khi hoàn thành.`;
  if (!Array.isArray(draft.assignees) || draft.assignees.length === 0) {
    throw new BoardError("Chọn ít nhất một người thực hiện.");
  }
  const assignees = draft.assignees.filter((id): id is string => typeof id === "string");
  if (assignees.length !== draft.assignees.length) {
    throw new BoardError("Người thực hiện không hợp lệ.");
  }
  if (!PRIORITIES.includes(draft.priority as Priority)) throw new BoardError("Độ ưu tiên không hợp lệ.");
  if (typeof draft.totalQty !== "number" || !Number.isInteger(draft.totalQty) || draft.totalQty <= 0) {
    throw new BoardError("Sản lượng phải lớn hơn 0.");
  }
  if (typeof draft.dueDate !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(draft.dueDate)) {
    throw new BoardError("Hạn hoàn thành không hợp lệ.");
  }
  if (typeof draft.unit !== "string" || !UNITS.includes(draft.unit as (typeof UNITS)[number])) {
    throw new BoardError("Đơn vị không hợp lệ.");
  }
  return {
    title,
    description,
    assignees,
    priority: draft.priority as Priority,
    totalQty: draft.totalQty,
    dueDate: draft.dueDate,
    unit: draft.unit,
  };
}

async function nextTaskId(tasks: Collection<TaskDocument>) {
  const docs = await tasks.find({}, { projection: { id: 1 } }).toArray();
  const max = docs.reduce((highest, task) => {
    const value = Number(task.id.replace(NON_DIGITS, ""));
    return Number.isFinite(value) ? Math.max(highest, value) : highest;
  }, 0);
  return `T${String(max + 1).padStart(3, "0")}`;
}

export async function handleAction(body: unknown, token: string | null = null) {
  if (!body || typeof body !== "object" || !("action" in body)) {
    throw new BoardError("Thiếu thao tác.");
  }
  const action = (body as { action: unknown }).action;
  const db = await getDb();
  await ensureReady(db);
  const tasks = taskModel.get(db);
  const logs = logModel.get(db);
  const settings = settingsModel.get(db);

  if (action === "login") {
    const code = readString((body as { code?: unknown }).code, "Tài khoản");
    const pin = readString((body as { pin?: unknown }).pin, "PIN");
    const user = await findUserByLogin(db, code);
    if (!user || !(await verifyPin(pin, user.pin))) {
      throw new BoardError("Tài khoản hoặc PIN không đúng.", 401);
    }
    return createLoginSession(db, user);
  }

  if (action === "logout") {
    await deleteSession(db, token);
    return { ok: true as const };
  }

  if (action === "pin") {
    const currentPin = readString((body as { current?: unknown }).current, "PIN hiện tại");
    const next = readString((body as { next?: unknown }).next, "PIN mới");
    const user = await userForPinChange(db, currentPin, token);
    if (!user) throw new BoardError("PIN hiện tại không đúng.");
    if (!PIN_PATTERN.test(next)) throw new BoardError("PIN mới phải là 4 đến 6 chữ số.");
    if (next === currentPin) throw new BoardError("PIN mới cần khác PIN hiện tại.");
    await userModel.get(db).updateOne({ id: user.id }, { $set: { pin: await hashPin(next) } });
    const log = await insertLog(logs, "Đổi PIN đăng nhập");
    return { log };
  }

  if (action === "createMember") {
    const member = await createMemberAccount(db, token, (body as { member?: unknown }).member);
    return { member };
  }

  if (action === "updateMember") {
    const id = readString((body as { id?: unknown }).id, "Thành viên");
    const member = await updateMemberAccount(db, token, id, (body as { member?: unknown }).member);
    return { member };
  }

  if (action === "deleteMember") {
    const id = readString((body as { id?: unknown }).id, "Thành viên");
    return deleteMemberAccount(db, token, id);
  }

  if (action === "reset") {
    await Promise.all([
      tasks.deleteMany({}),
      logs.deleteMany({}),
      settings.updateOne({ _id: settingsModel.id }, { $set: { initialized: true } }, { upsert: true }),
      resetAdminPin(db),
    ]);
    await Promise.all([
      tasks.insertMany(SEED_TASKS.map((task, order) => ({ ...task, assignees: [...task.assignees], order }))),
      logs.insertMany(SEED_LOGS.map((entry) => ({ ...entry }))),
    ]);
    return readBoard(db);
  }

  if (action === "reorder") {
    const fromId = readString((body as { fromId?: unknown }).fromId, "Việc nguồn");
    const toId = readString((body as { toId?: unknown }).toId, "Việc đích");
    if (fromId === toId) return { tasks: (await readBoard(db)).tasks };
    const docs = await tasks.find().sort({ order: 1, id: 1 }).toArray();
    const from = docs.findIndex((task) => task.id === fromId);
    const to = docs.findIndex((task) => task.id === toId);
    if (from < 0 || to < 0) throw new BoardError("Không tìm thấy việc cần sắp xếp.");
    const [item] = docs.splice(from, 1);
    docs.splice(to, 0, item);
    await tasks.bulkWrite(
      docs.map((doc, order) => ({
        updateOne: { filter: { id: doc.id }, update: { $set: { order } } },
      })),
    );
    return { tasks: docs.map((task) => taskModel.toTask(task)) };
  }

  if (action === "create") {
    const draft = readDraft((body as { draft?: unknown }).draft);
    const [memberDocs, first, id] = await Promise.all([
      memberModel.get(db).find({}, { projection: { id: 1, name: 1 } }).toArray(),
      tasks.find().sort({ order: 1 }).limit(1).next(),
      nextTaskId(tasks),
    ]);
    const known = new Map(memberDocs.map((member) => [member.id, member.name]));
    if (draft.assignees.some((assignee) => !known.has(assignee))) throw new BoardError("Người thực hiện không hợp lệ.");
    const task: TaskDocument = {
      id,
      ...draft,
      status: "Đang làm",
      doneQty: 0,
      rating: null,
      finishedAt: null,
      createdAt: new Date().toISOString(),
      order: first ? first.order - 1 : 0,
    };
    await tasks.insertOne({ ...task });
    const names = draft.assignees.map((assignee) => known.get(assignee) ?? assignee).join(", ");
    const log = await insertLog(logs, `Giao việc ${id} — ${draft.title} cho ${names}`, id);
    return { task: taskModel.toTask(task), log };
  }

  const id = readString((body as { id?: unknown }).id, "Mã việc");
  const current = await requireTask(tasks, id);

  if (action === "delete") {
    if (current.status === "Đã duyệt") throw new BoardError("Không xóa việc đã duyệt.");
    await tasks.deleteOne({ id });
    const log = await insertLog(logs, `Xóa việc ${id} — ${current.title}`, id);
    return { log };
  }

  if (action === "update") {
    const doneQty = (body as { doneQty?: unknown }).doneQty;
    const note = readNote(body);
    if (typeof doneQty !== "number" || !Number.isInteger(doneQty) || doneQty < 0 || doneQty > current.totalQty) {
      throw new BoardError(`Sản lượng phải từ 0 đến ${current.totalQty}.`);
    }
    if (current.status !== "Đang làm" && current.status !== "Tạm dừng") {
      throw new BoardError("Chỉ cập nhật được việc đang làm hoặc tạm dừng.");
    }
    const task = await saveTask(tasks, id, { doneQty });
    const log = await insertLog(
      logs,
      `Cập nhật ${id}: ${doneQty}/${current.totalQty} ${current.unit}${note ? ` · ${note}` : ""}`,
      id,
    );
    return { task, log };
  }

  if (action === "finish") {
    if (current.status !== "Đang làm") throw new BoardError("Chỉ gửi duyệt được việc đang làm.");
    const task = await saveTask(tasks, id, {
      status: "Chờ duyệt",
      doneQty: current.totalQty,
      rating: null,
      finishedAt: null,
    });
    const log = await insertLog(
      logs,
      `Gửi duyệt ${id} — ${current.title} · ${current.totalQty}/${current.totalQty} ${current.unit}`,
      id,
    );
    return { task, log };
  }

  if (action === "approve") {
    const rating = (body as { rating?: unknown }).rating;
    const note = readNote(body);
    if (current.status !== "Chờ duyệt") throw new BoardError("Việc này không ở trạng thái chờ duyệt.");
    if (typeof rating !== "number" || !Number.isInteger(rating) || rating < 1 || rating > 5) {
      throw new BoardError("Điểm đánh giá phải từ 1 đến 5.");
    }
    const task = await saveTask(tasks, id, {
      status: "Đã duyệt",
      rating,
      finishedAt: new Date().toISOString(),
    });
    const log = await insertLog(logs, `Duyệt ${id} — ${current.title} · ${rating} sao${note ? ` · ${note}` : ""}`, id);
    return { task, log };
  }

  if (action === "reject") {
    const note = readString((body as { note?: unknown }).note, "Lý do");
    if (current.status !== "Chờ duyệt") throw new BoardError("Việc này không ở trạng thái chờ duyệt.");
    const task = await saveTask(tasks, id, { status: "Đang làm", rating: null });
    const log = await insertLog(logs, `Trả lại ${id} — ${current.title}: ${note}`, id);
    return { task, log };
  }

  if (action === "pause") {
    if (current.status !== "Đang làm") throw new BoardError("Chỉ tạm dừng được việc đang làm.");
    const task = await saveTask(tasks, id, { status: "Tạm dừng" });
    const log = await insertLog(logs, `Tạm dừng ${id} — ${current.title}`, id);
    return { task, log };
  }

  if (action === "resume") {
    if (current.status !== "Tạm dừng") throw new BoardError("Việc này không đang tạm dừng.");
    const task = await saveTask(tasks, id, { status: "Đang làm" });
    const log = await insertLog(logs, `Tiếp tục ${id} — ${current.title}`, id);
    return { task, log };
  }

  throw new BoardError("Thao tác không được hỗ trợ.");
}
