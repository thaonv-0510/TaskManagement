import { connection } from "next/server";
import { readBearer } from "@/server/access";
import { BoardError, getBoard, handleAction } from "@/server/board";

function failure(error: unknown) {
  const status = error instanceof BoardError ? error.status : 500;
  const message = error instanceof Error ? error.message : "Lỗi máy chủ";
  return Response.json({ error: message }, { status });
}

export async function GET(request: Request) {
  await connection();
  try {
    return Response.json(await getBoard(readBearer(request)));
  } catch (error) {
    return failure(error);
  }
}

export async function POST(request: Request) {
  await connection();
  try {
    const header = request.headers.get("authorization");
    const token = header?.startsWith("Bearer ") ? header.slice("Bearer ".length).trim() : null;
    const body = await request.json();
    return Response.json(await handleAction(body, token));
  } catch (error) {
    return failure(error);
  }
}
