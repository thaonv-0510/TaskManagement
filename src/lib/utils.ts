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

export function fold(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase();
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

export function people(ids: string[], members: Member[] = MEMBERS) {
  return ids.map((id) => members.find((member) => member.id === id)?.name ?? id).join(", ");
}

export function summarize(tasks: Task[]) {
  return {
    total: tasks.length,
    doing: tasks.filter((task) => task.status === "Đang làm").length,
    review: tasks.filter((task) => task.status === "Chờ duyệt").length,
    done: tasks.filter((task) => task.status === "Đã duyệt").length,
    paused: tasks.filter((task) => task.status === "Tạm dừng").length,
    overdue: tasks.filter(isOverdue).length,
  };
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
  return tasks.filter((task) => {
    if (query) {
      const names = fold(people(task.assignees, members));
      const haystack = `${fold(task.id)} ${fold(task.title)} ${names}`;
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
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 1).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function evaluate(tasks: Task[], members: Member[] = MEMBERS) {
  return members.map((member) => {
    const mine = tasks.filter((task) => task.assignees.includes(member.id));
    const done = mine.filter((task) => task.status === "Đã duyệt");
    const doing = mine.filter((task) => task.status === "Đang làm" || task.status === "Tạm dừng");
    const review = mine.filter((task) => task.status === "Chờ duyệt");
    const produced = mine.reduce((sum, task) => sum + task.doneQty, 0);
    const planned = mine.reduce((sum, task) => sum + task.totalQty, 0);
    const ratings = done
      .map((task) => task.rating)
      .filter((value): value is number => typeof value === "number");
    const avg = ratings.length ? ratings.reduce((sum, value) => sum + value, 0) / ratings.length : null;
    const onTime = done.filter((task) => task.finishedAt && task.finishedAt.slice(0, 10) <= task.dueDate).length;
    return {
      member,
      assigned: mine.length,
      done: done.length,
      doing: doing.length,
      review: review.length,
      produced,
      planned,
      avg,
      onTime,
    };
  });
}

export function overview(tasks: Task[]) {
  const done = tasks.filter((task) => task.status === "Đã duyệt");
  const produced = tasks.reduce((sum, task) => sum + task.doneQty, 0);
  const planned = tasks.reduce((sum, task) => sum + task.totalQty, 0);
  const ratings = done
    .map((task) => task.rating)
    .filter((value): value is number => typeof value === "number");
  const onTime = done.filter((task) => task.finishedAt && task.finishedAt.slice(0, 10) <= task.dueDate).length;
  return {
    completion: tasks.length ? done.length / tasks.length : 0,
    produced,
    planned,
    outputRate: planned ? produced / planned : 0,
    avg: ratings.length ? ratings.reduce((sum, value) => sum + value, 0) / ratings.length : null,
    onTime,
    doneCount: done.length,
    onTimeRate: done.length ? onTime / done.length : 0,
  };
}

export function priorityCounts(tasks: Task[]) {
  return (["Cao", "Trung bình", "Thấp"] as Priority[]).map((priority) => ({
    priority,
    count: tasks.filter((task) => task.priority === priority).length,
  }));
}
