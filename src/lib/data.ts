import type { LogEntry, Member, Priority, Status, Task } from "./types";

export const MANAGER = {
  name: "Nguyễn Thái Kinh",
  code: "25921986",
  role: "Super user",
};

export const MEMBERS: Member[] = [
  { id: "hung", name: "Đặng Tiến Hùng", code: "25018", shift: "A" },
  { id: "quan", name: "Đỗ Minh Quân", code: "25024", shift: "A" },
  { id: "nhat", name: "Phan Văn Nhật", code: "25031", shift: "B" },
  { id: "thuong", name: "Trịnh Bá Thương", code: "25046", shift: "A" },
  { id: "bang", name: "Lê Hữu Bằng", code: "25052", shift: "B" },
  { id: "anh", name: "Ngô Đức Anh", code: "25067", shift: "A" },
  { id: "huy", name: "Phạm Gia Huy", code: "25073", shift: "B" },
  { id: "nam", name: "Võ Thành Nam", code: "25089", shift: "A" },
  { id: "linh", name: "Mai Phương Linh", code: "25094", shift: "B" },
  { id: "khoa", name: "Trần Minh Khoa", code: "25102", shift: "A" },
];

function shiftDate(isoDate: string, days: number) {
  const date = new Date(`${isoDate}T00:00:00`);
  date.setDate(date.getDate() + days);
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function t(
  id: string,
  title: string,
  assignees: string[],
  priority: Priority,
  status: Status,
  doneQty: number,
  totalQty: number,
  dueDate: string,
  rating: number | null = null,
  finishedAt: string | null = null,
): Task {
  const created = shiftDate(dueDate, status === "Đã duyệt" ? -2 : -4);
  return {
    id,
    title,
    description: `Công đoạn ${title}. Ghi nhận sản lượng theo ca và gửi duyệt khi hoàn thành.`,
    assignees,
    priority,
    status,
    doneQty,
    totalQty,
    unit: "ea",
    dueDate,
    rating,
    finishedAt,
    createdAt: `${created}T07:30:00`,
  };
}

export const SEED_TASKS: Task[] = [
  t("T081", "Đo TOP 15C OGI", ["hung"], "Cao", "Đã duyệt", 35, 35, "2026-11-30", 5, "2026-11-30T15:10:00"),
  t("T082", "Đo BTM 15C OGI", ["hung"], "Cao", "Đã duyệt", 35, 35, "2026-11-30", 5, "2026-11-30T15:40:00"),
  t("T083", "Đo TOP 15C OGI", ["quan", "nhat"], "Cao", "Đã duyệt", 35, 35, "2026-11-30", 5, "2026-11-30T16:05:00"),
  t("T084", "Đo BTM 15C OGI", ["quan", "nhat"], "Cao", "Đã duyệt", 35, 35, "2026-11-30", 5, "2026-11-30T16:30:00"),
  t("T085", "Đo WCM Assy", ["thuong"], "Cao", "Đã duyệt", 17, 17, "2026-11-30", 5, "2026-11-30T17:00:00"),
  t("T086", "Đo G.BOX CE1", ["thuong", "bang"], "Cao", "Đang làm", 104, 254, "2026-12-07"),
  t("T087", "Đo G.BOX CE2", ["hung"], "Cao", "Đang làm", 60, 120, "2026-12-12"),
  t("T088", "Đo side member LH", ["quan", "nhat"], "Cao", "Đang làm", 40, 90, "2026-12-14"),
  t("T089", "Đo side member RH", ["thuong"], "Trung bình", "Đang làm", 22, 64, "2026-12-15"),
  t("T090", "Lắp gioăng cửa", ["bang"], "Cao", "Đang làm", 15, 40, "2026-12-11"),
  t("T091", "Đo tấm sàn trước", ["anh"], "Thấp", "Đang làm", 70, 100, "2026-12-18"),
  t("T092", "Vệ sinh khuôn OGI", ["huy", "nam"], "Trung bình", "Đang làm", 8, 20, "2026-12-09"),
  t("T093", "Đo ống xả", ["linh"], "Cao", "Đang làm", 11, 36, "2026-12-16"),
  t("T094", "Kiểm tra sơn CE1", ["khoa"], "Cao", "Đang làm", 54, 80, "2026-12-13"),
  t("T095", "Đo bracket RH", ["hung", "nhat"], "Trung bình", "Đang làm", 19, 42, "2026-12-19"),
  t("T096", "Lắp tấm che gầm", ["quan"], "Cao", "Đang làm", 6, 24, "2026-12-10"),
  t("T097", "Đo HOUSING CE2", ["thuong", "bang"], "Cao", "Đang làm", 33, 77, "2026-12-17"),
  t("T098", "Kiểm tra mối hàn", ["anh"], "Thấp", "Đang làm", 14, 50, "2026-12-20"),
  t("T099", "Đo cụm đèn", ["huy"], "Cao", "Đang làm", 9, 18, "2026-12-08"),
  t("T100", "Siết lực giá đỡ", ["nam", "khoa"], "Trung bình", "Đang làm", 27, 60, "2026-12-12"),
  t("T101", "Đo nẹp cửa", ["linh"], "Cao", "Đang làm", 5, 32, "2026-12-21"),
  t("T102", "Đo TOP 15C OGI", ["khoa", "linh"], "Cao", "Chờ duyệt", 30, 30, "2026-12-08"),
  t("T103", "Đo BTM 15C OGI", ["anh"], "Cao", "Chờ duyệt", 30, 30, "2026-12-09"),
  t("T104", "Đo WCM Assy", ["huy"], "Trung bình", "Chờ duyệt", 12, 12, "2026-12-07"),
  t("T105", "Kiểm tra ngoại quan", ["nam"], "Cao", "Chờ duyệt", 20, 20, "2026-12-10"),
  t("T106", "Lắp bushing 15C", ["quan", "bang"], "Thấp", "Chờ duyệt", 50, 50, "2026-12-11"),
  t("T107", "Đo HOUSING FR", ["anh"], "Cao", "Đã duyệt", 40, 40, "2026-11-28", 5, "2026-11-28T16:00:00"),
  t("T108", "Đo HOUSING RR", ["huy"], "Trung bình", "Đã duyệt", 40, 40, "2026-11-28", 4, "2026-11-28T16:20:00"),
  t("T109", "Kiểm tra ngoại quan CE1", ["nam", "linh"], "Cao", "Đã duyệt", 22, 22, "2026-11-27", 5, "2026-11-27T15:00:00"),
  t("T110", "Lắp bushing 15C", ["khoa"], "Thấp", "Đã duyệt", 80, 80, "2026-11-26", 5, "2026-11-26T14:30:00"),
  t("T111", "Đo khe hở cửa RH", ["bang"], "Cao", "Đã duyệt", 16, 16, "2026-11-25", 4, "2026-11-26T11:00:00"),
  t("T112", "Đo bracket LH", ["hung", "quan"], "Trung bình", "Đã duyệt", 28, 28, "2026-11-24", 5, "2026-11-24T16:40:00"),
  t("T113", "Siết lực bulong CE1", ["thuong"], "Cao", "Đã duyệt", 48, 48, "2026-11-22", 4, "2026-11-23T09:20:00"),
  t("T114", "Đo độ phẳng sàn", ["nhat"], "Thấp", "Đã duyệt", 12, 12, "2026-11-21", 5, "2026-11-21T15:15:00"),
  t("T115", "Kiểm tra harness", ["linh"], "Trung bình", "Đã duyệt", 30, 30, "2026-11-20", 5, "2026-11-20T16:10:00"),
  t("T116", "Đo cross member", ["anh", "huy"], "Cao", "Đã duyệt", 18, 18, "2026-11-18", 5, "2026-11-18T15:45:00"),
];

export const SEED_LOGS: LogEntry[] = [
  {
    id: "l1",
    at: "2026-12-07T10:15:00",
    actor: "Trịnh Bá Thương",
    message: "Cập nhật T086: 104/254 ea (41%)",
    taskId: "T086",
  },
  {
    id: "l2",
    at: "2026-12-07T07:35:00",
    actor: MANAGER.name,
    message: "Giao việc T086 — Đo G.BOX CE1 cho Trịnh Bá Thương, Lê Hữu Bằng",
    taskId: "T086",
  },
  {
    id: "l3",
    at: "2026-12-07T07:20:00",
    actor: "Phạm Gia Huy",
    message: "Gửi duyệt T104 — Đo WCM Assy · 12/12 ea",
    taskId: "T104",
  },
  {
    id: "l4",
    at: "2026-12-06T16:40:00",
    actor: "Ngô Đức Anh",
    message: "Gửi duyệt T103 — Đo BTM 15C OGI · 30/30 ea",
    taskId: "T103",
  },
  {
    id: "l5",
    at: "2026-12-06T15:10:00",
    actor: "Trần Minh Khoa",
    message: "Gửi duyệt T102 — Đo TOP 15C OGI · 30/30 ea",
    taskId: "T102",
  },
  {
    id: "l6",
    at: "2026-12-05T17:05:00",
    actor: "Võ Thành Nam",
    message: "Gửi duyệt T105 — Kiểm tra ngoại quan · 20/20 ea",
    taskId: "T105",
  },
  {
    id: "l7",
    at: "2026-12-05T11:25:00",
    actor: "Đỗ Minh Quân",
    message: "Gửi duyệt T106 — Lắp bushing 15C · 50/50 ea",
    taskId: "T106",
  },
  {
    id: "l8",
    at: "2026-12-04T08:00:00",
    actor: MANAGER.name,
    message: "Giao việc T087 — Đo G.BOX CE2 cho Đặng Tiến Hùng",
    taskId: "T087",
  },
  {
    id: "l9",
    at: "2026-11-30T17:05:00",
    actor: MANAGER.name,
    message: "Duyệt T085 — Đo WCM Assy · 5 sao",
    taskId: "T085",
  },
  {
    id: "l10",
    at: "2026-11-30T16:32:00",
    actor: MANAGER.name,
    message: "Duyệt T084 — Đo BTM 15C OGI · 5 sao",
    taskId: "T084",
  },
  {
    id: "l11",
    at: "2026-11-30T16:08:00",
    actor: MANAGER.name,
    message: "Duyệt T083 — Đo TOP 15C OGI · 5 sao",
    taskId: "T083",
  },
  {
    id: "l12",
    at: "2026-11-30T15:42:00",
    actor: MANAGER.name,
    message: "Duyệt T082 — Đo BTM 15C OGI · 5 sao",
    taskId: "T082",
  },
  {
    id: "l13",
    at: "2026-11-30T15:12:00",
    actor: MANAGER.name,
    message: "Duyệt T081 — Đo TOP 15C OGI · 5 sao",
    taskId: "T081",
  },
  {
    id: "l14",
    at: "2026-11-26T11:05:00",
    actor: MANAGER.name,
    message: "Duyệt T111 — Đo khe hở cửa RH · 4 sao (trễ hạn 1 ngày)",
    taskId: "T111",
  },
  {
    id: "l15",
    at: "2026-11-23T09:25:00",
    actor: MANAGER.name,
    message: "Duyệt T113 — Siết lực bulong CE1 · 4 sao (trễ hạn 1 ngày)",
    taskId: "T113",
  },
];

export function getMember(id: string) {
  return MEMBERS.find((member) => member.id === id);
}

export function cloneTasks(tasks: Task[]) {
  return tasks.map((task) => ({ ...task, assignees: [...task.assignees] }));
}

export function cloneLogs(logs: LogEntry[]) {
  return logs.map((entry) => ({ ...entry }));
}
