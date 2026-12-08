import { randomBytes } from "node:crypto";
import type { Db } from "mongodb";
import { ADMIN_USER, PERMISSIONS, SUPER_USER_ROLE } from "@/lib/access";
import { memberModel } from "@/models/member";
import { permissionModel } from "@/models/permission";
import { roleModel } from "@/models/role";
import { sessionModel, type SessionDocument } from "@/models/session";
import { taskModel } from "@/models/task";
import { userModel, type UserDocument } from "@/models/user";
import { BoardError } from "@/server/errors";
import { hashPin, verifyPin } from "@/server/pin";
import type { Member, Permission, PublicUser, Role, SessionUser, Shift } from "@/lib/types";
import { fold } from "@/lib/utils";

const SESSION_MS = 8 * 60 * 60 * 1000;
const USERNAME_PATTERN = /^[a-z0-9._-]{3,32}$/;
const CODE_PATTERN = /^\d{4,12}$/;
const PIN_PATTERN = /^\d{4,6}$/;
const SLUG_PATTERN = /[^a-z0-9]+/g;

function isDuplicate(error: unknown) {
  return typeof error === "object" && error !== null && "code" in error && (error as { code: number }).code === 11000;
}

function bearerToken(header: string | null) {
  if (!header?.startsWith("Bearer ")) return null;
  const token = header.slice("Bearer ".length).trim();
  return token || null;
}

export function readBearer(request: Request) {
  return bearerToken(request.headers.get("authorization"));
}

function publicUser(user: UserDocument, roleName: string): PublicUser {
  return {
    id: user.id,
    username: user.username,
    name: user.name,
    code: user.code,
    roleId: user.roleId,
    roleName,
    active: user.active,
    createdAt: user.createdAt,
  };
}

export async function toSessionUser(db: Db, user: UserDocument): Promise<SessionUser> {
  const role = await roleModel.get(db).findOne({ id: user.roleId });
  return {
    ...publicUser(user, role?.name ?? user.roleId),
    permissions: role?.permissionIds ?? [],
  };
}

export async function ensureAccess(db: Db) {
  await Promise.all([
    permissionModel.ensureIndexes(db),
    roleModel.ensureIndexes(db),
    userModel.ensureIndexes(db),
    sessionModel.ensureIndexes(db),
  ]);

  const permissions = permissionModel.get(db);
  const roles = roleModel.get(db);
  const users = userModel.get(db);

  try {
    await permissions.bulkWrite(
      PERMISSIONS.map((permission) => ({
        updateOne: {
          filter: { id: permission.id },
          update: { $setOnInsert: permission },
          upsert: true,
        },
      })),
    );
    await roles.updateOne({ id: SUPER_USER_ROLE.id }, { $setOnInsert: { ...SUPER_USER_ROLE } }, { upsert: true });
    const admin = await users.findOne({ id: ADMIN_USER.id });
    if (!admin) {
      await users.insertOne({ ...ADMIN_USER, pin: await hashPin(ADMIN_USER.pin) });
    }
  } catch (error) {
    if (!isDuplicate(error)) throw error;
  }

  await roles.updateOne(
    { id: SUPER_USER_ROLE.id },
    { $addToSet: { permissionIds: { $each: ["member.create", "member.update", "member.delete"] } } },
  );
}

export async function viewerForToken(db: Db, token: string | null) {
  if (!token) return null;
  const session = await findLiveSession(db, token);
  if (!session) return null;
  const user = await userModel.get(db).findOne({ id: session.userId, active: true });
  if (!user) return null;
  return toSessionUser(db, user);
}

export async function findUserByLogin(db: Db, login: string) {
  return userModel.get(db).findOne({
    active: true,
    $or: [{ username: login }, { code: login }],
  });
}

export async function resetAdminPin(db: Db) {
  await userModel.get(db).updateOne({ id: ADMIN_USER.id }, { $set: { pin: await hashPin(ADMIN_USER.pin) } });
}

function sessionExpiry(session: SessionDocument) {
  if (session.expiresAt instanceof Date && !Number.isNaN(session.expiresAt.getTime())) return session.expiresAt;
  const created = Date.parse(session.createdAt);
  if (!Number.isFinite(created)) return null;
  return new Date(created + SESSION_MS);
}

async function findLiveSession(db: Db, token: string) {
  const sessions = sessionModel.get(db);
  const session = await sessions.findOne({ token });
  if (!session) return null;
  const expiresAt = sessionExpiry(session);
  if (!expiresAt || expiresAt.getTime() <= Date.now()) {
    await sessions.deleteOne({ token });
    return null;
  }
  if (!(session.expiresAt instanceof Date)) {
    await sessions.updateOne({ token }, { $set: { expiresAt } });
  }
  return session;
}

export async function createLoginSession(db: Db, user: UserDocument) {
  const token = randomBytes(32).toString("hex");
  const createdAt = new Date();
  const expiresAt = new Date(createdAt.getTime() + SESSION_MS);
  await sessionModel.get(db).insertOne({
    token,
    userId: user.id,
    createdAt: createdAt.toISOString(),
    expiresAt,
  });
  return { token, expiresAt: expiresAt.toISOString(), user: await toSessionUser(db, user) };
}

export async function deleteSession(db: Db, token: string | null) {
  if (!token) return;
  await sessionModel.get(db).deleteOne({ token });
}

export async function userForPinChange(db: Db, currentPin: string, token: string | null) {
  if (token) {
    const session = await findLiveSession(db, token);
    if (!session) throw new BoardError("Phiên đăng nhập đã hết hạn.", 401);
    const user = await userModel.get(db).findOne({ id: session.userId, active: true });
    if (user && (await verifyPin(currentPin, user.pin))) return user;
    return null;
  }
  const users = await userModel.get(db).find({ active: true }).toArray();
  for (const user of users) {
    if (await verifyPin(currentPin, user.pin)) return user;
  }
  return null;
}

async function requireUser(db: Db, token: string | null) {
  if (!token) throw new BoardError("Cần đăng nhập để quản lý người dùng.", 401);
  const session = await findLiveSession(db, token);
  if (!session) throw new BoardError("Phiên đăng nhập đã hết hạn.", 401);
  const user = await userModel.get(db).findOne({ id: session.userId, active: true });
  if (!user) throw new BoardError("Tài khoản không còn hoạt động.", 401);
  const sessionUser = await toSessionUser(db, user);
  return { user, sessionUser };
}

function requirePermission(sessionUser: SessionUser, permission: string) {
  if (!sessionUser.permissions.includes(permission)) {
    throw new BoardError("Bạn không có quyền thực hiện thao tác này.", 403);
  }
}

export async function listDirectory(db: Db, token: string | null) {
  const { sessionUser } = await requireUser(db, token);
  const canUsers = sessionUser.permissions.includes("user.manage");
  const canRoles = sessionUser.permissions.includes("role.manage");
  if (!canUsers && !canRoles) throw new BoardError("Bạn không có quyền vào cài đặt.", 403);

  const [roles, permissions, users, memberDocs] = await Promise.all([
    roleModel.get(db).find().sort({ name: 1 }).toArray(),
    permissionModel.get(db).find().sort({ id: 1 }).toArray(),
    userModel.get(db).find().sort({ createdAt: 1 }).toArray(),
    memberModel.get(db).find().toArray(),
  ]);
  const members = memberDocs.toSorted((left, right) => left.name.localeCompare(right.name, "vi"));
  const names = new Map(roles.map((role) => [role.id, role.name]));
  return {
    users: users.map((user) => publicUser(user, names.get(user.roleId) ?? user.roleId)),
    roles: roles.map((role) => ({
      id: role.id,
      name: role.name,
      description: role.description,
      permissionIds: role.permissionIds,
    })),
    permissions: permissions.map((permission) => ({
      id: permission.id,
      name: permission.name,
      description: permission.description,
    })),
    members: members.map((member) => ({ id: member.id, name: member.name, code: member.code, shift: member.shift })),
  };
}

function readText(value: unknown, label: string) {
  if (typeof value !== "string" || !value.trim()) throw new BoardError(`${label} không hợp lệ.`);
  return value.trim();
}

export async function createUserAccount(db: Db, token: string | null, input: unknown) {
  const { sessionUser } = await requireUser(db, token);
  requirePermission(sessionUser, "user.manage");
  if (!input || typeof input !== "object") throw new BoardError("Thiếu thông tin người dùng.");
  const draft = input as Record<string, unknown>;
  const username = readText(draft.username, "Tài khoản").toLowerCase();
  const pin = readText(draft.pin, "PIN");
  const memberId = typeof draft.memberId === "string" ? draft.memberId.trim() : "";
  let name = "";
  let code = "";
  if (memberId) {
    const member = await memberModel.get(db).findOne({ id: memberId });
    if (!member) throw new BoardError("Không tìm thấy thành viên.");
    name = member.name;
    code = member.code;
  } else {
    name = readText(draft.name, "Họ tên");
    code = readText(draft.code, "Mã nhân viên");
  }
  const roleId = readText(draft.roleId, "Vai trò");
  if (!USERNAME_PATTERN.test(username)) {
    throw new BoardError("Tài khoản dùng 3–32 ký tự chữ, số, dấu chấm, gạch dưới hoặc gạch ngang.");
  }
  if (!CODE_PATTERN.test(code)) throw new BoardError("Mã nhân viên phải là 4 đến 12 chữ số.");
  if (!PIN_PATTERN.test(pin)) throw new BoardError("PIN phải là 4 đến 6 chữ số.");
  const [role, pinHash] = await Promise.all([roleModel.get(db).findOne({ id: roleId }), hashPin(pin)]);
  if (!role) throw new BoardError("Vai trò không tồn tại.");
  const user: UserDocument = {
    id: `u${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
    username,
    name,
    code,
    pin: pinHash,
    roleId,
    active: true,
    createdAt: new Date().toISOString(),
  };
  try {
    await userModel.get(db).insertOne(user);
  } catch (error) {
    if (isDuplicate(error)) throw new BoardError("Tài khoản hoặc mã nhân viên đã tồn tại.");
    throw error;
  }
  return { user: publicUser(user, role.name) };
}

export async function updateUserAccount(db: Db, token: string | null, userId: string, input: unknown) {
  const { sessionUser } = await requireUser(db, token);
  requirePermission(sessionUser, "user.manage");
  if (!input || typeof input !== "object") throw new BoardError("Thiếu thông tin người dùng.");
  const existing = await userModel.get(db).findOne({ id: userId });
  if (!existing) throw new BoardError("Không tìm thấy người dùng.");
  const draft = input as Record<string, unknown>;
  const name = readText(draft.name, "Họ tên");
  const username = readText(draft.username, "Tài khoản").toLowerCase();
  const code = readText(draft.code, "Mã nhân viên");
  const roleId = readText(draft.roleId, "Vai trò");
  const pin = typeof draft.pin === "string" ? draft.pin.trim() : "";
  if (!USERNAME_PATTERN.test(username)) {
    throw new BoardError("Tài khoản dùng 3–32 ký tự chữ, số, dấu chấm, gạch dưới hoặc gạch ngang.");
  }
  if (!CODE_PATTERN.test(code)) throw new BoardError("Mã nhân viên phải là 4 đến 12 chữ số.");
  if (pin && !PIN_PATTERN.test(pin)) throw new BoardError("PIN phải là 4 đến 6 chữ số.");
  const pinHash = pin ? hashPin(pin) : null;
  const role = await roleModel.get(db).findOne({ id: roleId });
  if (!role) throw new BoardError("Vai trò không tồn tại.");
  if (existing.roleId === SUPER_USER_ROLE.id && roleId !== SUPER_USER_ROLE.id) {
    const others = await userModel.get(db).countDocuments({
      id: { $ne: existing.id },
      roleId: SUPER_USER_ROLE.id,
      active: true,
    });
    if (others === 0) throw new BoardError("Cần giữ ít nhất một Super user.");
  }
  const patch: Partial<UserDocument> = { name, username, code, roleId };
  if (pinHash) patch.pin = await pinHash;
  try {
    const updated = await userModel.get(db).findOneAndUpdate({ id: userId }, { $set: patch }, { returnDocument: "after" });
    if (!updated) throw new BoardError("Không tìm thấy người dùng.");
    return { user: publicUser(updated, role.name) };
  } catch (error) {
    if (error instanceof BoardError) throw error;
    if (isDuplicate(error)) throw new BoardError("Tài khoản hoặc mã nhân viên đã tồn tại.");
    throw error;
  }
}

export async function createRoleAccount(db: Db, token: string | null, input: unknown) {
  const { sessionUser } = await requireUser(db, token);
  requirePermission(sessionUser, "role.manage");
  if (!input || typeof input !== "object") throw new BoardError("Thiếu thông tin vai trò.");
  const draft = input as Record<string, unknown>;
  const name = readText(draft.name, "Tên vai trò");
  const description = typeof draft.description === "string" ? draft.description.trim() : "";
  const role: Role = {
    id: `role_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
    name,
    description,
    permissionIds: [],
  };
  await roleModel.get(db).insertOne(role);
  return { role };
}

export async function assignRolePermissions(db: Db, token: string | null, roleId: string, permissionIds: unknown) {
  const { sessionUser } = await requireUser(db, token);
  requirePermission(sessionUser, "role.manage");
  if (!Array.isArray(permissionIds) || permissionIds.some((id) => typeof id !== "string")) {
    throw new BoardError("Danh sách quyền không hợp lệ.");
  }
  const ids = [...new Set(permissionIds)];
  const known = new Set((await permissionModel.get(db).find({}, { projection: { id: 1 } }).toArray()).map((item) => item.id));
  if (ids.some((id) => !known.has(id))) throw new BoardError("Có quyền không tồn tại.");
  if (roleId === SUPER_USER_ROLE.id && (!ids.includes("user.manage") || !ids.includes("role.manage"))) {
    throw new BoardError("Super user phải giữ quyền quản lý người dùng và vai trò.");
  }
  const updated = await roleModel.get(db).findOneAndUpdate(
    { id: roleId },
    { $set: { permissionIds: ids } },
    { returnDocument: "after" },
  );
  if (!updated) throw new BoardError("Không tìm thấy vai trò.");
  return {
    role: {
      id: updated.id,
      name: updated.name,
      description: updated.description,
      permissionIds: updated.permissionIds,
    },
  };
}

export async function createMemberAccount(db: Db, token: string | null, input: unknown) {
  const { sessionUser } = await requireUser(db, token);
  requirePermission(sessionUser, "member.create");
  const { name, code, shift } = readMemberDraft(input);
  const base = fold(name).replace(SLUG_PATTERN, "").slice(0, 20) || "member";
  let id = base;
  for (let attempt = 0; attempt < 5; attempt += 1) {
    try {
      const member: Member = { id, name, code, shift };
      await memberModel.get(db).insertOne({ ...member });
      return member;
    } catch (error) {
      if (!isDuplicate(error)) throw error;
      const sameCode = await memberModel.get(db).findOne({ code });
      if (sameCode) throw new BoardError("Mã nhân viên đã tồn tại.");
      id = `${base}${Math.random().toString(36).slice(2, 6)}`;
    }
  }
  throw new BoardError("Không tạo được thành viên.");
}

function readMemberDraft(input: unknown) {
  if (!input || typeof input !== "object") throw new BoardError("Thiếu thông tin thành viên.");
  const draft = input as Record<string, unknown>;
  const name = readText(draft.name, "Họ tên");
  const code = readText(draft.code, "Mã nhân viên");
  const shift = draft.shift;
  if (shift !== "A" && shift !== "B") throw new BoardError("Ca làm việc không hợp lệ.");
  if (!CODE_PATTERN.test(code)) throw new BoardError("Mã nhân viên phải là 4 đến 12 chữ số.");
  return { name, code, shift: shift as Shift };
}

export async function updateMemberAccount(db: Db, token: string | null, memberId: string, input: unknown) {
  const { sessionUser } = await requireUser(db, token);
  requirePermission(sessionUser, "member.update");
  const existing = await memberModel.get(db).findOne({ id: memberId });
  if (!existing) throw new BoardError("Không tìm thấy thành viên.");
  const { name, code, shift } = readMemberDraft(input);
  try {
    const updated = await memberModel.get(db).findOneAndUpdate(
      { id: memberId },
      { $set: { name, code, shift } },
      { returnDocument: "after" },
    );
    if (!updated) throw new BoardError("Không tìm thấy thành viên.");
    return { id: updated.id, name: updated.name, code: updated.code, shift: updated.shift };
  } catch (error) {
    if (error instanceof BoardError) throw error;
    if (isDuplicate(error)) throw new BoardError("Mã nhân viên đã tồn tại.");
    throw error;
  }
}

export async function deleteMemberAccount(db: Db, token: string | null, memberId: string) {
  const { sessionUser } = await requireUser(db, token);
  requirePermission(sessionUser, "member.delete");
  const existing = await memberModel.get(db).findOne({ id: memberId });
  if (!existing) throw new BoardError("Không tìm thấy thành viên.");
  const assigned = await taskModel.get(db).countDocuments({ assignees: memberId });
  if (assigned > 0) throw new BoardError("Thành viên đang được giao việc, không xóa được.");
  await memberModel.get(db).deleteOne({ id: memberId });
  return { ok: true as const };
}

export type SettingsDirectory = {
  users: PublicUser[];
  roles: Role[];
  permissions: Permission[];
  members: Member[];
};
