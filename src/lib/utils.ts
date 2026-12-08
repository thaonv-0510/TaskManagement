import { MEMBERS } from "./data";
import type { Member, Priority, Status, Task } from "./types";

/** Ngày làm việc của dữ liệu mẫu, khớp hạn được tô màu trên bảng. */
export const APP_TODAY = "2026-12-07";

export function isOverdue(task: Task) {
  return task.status !== "Đã duyệt" && task.dueDate < APP_TODAY;
}

export function isDueToday(task: Task) {
  return task.status !== "Đã duyệt" && task.dueDate === APP_TODAY;
}

export function percent(done: number, total: number) {
  if (total <= 0) return 0;
  return Math.round((done / total) * 100);
}

const DIACRITICS = /[\u0300-\u036f]/g;
const WHITESPACE = /\s+/;

export function fold(value: string) {
  return value.normalize("NFD").replace(DIACRITICS, "").replaceAll("đ", "d").replaceAll("Đ", "D").toLowerCase();
}

export function formatWhen(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function formatQty(value: number) {
  return new Intl.NumberFormat("vi-VN").format(value);
}

function memberIndex(members: Member[]) {
  return new Map(members.map((member) => [member.id, member]));
}

function namesOf(ids: string[], byId: Map<string, Member>) {
  return ids.map((id) => byId.get(id)?.name ?? id).join(", ");
}

export function people(ids: string[], members: Member[] = MEMBERS) {
  return namesOf(ids, memberIndex(members));
}

export function summarize(tasks: Task[]) {
  let doing = 0;
  let review = 0;
  let done = 0;
  let paused = 0;
  let overdue = 0;
  for (const task of tasks) {
    if (task.status === "Đang làm") doing += 1;
    else if (task.status === "Chờ duyệt") review += 1;
    else if (task.status === "Đã duyệt") done += 1;
    else if (task.status === "Tạm dừng") paused += 1;
    if (isOverdue(task)) overdue += 1;
  }
  return { total: tasks.length, doing, review, done, paused, overdue };
}

export type ListFilters = {
  query: string;
  status: "all" | Status;
  member: string;
  priority: "all" | Priority;
  overdueOnly: boolean;
};

export function filterTasks(tasks: Task[], filters: ListFilters, members: Member[] = MEMBERS) {
  const query = fold(filters.query.trim());
  const byId = memberIndex(members);
  return tasks.filter((task) => {
    if (query) {
      const haystack = `${fold(task.id)} ${fold(task.title)} ${fold(namesOf(task.assignees, byId))}`;
      if (!haystack.includes(query)) return false;
    }
    if (filters.status !== "all" && task.status !== filters.status) return false;
    if (filters.member !== "all" && !task.assignees.includes(filters.member)) return false;
    if (filters.priority !== "all" && task.priority !== filters.priority) return false;
    if (filters.overdueOnly && !isOverdue(task)) return false;
    return true;
  });
}

const AVATAR_TONES = [
  "bg-blue-100 text-blue-700",
  "bg-emerald-100 text-emerald-700",
  "bg-amber-100 text-amber-800",
  "bg-rose-100 text-rose-700",
  "bg-violet-100 text-violet-700",
  "bg-cyan-100 text-cyan-700",
  "bg-orange-100 text-orange-700",
  "bg-teal-100 text-teal-700",
  "bg-fuchsia-100 text-fuchsia-700",
  "bg-sky-100 text-sky-700",
];

export function avatarTone(id: string) {
  const index = MEMBERS.findIndex((member) => member.id === id);
  if (index >= 0) return AVATAR_TONES[index % AVATAR_TONES.length];
  let hash = 0;
  for (const char of id) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return AVATAR_TONES[hash % AVATAR_TONES.length];
}

export function initials(name: string) {
  const parts = name.trim().split(WHITESPACE).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 1).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function evaluate(tasks: Task[], members: Member[] = MEMBERS) {
  const buckets = new Map<string, Task[]>();
  for (const member of members) buckets.set(member.id, []);
  for (const task of tasks) {
    for (const id of task.assignees) buckets.get(id)?.push(task);
  }

  return members.map((member) => {
    const mine = buckets.get(member.id) ?? [];
    let done = 0;
    let doing = 0;
    let review = 0;
    let produced = 0;
    let planned = 0;
    let ratingSum = 0;
    let ratingCount = 0;
    let onTime = 0;
    for (const task of mine) {
      produced += task.doneQty;
      planned += task.totalQty;
      if (task.status === "Đã duyệt") {
        done += 1;
        if (typeof task.rating === "number") {
          ratingSum += task.rating;
          ratingCount += 1;
        }
        if (task.finishedAt && task.finishedAt.slice(0, 10) <= task.dueDate) onTime += 1;
      } else if (task.status === "Đang làm" || task.status === "Tạm dừng") {
        doing += 1;
      } else if (task.status === "Chờ duyệt") {
        review += 1;
      }
    }
    return {
      member,
      assigned: mine.length,
      done,
      doing,
      review,
      produced,
      planned,
      avg: ratingCount ? ratingSum / ratingCount : null,
      onTime,
    };
  });
}

export function overview(tasks: Task[]) {
  let doneCount = 0;
  let produced = 0;
  let planned = 0;
  let ratingSum = 0;
  let ratingCount = 0;
  let onTime = 0;
  for (const task of tasks) {
    produced += task.doneQty;
    planned += task.totalQty;
    if (task.status !== "Đã duyệt") continue;
    doneCount += 1;
    if (typeof task.rating === "number") {
      ratingSum += task.rating;
      ratingCount += 1;
    }
    if (task.finishedAt && task.finishedAt.slice(0, 10) <= task.dueDate) onTime += 1;
  }
  return {
    completion: tasks.length ? doneCount / tasks.length : 0,
    produced,
    planned,
    outputRate: planned ? produced / planned : 0,
    avg: ratingCount ? ratingSum / ratingCount : null,
    onTime,
    doneCount,
    onTimeRate: doneCount ? onTime / doneCount : 0,
  };
}

export function priorityCounts(tasks: Task[]) {
  const counts: Record<Priority, number> = { Cao: 0, "Trung bình": 0, Thấp: 0 };
  for (const task of tasks) counts[task.priority] += 1;
  return (["Cao", "Trung bình", "Thấp"] as const).map((priority) => ({
    priority,
    count: counts[priority],
  }));
}
