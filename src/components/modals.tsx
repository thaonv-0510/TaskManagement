"use client";

import { useEffect, useState, type FormEvent } from "react";
import type { LogEntry, Member, Priority, Task, TaskDraft } from "@/lib/types";
import { PRIORITIES, UNITS } from "@/lib/types";
import { formatWhen, people, percent } from "@/lib/utils";
import { Field, fieldClass, ModalFrame, People, PriorityBadge, Stars, StatusBadge } from "./bits";
import { IconStar } from "./icons";

export type ModalState =
  | { type: "none" }
  | { type: "create" }
  | { type: "detail"; id: string }
  | { type: "update"; id: string }
  | { type: "done"; id: string }
  | { type: "approve"; id: string }
  | { type: "reject"; id: string }
  | { type: "delete"; id: string }
  | { type: "pin" }
  | { type: "logout" };

const PIN_PATTERN = /^\d{4,6}$/;

type Done = void | Promise<void>;

type ModalsProps = {
  modal: Exclude<ModalState, { type: "none" }>;
  tasks: Task[];
  members: Member[];
  logs: LogEntry[];
  onClose: () => void;
  onCreate: (draft: TaskDraft) => Done;
  onUpdate: (id: string, doneQty: number, note: string) => Done;
  onDone: (id: string) => Done;
  onApprove: (id: string, rating: number, note: string) => Done;
  onReject: (id: string, note: string) => Done;
  onDelete: (id: string) => Done;
  onChangePin: (current: string, next: string) => Promise<string | null>;
  onLogout: () => void;
  onOpen: (modal: ModalState) => void;
};

export function Modals(props: ModalsProps) {
  const { modal, onClose } = props;
  const task = "id" in modal ? props.tasks.find((item) => item.id === modal.id) : undefined;

  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  if ("id" in modal && !task) return null;

  if (modal.type === "create") return <CreateDialog members={props.members} onClose={onClose} onCreate={props.onCreate} />;
  if (modal.type === "detail" && task) {
    return (
      <DetailDialog
        task={task}
        members={props.members}
        logs={props.logs.filter((entry) => entry.taskId === task.id)}
        onClose={onClose}
        onOpen={props.onOpen}
      />
    );
  }
  if (modal.type === "update" && task) {
    return <UpdateDialog task={task} onClose={onClose} onSave={props.onUpdate} />;
  }
  if (modal.type === "done" && task) {
    return <DoneDialog task={task} members={props.members} onClose={onClose} onConfirm={() => props.onDone(task.id)} />;
  }
  if (modal.type === "approve" && task) {
    return <ApproveDialog task={task} onClose={onClose} onConfirm={props.onApprove} />;
  }
  if (modal.type === "reject" && task) {
    return <RejectDialog task={task} onClose={onClose} onConfirm={props.onReject} />;
  }
  if (modal.type === "delete" && task) {
    return <DeleteDialog task={task} onClose={onClose} onConfirm={() => props.onDelete(task.id)} />;
  }
  if (modal.type === "pin") return <PinDialog onClose={onClose} onSave={props.onChangePin} />;
  if (modal.type === "logout") return <LogoutDialog onClose={onClose} onConfirm={props.onLogout} />;
  return null;
}

function CreateDialog({
  members,
  onClose,
  onCreate,
}: {
  members: Member[];
  onClose: () => void;
  onCreate: (draft: TaskDraft) => Done;
}) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [assignees, setAssignees] = useState<string[]>([]);
  const [priority, setPriority] = useState<Priority>("Cao");
  const [totalQty, setTotalQty] = useState("30");
  const [unit, setUnit] = useState<string>("ea");
  const [dueDate, setDueDate] = useState("2026-12-14");
  const [error, setError] = useState("");

  function toggle(id: string) {
    setAssignees((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]));
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    const qty = Number(totalQty);
    if (!title.trim()) {
      setError("Nhập tiêu đề công việc.");
      return;
    }
    if (assignees.length === 0) {
      setError("Chọn ít nhất một người thực hiện.");
      return;
    }
    if (!Number.isFinite(qty) || qty <= 0) {
      setError("Sản lượng phải lớn hơn 0.");
      return;
    }
    if (!dueDate) {
      setError("Chọn hạn hoàn thành.");
      return;
    }
    onCreate({
      title: title.trim(),
      description: description.trim() || `Công đoạn ${title.trim()}. Ghi nhận sản lượng theo ca và gửi duyệt khi hoàn thành.`,
      assignees,
      priority,
      totalQty: Math.round(qty),
      dueDate,
      unit,
    });
  }

  return (
    <ModalFrame title="Giao việc mới" subtitle="Việc mới bắt đầu ở trạng thái đang làm." onClose={onClose} wide>
      <form onSubmit={submit} className="space-y-4 px-5 py-4">
        <Field label="Tiêu đề">
          <input value={title} onChange={(event) => setTitle(event.target.value)} className={fieldClass} placeholder="Ví dụ: Đo TOP 15C OGI" />
        </Field>
        <Field label="Mô tả">
          <textarea
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            rows={2}
            className={`${fieldClass} h-auto py-2`}
            placeholder="Ghi chú thêm cho người nhận việc"
          />
        </Field>
        <div>
          <span className="mb-1.5 block text-[12.5px] font-medium text-slate-600">Người thực hiện</span>
          <div className="grid gap-2 sm:grid-cols-2">
            {members.map((member) => {
              const checked = assignees.includes(member.id);
              return (
                <label
                  key={member.id}
                  className={`flex cursor-pointer items-center gap-2 rounded-lg border px-2.5 py-2 text-sm ${checked ? "border-blue-300 bg-blue-50" : "border-line"}`}
                >
                  <input type="checkbox" checked={checked} onChange={() => toggle(member.id)} className="accent-blue-600" />
                  <span className="min-w-0 flex-1 truncate text-slate-700">{member.name}</span>
                  <span className="text-[11px] text-slate-400">Ca {member.shift}</span>
                </label>
              );
            })}
          </div>
        </div>
        <div>
          <span className="mb-1.5 block text-[12.5px] font-medium text-slate-600">Độ ưu tiên</span>
          <div className="grid grid-cols-3 gap-2">
            {PRIORITIES.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setPriority(item)}
                className={`h-10 rounded-lg border text-sm font-medium ${priority === item ? "border-blue-400 bg-blue-50 text-blue-700" : "border-line text-slate-600"}`}
              >
                {item}
              </button>
            ))}
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Sản lượng">
            <input type="number" min={1} value={totalQty} onChange={(event) => setTotalQty(event.target.value)} className={fieldClass} />
          </Field>
          <Field label="Đơn vị">
            <select value={unit} onChange={(event) => setUnit(event.target.value)} className={fieldClass}>
              {UNITS.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Hạn hoàn thành">
            <input type="date" value={dueDate} onChange={(event) => setDueDate(event.target.value)} className={fieldClass} />
          </Field>
        </div>
        {error ? <p className="text-[13px] text-rose-600">{error}</p> : null}
        <div className="flex justify-end gap-2 pt-1">
          <GhostButton onClick={onClose}>Hủy</GhostButton>
          <PrimaryButton type="submit">Giao việc</PrimaryButton>
        </div>
      </form>
    </ModalFrame>
  );
}

function DetailDialog({
  task,
  members,
  logs,
  onClose,
  onOpen,
}: {
  task: Task;
  members: Member[];
  logs: LogEntry[];
  onClose: () => void;
  onOpen: (modal: ModalState) => void;
}) {
  const ordered = logs.toSorted((a, b) => (a.at < b.at ? 1 : -1));
  return (
    <ModalFrame title={task.title} subtitle={task.id} onClose={onClose} wide>
      <div className="space-y-4 px-5 py-4">
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status={task.status} />
          <PriorityBadge priority={task.priority} />
          {task.rating != null ? <Stars value={task.rating} className="h-4 w-4" /> : null}
        </div>
        <p className="text-sm leading-6 text-slate-600">{task.description}</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <div className="text-[12px] text-slate-400">Người thực hiện</div>
            <div className="mt-1">
              <People ids={task.assignees} members={members} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3 text-sm">
            <Info label="Hạn hoàn thành" value={task.dueDate} />
            <Info label="Tạo lúc" value={formatWhen(task.createdAt)} />
            <Info label="Sản lượng" value={`${task.doneQty} / ${task.totalQty} ${task.unit}`} />
            <Info label="Tiến độ" value={`${percent(task.doneQty, task.totalQty)}%`} />
          </div>
        </div>
        <div>
          <div className="h-2 overflow-hidden rounded-full bg-slate-100">
            <div className="h-full rounded-full bg-[#22c55e]" style={{ width: `${percent(task.doneQty, task.totalQty)}%` }} />
          </div>
        </div>
        <div>
          <h3 className="text-[13px] font-semibold text-slate-800">Hoạt động</h3>
          {ordered.length === 0 ? (
            <p className="mt-2 text-[13px] text-slate-400">Chưa có hoạt động cho việc này.</p>
          ) : (
            <ul className="mt-2 space-y-2">
              {ordered.map((entry) => (
                <li key={entry.id} className="rounded-lg bg-slate-50 px-3 py-2">
                  <div className="text-[12px] text-slate-400">{formatWhen(entry.at)} · {entry.actor}</div>
                  <div className="text-[13px] text-slate-700">{entry.message}</div>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="flex flex-wrap justify-end gap-2">
          <GhostButton onClick={onClose}>Đóng</GhostButton>
          {task.status === "Đang làm" || task.status === "Tạm dừng" ? (
            <GhostButton onClick={() => onOpen({ type: "update", id: task.id })}>Cập nhật</GhostButton>
          ) : null}
          {task.status === "Đang làm" ? (
            <PrimaryButton onClick={() => onOpen({ type: "done", id: task.id })}>Xong</PrimaryButton>
          ) : null}
          {task.status === "Chờ duyệt" ? (
            <>
              <GhostButton onClick={() => onOpen({ type: "reject", id: task.id })}>Trả lại</GhostButton>
              <PrimaryButton onClick={() => onOpen({ type: "approve", id: task.id })}>Duyệt</PrimaryButton>
            </>
          ) : null}
        </div>
      </div>
    </ModalFrame>
  );
}

function UpdateDialog({
  task,
  onClose,
  onSave,
}: {
  task: Task;
  onClose: () => void;
  onSave: (id: string, doneQty: number, note: string) => void;
}) {
  const [qty, setQty] = useState(String(task.doneQty));
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const parsed = Number(qty);
  const safe = Number.isFinite(parsed) ? Math.max(0, Math.min(task.totalQty, parsed)) : 0;

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!Number.isFinite(parsed) || parsed < 0 || parsed > task.totalQty) {
      setError(`Nhập sản lượng từ 0 đến ${task.totalQty}.`);
      return;
    }
    onSave(task.id, Math.round(parsed), note.trim());
  }

  return (
    <ModalFrame title="Cập nhật tiến độ" subtitle={`${task.id} · ${task.title}`} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4 px-5 py-4">
        <div className="rounded-xl bg-slate-50 px-4 py-3">
          <div className="text-[28px] font-bold tabular-nums text-slate-900">{percent(safe, task.totalQty)}%</div>
          <div className="mt-1 text-[13px] text-slate-500">
            {safe} / {task.totalQty} {task.unit}
          </div>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-white">
            <div className="h-full rounded-full bg-[#22c55e]" style={{ width: `${percent(safe, task.totalQty)}%` }} />
          </div>
        </div>
        <Field label="Số lượng đã làm">
          <input type="number" min={0} max={task.totalQty} value={qty} onChange={(event) => setQty(event.target.value)} className={fieldClass} />
        </Field>
        <input
          type="range"
          min={0}
          max={task.totalQty}
          value={safe}
          onChange={(event) => setQty(event.target.value)}
          aria-label="Kéo để chỉnh sản lượng"
          className="w-full accent-blue-600"
        />
        <Field label="Ghi chú">
          <input value={note} onChange={(event) => setNote(event.target.value)} className={fieldClass} placeholder="Không bắt buộc" />
        </Field>
        {safe === task.totalQty ? (
          <p className="text-[13px] text-emerald-700">Đủ sản lượng. Có thể bấm Xong để gửi duyệt.</p>
        ) : null}
        {error ? <p className="text-[13px] text-rose-600">{error}</p> : null}
        <div className="flex justify-end gap-2">
          <GhostButton onClick={onClose}>Hủy</GhostButton>
          <PrimaryButton type="submit">Lưu cập nhật</PrimaryButton>
        </div>
      </form>
    </ModalFrame>
  );
}

function DoneDialog({
  task,
  members,
  onClose,
  onConfirm,
}: {
  task: Task;
  members: Member[];
  onClose: () => void;
  onConfirm: () => void;
}) {
  return (
    <ModalFrame title="Đánh dấu xong" subtitle={`${task.id} · ${people(task.assignees, members)}`} onClose={onClose}>
      <div className="space-y-4 px-5 py-4">
        <p className="text-sm leading-6 text-slate-600">
          Sản lượng hiện tại là {task.doneQty}/{task.totalQty} {task.unit}. Việc sẽ được chốt đủ sản lượng và chuyển sang chờ duyệt.
        </p>
        <div className="flex justify-end gap-2">
          <GhostButton onClick={onClose}>Hủy</GhostButton>
          <PrimaryButton onClick={onConfirm}>Gửi duyệt</PrimaryButton>
        </div>
      </div>
    </ModalFrame>
  );
}

function ApproveDialog({
  task,
  onClose,
  onConfirm,
}: {
  task: Task;
  onClose: () => void;
  onConfirm: (id: string, rating: number, note: string) => void;
}) {
  const [rating, setRating] = useState(5);
  const [hover, setHover] = useState(0);
  const [note, setNote] = useState("");
  const shown = hover || rating;

  return (
    <ModalFrame title="Duyệt công việc" subtitle={`${task.id} · ${task.doneQty}/${task.totalQty} ${task.unit}`} onClose={onClose}>
      <form
        className="space-y-4 px-5 py-4"
        onSubmit={(event) => {
          event.preventDefault();
          onConfirm(task.id, rating, note.trim());
        }}
      >
        <div>
          <span className="mb-2 block text-[12.5px] font-medium text-slate-600">Chấm điểm chất lượng</span>
          <div className="flex gap-1" onMouseLeave={() => setHover(0)}>
            {[1, 2, 3, 4, 5].map((value) => (
              <button
                key={value}
                type="button"
                aria-label={`${value} sao`}
                onMouseEnter={() => setHover(value)}
                onClick={() => setRating(value)}
                className={value <= shown ? "text-amber-400" : "text-slate-200"}
              >
                <IconStar className="h-8 w-8" />
              </button>
            ))}
          </div>
        </div>
        <Field label="Nhận xét">
          <input value={note} onChange={(event) => setNote(event.target.value)} className={fieldClass} placeholder="Không bắt buộc" />
        </Field>
        <div className="flex justify-end gap-2">
          <GhostButton onClick={onClose}>Hủy</GhostButton>
          <PrimaryButton type="submit">Duyệt</PrimaryButton>
        </div>
      </form>
    </ModalFrame>
  );
}

function RejectDialog({
  task,
  onClose,
  onConfirm,
}: {
  task: Task;
  onClose: () => void;
  onConfirm: (id: string, note: string) => void;
}) {
  const [note, setNote] = useState("");
  const [error, setError] = useState("");

  return (
    <ModalFrame title="Trả lại việc" subtitle={`${task.id} · ${task.title}`} onClose={onClose}>
      <form
        className="space-y-4 px-5 py-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (!note.trim()) {
            setError("Nhập lý do trả lại.");
            return;
          }
          onConfirm(task.id, note.trim());
        }}
      >
        <Field label="Lý do">
          <textarea
            value={note}
            onChange={(event) => setNote(event.target.value)}
            rows={3}
            className={`${fieldClass} h-auto py-2`}
            placeholder="Cần làm lại phần nào"
          />
        </Field>
        {error ? <p className="text-[13px] text-rose-600">{error}</p> : null}
        <div className="flex justify-end gap-2">
          <GhostButton onClick={onClose}>Hủy</GhostButton>
          <button type="submit" className="h-10 rounded-lg bg-rose-600 px-4 text-sm font-medium text-white hover:bg-rose-700">
            Trả lại
          </button>
        </div>
      </form>
    </ModalFrame>
  );
}

function DeleteDialog({ task, onClose, onConfirm }: { task: Task; onClose: () => void; onConfirm: () => void }) {
  return (
    <ModalFrame title="Xóa công việc" subtitle={task.id} onClose={onClose}>
      <div className="space-y-4 px-5 py-4">
        <p className="text-sm leading-6 text-slate-600">
          Xóa <span className="font-medium text-slate-800">{task.title}</span>? Việc sẽ bị xóa khỏi MongoDB.
        </p>
        <div className="flex justify-end gap-2">
          <GhostButton onClick={onClose}>Hủy</GhostButton>
          <button type="button" onClick={onConfirm} className="h-10 rounded-lg bg-rose-600 px-4 text-sm font-medium text-white hover:bg-rose-700">
            Xóa
          </button>
        </div>
      </div>
    </ModalFrame>
  );
}

function PinDialog({
  onClose,
  onSave,
}: {
  onClose: () => void;
  onSave: (current: string, next: string) => Promise<string | null>;
}) {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [again, setAgain] = useState("");
  const [error, setError] = useState("");

  return (
    <ModalFrame title="Đổi PIN" subtitle="PIN gồm 4 đến 6 chữ số và được lưu trong MongoDB." onClose={onClose}>
      <form
        className="space-y-4 px-5 py-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (!PIN_PATTERN.test(next)) {
            setError("PIN mới phải là 4 đến 6 chữ số.");
            return;
          }
          if (next !== again) {
            setError("PIN nhập lại chưa khớp.");
            return;
          }
          void onSave(current, next).then((message) => {
            if (message) setError(message);
          });
        }}
      >
        <Field label="PIN hiện tại">
          <input type="password" inputMode="numeric" value={current} onChange={(event) => setCurrent(event.target.value)} className={fieldClass} autoComplete="off" />
        </Field>
        <Field label="PIN mới">
          <input type="password" inputMode="numeric" value={next} onChange={(event) => setNext(event.target.value)} className={fieldClass} autoComplete="new-password" />
        </Field>
        <Field label="Nhập lại PIN mới">
          <input type="password" inputMode="numeric" value={again} onChange={(event) => setAgain(event.target.value)} className={fieldClass} autoComplete="new-password" />
        </Field>
        {error ? <p className="text-[13px] text-rose-600">{error}</p> : null}
        <div className="flex justify-end gap-2">
          <GhostButton onClick={onClose}>Hủy</GhostButton>
          <PrimaryButton type="submit">Lưu PIN</PrimaryButton>
        </div>
      </form>
    </ModalFrame>
  );
}

function LogoutDialog({ onClose, onConfirm }: { onClose: () => void; onConfirm: () => void }) {
  return (
    <ModalFrame title="Đăng xuất" onClose={onClose}>
      <div className="space-y-4 px-5 py-4">
        <p className="text-sm leading-6 text-slate-600">Thoát phiên quản lý của Nguyễn Thái Kinh trên máy này?</p>
        <div className="flex justify-end gap-2">
          <GhostButton onClick={onClose}>Ở lại</GhostButton>
          <button type="button" onClick={onConfirm} className="h-10 rounded-lg bg-rose-600 px-4 text-sm font-medium text-white hover:bg-rose-700">
            Đăng xuất
          </button>
        </div>
      </div>
    </ModalFrame>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-[12px] text-slate-400">{label}</div>
      <div className="mt-0.5 font-medium text-slate-800">{value}</div>
    </div>
  );
}

function GhostButton({ children, onClick }: { children: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="h-10 rounded-lg border border-line bg-white px-4 text-sm font-medium text-slate-600 hover:bg-slate-50">
      {children}
    </button>
  );
}

function PrimaryButton({
  children,
  onClick,
  type = "button",
}: {
  children: string;
  onClick?: () => void;
  type?: "button" | "submit";
}) {
  return (
    <button type={type} onClick={onClick} className="h-10 rounded-lg bg-brand px-4 text-sm font-medium text-white hover:bg-blue-700">
      {children}
    </button>
  );
}

export function LoginScreen({
  onSubmit,
  onReset,
}: {
  onSubmit: (code: string, pin: string) => Promise<string | null>;
  onReset: () => Done;
}) {
  const [code, setCode] = useState("");
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");

  return (
    <div className="flex min-h-screen items-center justify-center bg-canvas px-4">
      <form
        className="w-full max-w-[420px] rounded-2xl border border-line bg-white p-7 shadow-[0_8px_30px_rgba(15,23,42,0.06)]"
        onSubmit={(event) => {
          event.preventDefault();
          void onSubmit(code.trim(), pin).then((message) => setError(message ?? ""));
        }}
      >
        <div className="flex items-center gap-3">
          <div className="grid h-10 w-10 place-items-center rounded-full bg-brand text-white">
            <span className="text-lg font-semibold">✓</span>
          </div>
          <div>
            <h1 className="text-[16px] font-semibold text-slate-900">Quản Lý Công Việc Nhóm</h1>
            <p className="text-[12px] text-slate-400">Đăng nhập để giao việc và duyệt tiến độ</p>
          </div>
        </div>
        <div className="mt-6 space-y-3">
          <Field label="Tài khoản">
            <input value={code} onChange={(event) => setCode(event.target.value)} className={fieldClass} autoComplete="username" />
          </Field>
          <Field label="PIN">
            <input type="password" value={pin} onChange={(event) => setPin(event.target.value)} className={fieldClass} inputMode="numeric" autoComplete="current-password" />
          </Field>
        </div>
        {error ? <p className="mt-3 text-[13px] text-rose-600">{error}</p> : null}
        <button type="submit" className="mt-5 h-11 w-full rounded-lg bg-brand text-sm font-medium text-white hover:bg-blue-700">
          Đăng nhập
        </button>
        <div className="mt-4 rounded-xl bg-[#f4f7ff] px-3 py-3 text-[12.5px] leading-5 text-slate-500">
          Tài khoản admin: <span className="font-medium text-slate-700">admin</span> hoặc <span className="font-medium text-slate-700">25921986</span> · PIN <span className="font-medium text-slate-700">1234</span>
        </div>
        <button type="button" onClick={onReset} className="mt-3 text-[12.5px] font-medium text-brand hover:underline">
          Khôi phục dữ liệu mẫu
        </button>
      </form>
    </div>
  );
}
