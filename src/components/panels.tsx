"use client";

import { useEffect, useState } from "react";
import type { LogEntry, Member, Shift, Task } from "@/lib/types";
import {
  avatarTone,
  evaluate,
  formatQty,
  formatWhen,
  initials,
  overview,
  percent,
  priorityCounts,
} from "@/lib/utils";
import { Field, fieldClass, ModalFrame, ShiftBadge } from "./bits";
import { IconSearch, IconStar } from "./icons";

export function StatsPanel({ tasks, members }: { tasks: Task[]; members: Member[] }) {
  const stats = overview(tasks);
  const rows = evaluate(tasks, members).slice().sort((a, b) => b.produced - a.produced);
  const priorities = priorityCounts(tasks);
  const maxProduced = Math.max(...rows.map((row) => row.produced), 1);
  const statusParts = [
    { label: "Đã duyệt", count: tasks.filter((task) => task.status === "Đã duyệt").length, bar: "bg-[#22c55e]" },
    { label: "Đang làm", count: tasks.filter((task) => task.status === "Đang làm").length, bar: "bg-brand" },
    { label: "Chờ duyệt", count: tasks.filter((task) => task.status === "Chờ duyệt").length, bar: "bg-amber-500" },
    { label: "Tạm dừng", count: tasks.filter((task) => task.status === "Tạm dừng").length, bar: "bg-slate-400" },
  ];

  return (
    <section className="space-y-3">
      <div>
        <h2 className="text-[15px] font-semibold text-slate-900">Thống kê & Đánh giá</h2>
        <p className="mt-0.5 text-[13px] text-slate-500">Sản lượng, tiến độ và điểm chất lượng của từng thành viên.</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi label="Tỷ lệ hoàn thành" value={`${Math.round(stats.completion * 100)}%`} hint={`${stats.doneCount} việc đã duyệt`} />
        <Kpi
          label="Sản lượng"
          value={`${Math.round(stats.outputRate * 100)}%`}
          hint={`${formatQty(stats.produced)} / ${formatQty(stats.planned)} ea`}
        />
        <Kpi label="Điểm trung bình" value={stats.avg == null ? "—" : stats.avg.toFixed(1)} hint="Thang 5 sao" />
        <Kpi
          label="Đúng hạn"
          value={`${Math.round(stats.onTimeRate * 100)}%`}
          hint={`${stats.onTime}/${stats.doneCount} việc đã duyệt`}
        />
      </div>
      <div className="grid gap-3 lg:grid-cols-5">
        <article className="rounded-xl border border-line bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)] lg:col-span-3">
          <h3 className="text-[13px] font-semibold text-slate-800">Sản lượng theo thành viên</h3>
          <div className="mt-4 space-y-3">
            {rows.map((row) => (
              <div key={row.member.id} className="flex items-center gap-3">
                <div className="w-36 shrink-0 truncate text-[13px] text-slate-600">{row.member.name}</div>
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-brand"
                    style={{ width: `${Math.max(4, Math.round((row.produced / maxProduced) * 100))}%` }}
                  />
                </div>
                <div className="w-14 text-right text-[12px] tabular-nums text-slate-500">{formatQty(row.produced)}</div>
              </div>
            ))}
          </div>
        </article>
        <article className="rounded-xl border border-line bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)] lg:col-span-2">
          <h3 className="text-[13px] font-semibold text-slate-800">Cơ cấu công việc</h3>
          <div className="mt-4 space-y-3">
            {statusParts.map((part) => (
              <BarRow key={part.label} label={part.label} count={part.count} total={tasks.length} bar={part.bar} />
            ))}
          </div>
          <h3 className="mt-5 text-[13px] font-semibold text-slate-800">Độ ưu tiên</h3>
          <div className="mt-3 space-y-3">
            {priorities.map((part) => (
              <BarRow
                key={part.priority}
                label={part.priority}
                count={part.count}
                total={tasks.length}
                bar={part.priority === "Cao" ? "bg-rose-500" : part.priority === "Trung bình" ? "bg-amber-500" : "bg-slate-400"}
              />
            ))}
          </div>
        </article>
      </div>
      <article className="overflow-hidden rounded-xl border border-line bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
        <div className="thin-scroll overflow-x-auto">
          <table className="w-full min-w-[860px] border-collapse text-sm">
            <thead>
              <tr className="border-b border-[#eef2f7] text-left text-[11px] font-semibold uppercase tracking-[0.04em] text-slate-400">
                {["Thành viên", "Ca", "Được giao", "Hoàn thành", "Đang làm", "Chờ duyệt", "Sản lượng", "Điểm TB", "Đúng hạn"].map((label) => (
                  <th key={label} scope="col" className="px-4 py-3 font-semibold">
                    {label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.member.id} className="border-t border-[#f1f4f8]">
                  <td className="px-4 py-3 font-medium text-slate-800">{row.member.name}</td>
                  <td className="px-4 py-3">
                    <ShiftBadge shift={row.member.shift} />
                  </td>
                  <td className="px-4 py-3 tabular-nums text-slate-600">{row.assigned}</td>
                  <td className="px-4 py-3 tabular-nums text-slate-600">{row.done}</td>
                  <td className="px-4 py-3 tabular-nums text-slate-600">{row.doing}</td>
                  <td className="px-4 py-3 tabular-nums text-slate-600">{row.review}</td>
                  <td className="px-4 py-3 tabular-nums text-slate-600">
                    {formatQty(row.produced)} / {formatQty(row.planned)}
                  </td>
                  <td className="px-4 py-3">
                    {row.avg == null ? (
                      <span className="text-slate-400">—</span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 tabular-nums text-slate-700">
                        {row.avg.toFixed(1)}
                        <IconStar className="h-3.5 w-3.5 text-amber-400" />
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 tabular-nums text-slate-600">
                    {row.done === 0 ? "—" : `${row.onTime}/${row.done}`}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </article>
    </section>
  );
}

function Kpi({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <article className="rounded-xl border border-line bg-white px-4 py-3 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
      <div className="text-[12.5px] text-slate-500">{label}</div>
      <div className="mt-1 text-[28px] font-bold leading-none tracking-tight text-slate-900">{value}</div>
      <div className="mt-2 text-[12px] text-slate-400">{hint}</div>
    </article>
  );
}

function BarRow({ label, count, total, bar }: { label: string; count: number; total: number; bar: string }) {
  const width = total === 0 ? 0 : Math.round((count / total) * 100);
  return (
    <div>
      <div className="mb-1 flex items-center justify-between text-[12.5px] text-slate-600">
        <span>{label}</span>
        <span className="tabular-nums">{count}</span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
        <div className={`h-full rounded-full ${bar}`} style={{ width: `${width}%` }} />
      </div>
    </div>
  );
}

type MemberDraft = { name: string; code: string; shift: Shift };
type MemberDialog = { mode: "closed" } | { mode: "form"; member: Member | null } | { mode: "delete"; member: Member };

export function MembersPanel({
  tasks,
  members,
  canCreate,
  canUpdate,
  canDelete,
  onCreate,
  onUpdate,
  onDelete,
}: {
  tasks: Task[];
  members: Member[];
  canCreate: boolean;
  canUpdate: boolean;
  canDelete: boolean;
  onCreate: (member: MemberDraft) => Promise<void>;
  onUpdate: (id: string, member: MemberDraft) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}) {
  const [query, setQuery] = useState("");
  const [dialog, setDialog] = useState<MemberDialog>({ mode: "closed" });
  const allRows = evaluate(tasks, members);
  const rows = allRows.filter((row) => {
    const text = `${row.member.name} ${row.member.code}`.toLowerCase();
    return text.includes(query.trim().toLowerCase());
  });

  useEffect(() => {
    if (dialog.mode === "closed") return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setDialog({ mode: "closed" });
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [dialog.mode]);

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-[15px] font-semibold text-slate-900">Thành viên</h2>
          <p className="mt-0.5 text-[13px] text-slate-500">{allRows.length} người trong nhóm sản xuất.</p>
        </div>
        <div className="flex w-full flex-wrap items-center justify-end gap-2 sm:w-auto">
          {canCreate ? (
            <button
              type="button"
              onClick={() => setDialog({ mode: "form", member: null })}
              className="h-10 rounded-lg bg-brand px-4 text-sm font-medium text-white hover:bg-blue-700"
            >
              Thêm thành viên
            </button>
          ) : null}
          <div className="relative w-full max-w-xs">
          <IconSearch className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Tìm thành viên..."
            className="h-10 w-full rounded-full border border-line bg-white pl-9 pr-3 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-blue-100"
          />
          </div>
        </div>
      </div>
      {rows.length === 0 ? (
        <div className="rounded-xl border border-line bg-white px-6 py-14 text-center text-sm text-slate-500">
          Không tìm thấy thành viên.
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {rows.map((row) => {
            const ratio = row.planned === 0 ? 0 : percent(row.produced, row.planned);
            return (
              <article key={row.member.id} className="rounded-xl border border-line bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
                <div className="flex items-center gap-3">
                  <div className={`grid h-11 w-11 place-items-center rounded-full text-sm font-semibold ${avatarTone(row.member.id)}`}>
                    {initials(row.member.name)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[14px] font-semibold text-slate-900">{row.member.name}</div>
                    <div className="mt-0.5 flex items-center gap-2 text-[12px] text-slate-400">
                      <span>{row.member.code}</span>
                      <ShiftBadge shift={row.member.shift} />
                    </div>
                  </div>
                  {canUpdate || canDelete ? (
                    <div className="flex shrink-0 gap-2 text-[12.5px] font-medium">
                      {canUpdate ? (
                        <button type="button" onClick={() => setDialog({ mode: "form", member: row.member })} className="text-brand hover:underline">
                          Sửa
                        </button>
                      ) : null}
                      {canDelete ? (
                        <button type="button" onClick={() => setDialog({ mode: "delete", member: row.member })} className="text-rose-600 hover:underline">
                          Xóa
                        </button>
                      ) : null}
                    </div>
                  ) : null}
                </div>
                <dl className="mt-4 grid grid-cols-3 gap-2 text-center">
                  <Stat label="Đang làm" value={row.doing} />
                  <Stat label="Xong" value={row.done} />
                  <Stat label="Chờ" value={row.review} />
                </dl>
                <div className="mt-4">
                  <div className="mb-1 flex justify-between text-[12px] text-slate-500">
                    <span>Sản lượng</span>
                    <span className="tabular-nums">{ratio}%</span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
                    <div className="h-full rounded-full bg-[#22c55e]" style={{ width: `${ratio}%` }} />
                  </div>
                  <div className="mt-1 text-[11.5px] tabular-nums text-slate-400">
                    {formatQty(row.produced)} / {formatQty(row.planned)} ea
                    {row.avg != null ? ` · ${row.avg.toFixed(1)} sao` : ""}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
      {dialog.mode === "form" ? (
        <MemberFormModal
          member={dialog.member}
          onClose={() => setDialog({ mode: "closed" })}
          onSubmit={async (input) => {
            if (dialog.member) await onUpdate(dialog.member.id, input);
            else await onCreate(input);
            setDialog({ mode: "closed" });
          }}
        />
      ) : null}
      {dialog.mode === "delete" ? (
        <MemberDeleteModal
          member={dialog.member}
          onClose={() => setDialog({ mode: "closed" })}
          onConfirm={async () => {
            await onDelete(dialog.member.id);
            setDialog({ mode: "closed" });
          }}
        />
      ) : null}
    </section>
  );
}

function MemberFormModal({
  member,
  onClose,
  onSubmit,
}: {
  member: Member | null;
  onClose: () => void;
  onSubmit: (member: MemberDraft) => Promise<void>;
}) {
  const [name, setName] = useState(member?.name ?? "");
  const [code, setCode] = useState(member?.code ?? "");
  const [shift, setShift] = useState<Shift>(member?.shift ?? "A");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  return (
    <ModalFrame title={member ? "Sửa thành viên" : "Thêm thành viên"} subtitle={member?.code} onClose={onClose}>
      <form
        className="space-y-4 px-5 py-4"
        onSubmit={(event) => {
          event.preventDefault();
          setPending(true);
          setError("");
          void onSubmit({ name, code, shift })
            .catch((reason: unknown) => {
              setError(reason instanceof Error ? reason.message : "Không lưu được thành viên.");
              setPending(false);
            });
        }}
      >
        <Field label="Họ tên">
          <input value={name} onChange={(event) => setName(event.target.value)} className={fieldClass} />
        </Field>
        <Field label="Mã nhân viên">
          <input value={code} onChange={(event) => setCode(event.target.value)} inputMode="numeric" className={fieldClass} />
        </Field>
        <Field label="Ca">
          <select value={shift} onChange={(event) => setShift(event.target.value as Shift)} className={fieldClass}>
            <option value="A">Ca A</option>
            <option value="B">Ca B</option>
          </select>
        </Field>
        {error ? <p className="text-[13px] text-rose-600">{error}</p> : null}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="h-10 rounded-lg border border-line bg-white px-4 text-sm font-medium text-slate-600 hover:bg-slate-50">
            Hủy
          </button>
          <button type="submit" disabled={pending} className="h-10 rounded-lg bg-brand px-4 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60">
            Lưu
          </button>
        </div>
      </form>
    </ModalFrame>
  );
}

function MemberDeleteModal({
  member,
  onClose,
  onConfirm,
}: {
  member: Member;
  onClose: () => void;
  onConfirm: () => Promise<void>;
}) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  return (
    <ModalFrame title="Xóa thành viên" subtitle={`${member.name} · ${member.code}`} onClose={onClose}>
      <div className="space-y-4 px-5 py-4">
        <p className="text-sm leading-6 text-slate-600">Thành viên này sẽ bị xóa khỏi nhóm sản xuất.</p>
        {error ? <p className="text-[13px] text-rose-600">{error}</p> : null}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="h-10 rounded-lg border border-line bg-white px-4 text-sm font-medium text-slate-600 hover:bg-slate-50">
            Hủy
          </button>
          <button
            type="button"
            disabled={pending}
            onClick={() => {
              setPending(true);
              setError("");
              void onConfirm().catch((reason: unknown) => {
                setError(reason instanceof Error ? reason.message : "Không xóa được thành viên.");
                setPending(false);
              });
            }}
            className="h-10 rounded-lg bg-rose-600 px-4 text-sm font-medium text-white hover:bg-rose-700 disabled:opacity-60"
          >
            Xóa
          </button>
        </div>
      </div>
    </ModalFrame>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-lg bg-slate-50 px-2 py-2">
      <div className="text-[16px] font-semibold tabular-nums text-slate-800">{value}</div>
      <div className="text-[11px] text-slate-400">{label}</div>
    </div>
  );
}

export function LogPanel({ logs, onReset }: { logs: LogEntry[]; onReset: () => void | Promise<void> }) {
  const ordered = [...logs].sort((a, b) => (a.at < b.at ? 1 : -1));
  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-[15px] font-semibold text-slate-900">Nhật ký</h2>
          <p className="mt-0.5 text-[13px] text-slate-500">Giao việc, cập nhật sản lượng, duyệt và trả lại.</p>
        </div>
        <button
          type="button"
          onClick={onReset}
          className="h-9 rounded-lg border border-line bg-white px-3 text-[13px] font-medium text-slate-600 hover:bg-slate-50"
        >
          Khôi phục dữ liệu mẫu
        </button>
      </div>
      <div className="rounded-xl border border-line bg-white px-5 py-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
        {ordered.length === 0 ? (
          <p className="py-10 text-center text-sm text-slate-500">Chưa có hoạt động nào.</p>
        ) : (
          <ol className="space-y-4">
            {ordered.map((entry) => (
              <li key={entry.id} className="grid grid-cols-1 gap-1 border-b border-[#f3f5f8] pb-4 last:border-0 last:pb-0 sm:grid-cols-[160px_1fr] sm:gap-4">
                <time className="text-[12.5px] tabular-nums text-slate-400" dateTime={entry.at}>
                  {formatWhen(entry.at)}
                </time>
                <div>
                  <p className="text-[13.5px] text-slate-800">{entry.message}</p>
                  <p className="mt-0.5 text-[12px] text-slate-400">{entry.actor}</p>
                </div>
              </li>
            ))}
          </ol>
        )}
      </div>
    </section>
  );
}
