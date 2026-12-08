import type { AuthSession } from "./session";
import { authHeaders } from "./session";
import type { LogEntry, Member, Permission, PublicUser, Role, SessionUser, Shift, Task, TaskDraft } from "./types";

export type Board = {
  tasks: Task[];
  logs: LogEntry[];
  members: Member[];
};

export type BoardView = Board & {
  viewer: SessionUser | null;
};

export type TaskMutation = {
  task: Task;
  log: LogEntry;
};

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });
  const data = (await response.json().catch(() => null)) as (T & { error?: string }) | null;
  if (!response.ok) {
    const error = new Error(data?.error || "Không lưu được dữ liệu vào MongoDB.") as Error & { status?: number };
    error.status = response.status;
    throw error;
  }
  return data as T;
}

export function getBoard() {
  return requestJson<BoardView>("/api/board", { cache: "no-store", headers: authHeaders() });
}

export function createMember(member: { name: string; code: string; shift: Shift }) {
  return requestJson<{ member: Member }>("/api/board", {
    method: "POST",
    headers: authHeaders(),
    body: JSON.stringify({ action: "createMember", member }),
  });
}

export function updateMember(id: string, member: { name: string; code: string; shift: Shift }) {
  return requestJson<{ member: Member }>("/api/board", {
    method: "POST",
    headers: authHeaders(),
    body: JSON.stringify({ action: "updateMember", id, member }),
  });
}

export function deleteMember(id: string) {
  return requestJson<{ ok: true }>("/api/board", {
    method: "POST",
    headers: authHeaders(),
    body: JSON.stringify({ action: "deleteMember", id }),
  });
}

export function createTask(draft: TaskDraft) {
  return requestJson<TaskMutation>("/api/board", {
    method: "POST",
    body: JSON.stringify({ action: "create", draft }),
  });
}

export function updateTask(id: string, doneQty: number, note: string) {
  return requestJson<TaskMutation>("/api/board", {
    method: "POST",
    body: JSON.stringify({ action: "update", id, doneQty, note }),
  });
}

export function finishTask(id: string) {
  return requestJson<TaskMutation>("/api/board", {
    method: "POST",
    body: JSON.stringify({ action: "finish", id }),
  });
}

export function approveTask(id: string, rating: number, note: string) {
  return requestJson<TaskMutation>("/api/board", {
    method: "POST",
    body: JSON.stringify({ action: "approve", id, rating, note }),
  });
}

export function rejectTask(id: string, note: string) {
  return requestJson<TaskMutation>("/api/board", {
    method: "POST",
    body: JSON.stringify({ action: "reject", id, note }),
  });
}

export function pauseTask(id: string) {
  return requestJson<TaskMutation>("/api/board", {
    method: "POST",
    body: JSON.stringify({ action: "pause", id }),
  });
}

export function resumeTask(id: string) {
  return requestJson<TaskMutation>("/api/board", {
    method: "POST",
    body: JSON.stringify({ action: "resume", id }),
  });
}

export function deleteTask(id: string) {
  return requestJson<{ log: LogEntry }>("/api/board", {
    method: "POST",
    body: JSON.stringify({ action: "delete", id }),
  });
}

export function reorderTasks(fromId: string, toId: string) {
  return requestJson<{ tasks: Task[] }>("/api/board", {
    method: "POST",
    body: JSON.stringify({ action: "reorder", fromId, toId }),
  });
}

export function resetBoard() {
  return requestJson<Board>("/api/board", {
    method: "POST",
    body: JSON.stringify({ action: "reset" }),
  });
}

export function changePin(current: string, next: string) {
  return requestJson<{ log: LogEntry }>("/api/board", {
    method: "POST",
    headers: authHeaders(),
    body: JSON.stringify({ action: "pin", current, next }),
  });
}

export function login(code: string, pin: string) {
  return requestJson<AuthSession>("/api/board", {
    method: "POST",
    body: JSON.stringify({ action: "login", code, pin }),
  });
}

export function logout() {
  return requestJson<{ ok: true }>("/api/board", {
    method: "POST",
    headers: authHeaders(),
    body: JSON.stringify({ action: "logout" }),
  });
}

export type SettingsDirectory = {
  users: PublicUser[];
  roles: Role[];
  permissions: Permission[];
  members: Member[];
};

export function getSettings() {
  return requestJson<SettingsDirectory>("/api/settings", { cache: "no-store", headers: authHeaders() });
}

export function createSettingsUser(user: {
  name: string;
  username: string;
  code: string;
  pin: string;
  roleId: string;
  memberId?: string;
}) {
  return requestJson<{ user: PublicUser }>("/api/settings", {
    method: "POST",
    headers: authHeaders(),
    body: JSON.stringify({ action: "createUser", user }),
  });
}

export function updateSettingsUser(
  userId: string,
  user: { name: string; username: string; code: string; pin: string; roleId: string },
) {
  return requestJson<{ user: PublicUser }>("/api/settings", {
    method: "POST",
    headers: authHeaders(),
    body: JSON.stringify({ action: "updateUser", userId, user }),
  });
}

export function createSettingsRole(role: { name: string; description: string }) {
  return requestJson<{ role: Role }>("/api/settings", {
    method: "POST",
    headers: authHeaders(),
    body: JSON.stringify({ action: "createRole", role }),
  });
}

export function assignSettingsPermissions(roleId: string, permissionIds: string[]) {
  return requestJson<{ role: Role }>("/api/settings", {
    method: "POST",
    headers: authHeaders(),
    body: JSON.stringify({ action: "assignPermissions", roleId, permissionIds }),
  });
}
