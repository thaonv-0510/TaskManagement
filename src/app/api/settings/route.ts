import { connection } from "next/server";
import { getDb } from "@/lib/mongodb";
import {
  assignRolePermissions,
  createRoleAccount,
  createUserAccount,
  ensureAccess,
  listDirectory,
  readBearer,
  updateUserAccount,
} from "@/server/access";
import { BoardError } from "@/server/errors";

function failure(error: unknown) {
  const status = error instanceof BoardError ? error.status : 500;
  const message = error instanceof Error ? error.message : "Lỗi máy chủ";
  return Response.json({ error: message }, { status });
}

export async function GET(request: Request) {
  await connection();
  try {
    const db = await getDb();
    await ensureAccess(db);
    return Response.json(await listDirectory(db, readBearer(request)));
  } catch (error) {
    return failure(error);
  }
}

export async function POST(request: Request) {
  await connection();
  try {
    const token = readBearer(request);
    const [db, body] = await Promise.all([
      getDb(),
      request.json() as Promise<{
        action?: string;
        roleId?: string;
        permissionIds?: unknown;
        user?: unknown;
        role?: unknown;
        userId?: string;
      }>,
    ]);
    await ensureAccess(db);
    if (body.action === "createUser") return Response.json(await createUserAccount(db, token, body.user));
    if (body.action === "updateUser") {
      if (typeof body.userId !== "string") throw new BoardError("Thiếu người dùng.");
      return Response.json(await updateUserAccount(db, token, body.userId, body.user));
    }
    if (body.action === "createRole") return Response.json(await createRoleAccount(db, token, body.role));
    if (body.action === "assignPermissions") {
      if (typeof body.roleId !== "string") throw new BoardError("Thiếu vai trò.");
      return Response.json(await assignRolePermissions(db, token, body.roleId, body.permissionIds));
    }
    throw new BoardError("Thao tác không được hỗ trợ.");
  } catch (error) {
    return failure(error);
  }
}
