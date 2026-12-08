import type { ReactNode } from "react";
import { getMember } from "@/lib/data";
import type { Member, Priority, Shift, Status, Task } from "@/lib/types";
import { isDueToday, isOverdue, percent } from "@/lib/utils";
import { IconStar } from "./icons";

const STATUS_STYLE: Record<Status, string> = {
  "Đã duyệt": "bg-[#e8f8ee] text-[#16a34a]",
  "Đang làm": "bg-[#e7f0ff] text-[#2563eb]",
  "Chờ duyệt": "bg-[#fff4e5] text-[#d97706]",
  "Tạm dừng": "bg-slate-100 text-slate-500",
};

const PRIORITY_STYLE: Record<Priority, string> = {
  Cao: "bg-[#fdecef] text-[#e11d48]",
  "Trung bình": "bg-[#fff4e0] text-[#d97706]",
  Thấp: "bg-slate-100 text-slate-500",
};

export function ShiftBadge({ shift }: { shift: Shift }) {
  const tone =
    shift === "A" ? "bg-[#fff3cc] text-[#b45309]" : "bg-[#e7f0ff] text-[#2563eb]";
  return (
    <span className={`inline-flex shrink-0 rounded-full px-1.5 py-[3px] text-[10.5px] font-semibold leading-none ${tone}`}>
      Ca {shift}
    </span>
  );
}

export function StatusBadge({ status }: { status: Status }) {
  return (
    <span className={`inline-flex rounded-full px-2 py-0.5 text-[11.5px] font-medium leading-4 ${STATUS_STYLE[status]}`}>
      {status}
    </span>
  );
}

export function PriorityBadge({ priority }: { priority: Priority }) {
  return (
    <span className={`inline-flex rounded-full px-2 py-0.5 text-[11.5px] font-medium leading-4 ${PRIORITY_STYLE[priority]}`}>
      {priority}
    </span>
  );
}

export function Stars({ value, className = "h-3 w-3" }: { value: number; className?: string }) {
  return (
    <span className="inline-flex gap-0.5" aria-label={`${value} trên 5 sao`}>
      {Array.from({ length: 5 }, (_, index) => (
        <IconStar
          key={index}
          className={`${className} ${index < value ? "text-amber-400" : "text-slate-200"}`}
        />
      ))}
    </span>
  );
}

export function People({ ids, members }: { ids: string[]; members?: Member[] }) {
  const byId = new Map(members?.map((member) => [member.id, member]));
  return (
    <div className="flex flex-col gap-1">
      {ids.map((id) => {
        const member = byId.get(id) ?? getMember(id);
        return (
          <div key={id} className="flex items-center gap-2">
            <span className="text-[13px] leading-5 text-slate-700">{member?.name ?? id}</span>
            {member ? <ShiftBadge shift={member.shift} /> : null}
          </div>
        );
      })}
    </div>
  );
}

export function ProgressCell({ task }: { task: Task }) {
  const value = percent(task.doneQty, task.totalQty);
  return (
    <div className="min-w-[132px]">
      <div className="flex items-center gap-2">
        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100">
          <div className="h-full rounded-full bg-[#22c55e]" style={{ width: `${value}%` }} />
        </div>
        <span className="w-9 text-right text-[12px] font-medium tabular-nums text-slate-600">{value}%</span>
      </div>
      <div className="mt-1 text-[11.5px] tabular-nums text-slate-400">
        {task.doneQty} / {task.totalQty} {task.unit}
      </div>
    </div>
  );
}

export function DueDate({ task }: { task: Task }) {
  const highlighted = isOverdue(task) || isDueToday(task);
  if (!highlighted) {
    return <span className="text-[13px] tabular-nums text-slate-600">{task.dueDate}</span>;
  }
  const overdue = isOverdue(task);
  return (
    <span
      title={overdue ? "Quá hạn" : "Đến hạn hôm nay"}
      className={`inline-flex rounded-md px-1.5 py-0.5 text-[13px] font-medium tabular-nums ${
        overdue ? "bg-rose-100 text-rose-700" : "bg-[#fdecef] text-[#e11d48]"
      }`}
    >
      {task.dueDate}
    </span>
  );
}

export function ModalFrame({
  title,
  subtitle,
  onClose,
  children,
  wide = false,
}: {
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: ReactNode;
  wide?: boolean;
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/40 p-3 sm:items-center"
      onMouseDown={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="dialog-title"
        className={`modal-pop max-h-[92vh] w-full overflow-y-auto rounded-2xl bg-white shadow-2xl ${wide ? "max-w-2xl" : "max-w-lg"}`}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-4">
          <div>
            <h2 id="dialog-title" className="text-[15px] font-semibold text-slate-900">
              {title}
            </h2>
            {subtitle ? <p className="mt-0.5 text-[12.5px] text-slate-500">{subtitle}</p> : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="grid h-8 w-8 place-items-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Đóng"
          >
            <span className="text-lg leading-none">×</span>
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export const fieldClass =
  "h-10 w-full rounded-lg border border-line bg-white px-3 text-sm text-slate-800 outline-none transition focus:border-brand focus:ring-2 focus:ring-blue-100";

export function Field({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[12.5px] font-medium text-slate-600">{label}</span>
      {children}
    </label>
  );
}
