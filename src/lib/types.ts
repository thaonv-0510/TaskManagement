export type Shift = "A" | "B";

export type Priority = "Cao" | "Trung bình" | "Thấp";

export type Status = "Đang làm" | "Chờ duyệt" | "Đã duyệt" | "Tạm dừng";

export type Member = {
  id: string;
  name: string;
  code: string;
  shift: Shift;
};

export type Permission = {
  id: string;
  name: string;
  description: string;
};

export type Role = {
  id: string;
  name: string;
  description: string;
  permissionIds: string[];
};

export type User = {
  id: string;
  username: string;
  name: string;
  code: string;
  pin: string;
  roleId: string;
  active: boolean;
  createdAt: string;
};

export type PublicUser = {
  id: string;
  username: string;
  name: string;
  code: string;
  roleId: string;
  roleName: string;
  active: boolean;
  createdAt: string;
};

export type SessionUser = PublicUser & {
  permissions: string[];
};

export type Task = {
  id: string;
  title: string;
  description: string;
  assignees: string[];
  priority: Priority;
  status: Status;
  doneQty: number;
  totalQty: number;
  unit: string;
  dueDate: string;
  rating: number | null;
  finishedAt: string | null;
  createdAt: string;
};

export type LogEntry = {
  id: string;
  at: string;
  actor: string;
  message: string;
  taskId?: string;
};

export type TaskDraft = {
  title: string;
  description: string;
  assignees: string[];
  priority: Priority;
  totalQty: number;
  dueDate: string;
  unit: string;
};

export const PRIORITIES: Priority[] = ["Cao", "Trung bình", "Thấp"];

export const STATUSES: Status[] = ["Đang làm", "Chờ duyệt", "Đã duyệt", "Tạm dừng"];

export const UNITS = ["ea", "bộ", "cái"] as const;
