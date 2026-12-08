"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import {
  approveTask as approveTaskRequest,
  changePin as changePinRequest,
  createTask as createTaskRequest,
  deleteTask as deleteTaskRequest,
  finishTask as finishTaskRequest,
  createMember as createMemberRequest,
  deleteMember as deleteMemberRequest,
  getBoard,
  login as loginRequest,
  logout as logoutRequest,
  pauseTask as pauseTaskRequest,
  rejectTask as rejectTaskRequest,
  reorderTasks,
  resetBoard,
  resumeTask as resumeTaskRequest,
  updateMember as updateMemberRequest,
  updateTask as updateTaskRequest,
} from "@/lib/api";
import { MANAGER } from "@/lib/data";
import { clearAuth, readAuth, saveAuth, type AuthSession } from "@/lib/session";
import type { LogEntry, Member, Priority, Status, Task, TaskDraft } from "@/lib/types";
import { PRIORITIES, STATUSES } from "@/lib/types";
import { filterTasks, fold, summarize } from "@/lib/utils";
import {
  IconBadgeCheck,
  IconChart,
  IconCheck,
  IconChevron,
  IconClock,
  IconKey,
  IconList,
  IconLogout,
  IconPlus,
  IconRefresh,
  IconSearch,
  IconSettings,
  IconUser,
  IconUsers,
} from "./icons";
import { LoginScreen, Modals, type ModalState } from "./modals";
import { TaskTable } from "./task-table";

function PanelFallback() {
  return <p className="py-10 text-center text-sm text-slate-500">Đang tải...</p>;
}

const StatsPanel = dynamic(() => import("./panels").then((mod) => mod.StatsPanel), { loading: PanelFallback });
const MembersPanel = dynamic(() => import("./panels").then((mod) => mod.MembersPanel), { loading: PanelFallback });
const LogPanel = dynamic(() => import("./panels").then((mod) => mod.LogPanel), { loading: PanelFallback });
const SettingsPanel = dynamic(() => import("./settings-panel").then((mod) => mod.SettingsPanel), {
  loading: PanelFallback,
});

type TabId = "list" | "review" | "stats" | "members" | "log" | "settings";

const TABS: { id: TabId; label: string; icon: typeof IconList }[] = [
  { id: "list", label: "Danh sách công việc", icon: IconList },
  { id: "review", label: "Chờ duyệt", icon: IconBadgeCheck },
  { id: "stats", label: "Thống kê & Đánh giá", icon: IconChart },
  { id: "members", label: "Thành viên", icon: IconUsers },
  { id: "log", label: "Nhật ký", icon: IconClock },
  { id: "settings", label: "Cài đặt", icon: IconSettings },
];

const SESSION_KEY = "qlcv.session";
const PAGE_SIZE = 10;

function errorText(error: unknown) {
  return error instanceof Error ? error.message : "Không lưu được dữ liệu vào MongoDB.";
}

export function Dashboard() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [loggedIn, setLoggedIn] = useState(true);
  const [auth, setAuth] = useState<AuthSession | null>(null);
  const [ready, setReady] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [tab, setTab] = useState<TabId>("list");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<"all" | Status>("all");
  const [member, setMember] = useState("all");
  const [priority, setPriority] = useState<"all" | Priority>("all");
  const [overdueOnly, setOverdueOnly] = useState(false);
  const [page, setPage] = useState(1);
  const [modal, setModal] = useState<ModalState>({ type: "none" });
  const [toast, setToast] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const saving = useRef(false);

  const loadBoard = useCallback(async () => {
    try {
      const board = await getBoard();
      setTasks(board.tasks);
      setLogs(board.logs);
      setMembers(board.members);
      const current = readAuth();
      if (current && board.viewer) {
        const next = { ...current, user: board.viewer };
        saveAuth(next);
        setAuth(next);
      } else {
        if (current) clearAuth();
        setAuth(null);
      }
      setLoggedIn(window.sessionStorage.getItem(SESSION_KEY) !== "0");
      setLoadError(null);
    } catch (error) {
      setLoadError(errorText(error));
    } finally {
      setReady(true);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadBoard();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loadBoard]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 2400);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const stats = summarize(tasks);
  const expireAuth = useCallback(() => {
    clearAuth();
    setAuth(null);
  }, []);
  const profile = auth?.user;
  const permissions = new Set(profile?.permissions);
  const canSettings = !profile || permissions.has("user.manage") || permissions.has("role.manage");
  const filtered = filterTasks(tasks, { query, status, member, priority, overdueOnly }, members);
  const canCreateMember = permissions.has("member.create");
  const canUpdateMember = permissions.has("member.update");
  const canDeleteMember = permissions.has("member.delete");
  const reviewTasks = tasks.filter((task) => task.status === "Chờ duyệt");

  function remember(task: Task, log: LogEntry) {
    setTasks((current) => {
      const index = current.findIndex((item) => item.id === task.id);
      if (index < 0) return [task, ...current];
      const next = current.slice();
      next[index] = task;
      return next;
    });
    setLogs((current) => [log, ...current.filter((entry) => entry.id !== log.id)]);
  }

  async function run(work: () => Promise<void>) {
    if (saving.current) return;
    saving.current = true;
    try {
      await work();
    } catch (error) {
      setToast(errorText(error));
    } finally {
      saving.current = false;
    }
  }

  function clearFilters() {
    setQuery("");
    setStatus("all");
    setMember("all");
    setPriority("all");
    setOverdueOnly(false);
    setPage(1);
  }

  function resetDemo() {
    return run(async () => {
      const board = await resetBoard();
      setTasks(board.tasks);
      setLogs(board.logs);
      setMembers(board.members);
      clearFilters();
      setTab("list");
      setModal({ type: "none" });
      setToast("Đã khôi phục dữ liệu mẫu. PIN mặc định là 1234.");
    });
  }

  function refresh() {
    setRefreshing(true);
    void run(async () => {
      const board = await getBoard();
      setTasks(board.tasks);
      setLogs(board.logs);
      setMembers(board.members);
      setToast("Đã làm mới danh sách từ MongoDB");
    }).finally(() => setRefreshing(false));
  }

  function createTask(draft: TaskDraft) {
    return run(async () => {
      const result = await createTaskRequest(draft);
      remember(result.task, result.log);
      clearFilters();
      setTab("list");
      setModal({ type: "none" });
      setToast(`Đã giao việc ${result.task.id}`);
    });
  }

  function updateTask(id: string, doneQty: number, note: string) {
    return run(async () => {
      const result = await updateTaskRequest(id, doneQty, note);
      remember(result.task, result.log);
      setModal({ type: "none" });
      setToast(`Đã cập nhật tiến độ ${id}`);
    });
  }

  function finishTask(id: string) {
    return run(async () => {
      const result = await finishTaskRequest(id);
      remember(result.task, result.log);
      setModal({ type: "none" });
      setToast(`Đã gửi ${id} chờ duyệt`);
    });
  }

  function approveTask(id: string, rating: number, note: string) {
    return run(async () => {
      const result = await approveTaskRequest(id, rating, note);
      remember(result.task, result.log);
      setModal({ type: "none" });
      setToast(`Đã duyệt ${id} · ${rating} sao`);
    });
  }

  function rejectTask(id: string, note: string) {
    return run(async () => {
      const result = await rejectTaskRequest(id, note);
      remember(result.task, result.log);
      setModal({ type: "none" });
      setToast(`Đã trả lại ${id}`);
    });
  }

  function pauseTask(id: string) {
    return run(async () => {
      const result = await pauseTaskRequest(id);
      remember(result.task, result.log);
      setToast(`Đã tạm dừng ${id}`);
    });
  }

  function resumeTask(id: string) {
    return run(async () => {
      const result = await resumeTaskRequest(id);
      remember(result.task, result.log);
      setToast(`Đã tiếp tục ${id}`);
    });
  }

  function deleteTask(id: string) {
    return run(async () => {
      const result = await deleteTaskRequest(id);
      setTasks((current) => current.filter((task) => task.id !== id));
      setLogs((current) => [result.log, ...current]);
      setModal({ type: "none" });
      setToast(`Đã xóa ${id}`);
    });
  }

  function reorder(fromId: string, toId: string) {
    if (!fromId || fromId === toId) return;
    return run(async () => {
      const result = await reorderTasks(fromId, toId);
      setTasks(result.tasks);
    });
  }

  function onStat(key: "all" | "doing" | "review" | "done" | "overdue") {
    setTab("list");
    setPage(1);
    if (key === "all") {
      setStatus("all");
      setOverdueOnly(false);
      return;
    }
    if (key === "overdue") {
      setStatus("all");
      setOverdueOnly((current) => !current);
      return;
    }
    const next = key === "doing" ? "Đang làm" : key === "review" ? "Chờ duyệt" : "Đã duyệt";
    setOverdueOnly(false);
    setStatus((current) => (current === next ? "all" : next));
  }

  const tableProps = {
    onDetail: (id: string) => setModal({ type: "detail", id }),
    onUpdate: (id: string) => setModal({ type: "update", id }),
    onDone: (id: string) => setModal({ type: "done", id }),
    onPause: pauseTask,
    onResume: resumeTask,
    onApprove: (id: string) => setModal({ type: "approve", id }),
    onReject: (id: string) => setModal({ type: "reject", id }),
    onDelete: (id: string) => setModal({ type: "delete", id }),
    onReorder: reorder,
  };

  if (!ready) {
    return <StatusScreen title="Đang tải dữ liệu" detail="Đang đọc công việc từ MongoDB." />;
  }

  if (loadError) {
    return (
      <StatusScreen
        title="Không kết nối được MongoDB"
        detail={loadError}
        actionLabel="Thử lại"
        onAction={() => {
          setReady(false);
          void loadBoard();
        }}
      />
    );
  }

  if (!loggedIn) {
    return (
      <>
        <LoginScreen
          onSubmit={async (code, pinInput) => {
            try {
              const session = await loginRequest(code, pinInput);
              saveAuth(session);
              setAuth(session);
              window.sessionStorage.setItem(SESSION_KEY, "1");
              setLoggedIn(true);
              setToast("Đăng nhập thành công");
              return null;
            } catch (error) {
              return errorText(error);
            }
          }}
          onReset={resetDemo}
        />
        <Toast message={toast} />
      </>
    );
  }

  return (
    <div className="min-h-screen bg-canvas text-slate-800">
      <header className="sticky top-0 z-30 border-b border-line bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 lg:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-brand text-white">
              <IconCheck className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h1 className="truncate text-[15px] font-semibold leading-tight text-slate-900">Quản Lý Công Việc Nhóm</h1>
              <p className="mt-0.5 truncate text-[11.5px] text-slate-400">
                Giao việc • Theo dõi tiến độ • Duyệt & Đánh giá hiệu quả
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex h-8 items-center gap-1.5 rounded-full border border-line bg-white px-3 text-[13px] text-slate-700">
              <IconUser className="h-4 w-4 text-slate-400" />
              <span className="font-medium">{profile?.name ?? MANAGER.name}</span>
              <span className="text-slate-400">({profile?.code ?? MANAGER.code})</span>
            </div>
            <span className="inline-flex h-8 items-center rounded-full bg-[#eef5ff] px-3 text-[12px] font-medium text-[#3b82f6]">
              {profile?.roleName ?? MANAGER.role}
            </span>
            <HeaderButton onClick={() => setModal({ type: "pin" })}>
              <IconKey className="h-3.5 w-3.5 text-amber-500" />
              Đổi PIN
            </HeaderButton>
            <HeaderButton onClick={() => setModal({ type: "logout" })} tone="danger">
              <IconLogout className="h-3.5 w-3.5" />
              Đăng xuất
            </HeaderButton>
            <HeaderButton onClick={refresh} disabled={refreshing}>
              <IconRefresh className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
              Làm mới
            </HeaderButton>
            <button
              type="button"
              onClick={() => setModal({ type: "create" })}
              className="inline-flex h-8 items-center gap-1 rounded-lg bg-brand px-3 text-[13px] font-medium text-white shadow-sm hover:bg-blue-700"
            >
              <IconPlus className="h-4 w-4" />
              Giao việc mới
            </button>
          </div>
        </div>
      </header>

      <div className="px-4 lg:px-6">
        <nav className="flex gap-1 overflow-x-auto border-b border-[#e6ebf3]" aria-label="Mục chính">
          {TABS.filter((item) => item.id !== "settings" || canSettings).map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={active ? "page" : undefined}
                onClick={() => setTab(item.id)}
                className={`-mb-px flex shrink-0 items-center gap-1.5 border-b-2 px-3 py-3 text-[13.5px] whitespace-nowrap ${
                  active ? "border-brand font-medium text-brand" : "border-transparent text-slate-500 hover:text-slate-800"
                }`}
              >
                <Icon className="h-4 w-4" />
                {item.label}
                {item.id === "review" ? (
                  <span className="ml-0.5 inline-flex h-5 min-w-5 items-center justify-center rounded-md bg-[#22c55e] px-1 text-[11px] font-semibold text-white">
                    {stats.review}
                  </span>
                ) : null}
              </button>
            );
          })}
        </nav>

        <main className="py-4">
          {tab === "list" ? (
            <div className="space-y-3">
              <section className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
                <StatCard label="Tổng công việc" value={stats.total} valueClass="text-slate-900" onClick={() => onStat("all")} />
                <StatCard
                  label="Đang thực hiện"
                  value={stats.doing}
                  valueClass="text-[#2563eb]"
                  active={status === "Đang làm" && !overdueOnly}
                  onClick={() => onStat("doing")}
                />
                <StatCard
                  label="Chờ duyệt"
                  value={stats.review}
                  valueClass="text-[#d97706]"
                  active={status === "Chờ duyệt" && !overdueOnly}
                  onClick={() => onStat("review")}
                />
                <StatCard
                  label="Đã hoàn thành"
                  value={stats.done}
                  valueClass="text-[#16a34a]"
                  bg="bg-[#f3fbf6]"
                  border="border-[#d9f3e3]"
                  active={status === "Đã duyệt" && !overdueOnly}
                  onClick={() => onStat("done")}
                />
                <StatCard
                  label="Quá hạn"
                  value={stats.overdue}
                  valueClass="text-[#ef4444]"
                  bg="bg-[#fff6f6]"
                  border="border-[#f8d6d6]"
                  active={overdueOnly}
                  onClick={() => onStat("overdue")}
                />
              </section>

              <section className="rounded-xl border border-line bg-white px-3 py-2.5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
                <div className="flex flex-col gap-2 xl:flex-row xl:items-center">
                  <div className="relative min-w-[220px] flex-1">
                    <IconSearch className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      value={query}
                      onChange={(event) => {
                        setQuery(event.target.value);
                        setPage(1);
                      }}
                      placeholder="Tìm theo tiêu đề, mã việc..."
                      className="h-10 w-full rounded-full border border-line bg-white pr-3 pl-9 text-sm text-slate-800 outline-none placeholder:text-slate-400 focus:border-brand focus:ring-2 focus:ring-blue-100"
                    />
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <FilterSelect
                      label="Trạng thái"
                      value={status}
                      onChange={(value) => {
                        setStatus(value as "all" | Status);
                        setPage(1);
                      }}
                    >
                      <option value="all">Tất cả trạng thái</option>
                      {STATUSES.map((item) => (
                        <option key={item} value={item}>
                          {item}
                        </option>
                      ))}
                    </FilterSelect>
                    <MemberFilter
                      members={members}
                      value={member}
                      onChange={(value) => {
                        setMember(value);
                        setPage(1);
                      }}
                    />
                    <FilterSelect
                      label="Độ ưu tiên"
                      value={priority}
                      onChange={(value) => {
                        setPriority(value as "all" | Priority);
                        setPage(1);
                      }}
                    >
                      <option value="all">Mọi độ ưu tiên</option>
                      {PRIORITIES.map((item) => (
                        <option key={item} value={item}>
                          {item}
                        </option>
                      ))}
                    </FilterSelect>
                    <label className="inline-flex h-10 items-center gap-2 px-1 text-[13px] text-slate-600">
                      <input
                        type="checkbox"
                        checked={overdueOnly}
                        onChange={(event) => {
                          setOverdueOnly(event.target.checked);
                          setPage(1);
                        }}
                        className="h-3.5 w-3.5 accent-blue-600"
                      />
                      Chỉ việc quá hạn
                    </label>
                  </div>
                </div>
              </section>

              <TaskTable
                tasks={filtered}
                members={members}
                allCount={tasks.length}
                variant="list"
                refreshing={refreshing}
                page={page}
                pageSize={PAGE_SIZE}
                onPageChange={setPage}
                onClearFilters={clearFilters}
                onCreate={() => setModal({ type: "create" })}
                {...tableProps}
              />
            </div>
          ) : null}

          {tab === "review" ? (
            <div className="space-y-3">
              <div>
                <h2 className="text-[15px] font-semibold text-slate-900">Việc chờ duyệt</h2>
                <p className="mt-0.5 text-[13px] text-slate-500">
                  {reviewTasks.length} việc đã làm xong và đang chờ chấm điểm.
                </p>
              </div>
              <TaskTable tasks={reviewTasks} members={members} allCount={reviewTasks.length} variant="review" {...tableProps} />
            </div>
          ) : null}

          {tab === "stats" ? <StatsPanel tasks={tasks} members={members} /> : null}
          {tab === "members" ? (
            <MembersPanel
              tasks={tasks}
              members={members}
              canCreate={canCreateMember}
              canUpdate={canUpdateMember}
              canDelete={canDeleteMember}
              onCreate={async (input) => {
                const result = await createMemberRequest(input);
                setMembers((current) =>
                  [...current, result.member].toSorted((left, right) => left.name.localeCompare(right.name, "vi")),
                );
                setToast(`Đã thêm ${result.member.name}`);
              }}
              onUpdate={async (id, input) => {
                const result = await updateMemberRequest(id, input);
                setMembers((current) =>
                  current
                    .map((item) => (item.id === id ? result.member : item))
                    .toSorted((left, right) => left.name.localeCompare(right.name, "vi")),
                );
                setToast(`Đã cập nhật ${result.member.name}`);
              }}
              onDelete={async (id) => {
                await deleteMemberRequest(id);
                setMembers((current) => current.filter((item) => item.id !== id));
                setMember((current) => (current === id ? "all" : current));
                setToast("Đã xóa thành viên");
              }}
            />
          ) : null}
          {tab === "log" ? <LogPanel logs={logs} onReset={resetDemo} /> : null}
          {tab === "settings" ? (
            <SettingsPanel
              auth={auth}
              onAuthenticated={(session) => {
                saveAuth(session);
                setAuth(session);
                window.sessionStorage.setItem(SESSION_KEY, "1");
              }}
              onExpired={expireAuth}
            />
          ) : null}
        </main>
      </div>

      {modal.type !== "none" ? (
        <Modals
          key={`${modal.type}-${"id" in modal ? modal.id : "x"}`}
          modal={modal}
          tasks={tasks}
          members={members}
          logs={logs}
          onClose={() => setModal({ type: "none" })}
          onCreate={createTask}
          onUpdate={updateTask}
          onDone={finishTask}
          onApprove={approveTask}
          onReject={rejectTask}
          onDelete={deleteTask}
          onChangePin={async (current, next) => {
            try {
              const result = await changePinRequest(current, next);
              setLogs((items) => [result.log, ...items]);
              setModal({ type: "none" });
              setToast("Đã đổi PIN");
              return null;
            } catch (error) {
              return errorText(error);
            }
          }}
          onLogout={() => {
            void logoutRequest().catch(() => undefined);
            clearAuth();
            setAuth(null);
            window.sessionStorage.setItem(SESSION_KEY, "0");
            setLoggedIn(false);
            setModal({ type: "none" });
            setToast("Đã đăng xuất");
          }}
          onOpen={setModal}
        />
      ) : null}
      <Toast message={toast} />
    </div>
  );
}

function HeaderButton({
  children,
  onClick,
  tone = "default",
  disabled = false,
}: {
  children: ReactNode;
  onClick: () => void;
  tone?: "default" | "danger";
  disabled?: boolean;
}) {
  const toneClass =
    tone === "danger"
      ? "border-rose-200 text-rose-500 hover:bg-rose-50"
      : "border-line text-slate-600 hover:bg-slate-50";
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`inline-flex h-8 items-center gap-1.5 rounded-lg border bg-white px-2.5 text-[13px] font-medium disabled:opacity-60 ${toneClass}`}
    >
      {children}
    </button>
  );
}

function StatCard({
  label,
  value,
  valueClass,
  onClick,
  active = false,
  bg = "bg-white",
  border = "border-line",
}: {
  label: string;
  value: number;
  valueClass: string;
  onClick: () => void;
  active?: boolean;
  bg?: string;
  border?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-xl border px-4 py-3 text-left shadow-[0_1px_2px_rgba(15,23,42,0.04)] ${bg} ${active ? "border-blue-300 ring-2 ring-blue-100" : border}`}
    >
      <div className="text-[12.5px] text-slate-500">{label}</div>
      <div className={`mt-2 text-[30px] leading-none font-bold tracking-tight tabular-nums ${valueClass}`}>{value}</div>
    </button>
  );
}

function MemberFilter({
  members,
  value,
  onChange,
}: {
  members: Member[];
  value: string;
  onChange: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const selected = members.find((item) => item.id === value);
  const needle = fold(query.trim());
  const options = [
    ...(!needle || fold("Tất cả thành viên").includes(needle) ? [{ id: "all", name: "Tất cả thành viên" }] : []),
    ...members.filter((item) => !needle || fold(item.name).includes(needle)).map((item) => ({
      id: item.id,
      name: item.name,
    })),
  ];
  const activeIndex = options.length === 0 ? 0 : Math.min(active, options.length - 1);

  useEffect(() => {
    if (!open) return;
    inputRef.current?.focus();
    const onPointer = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onPointer);
    return () => document.removeEventListener("mousedown", onPointer);
  }, [open]);

  function openMenu() {
    setQuery("");
    const index = members.findIndex((item) => item.id === value);
    setActive(index < 0 ? 0 : index + 1);
    setOpen(true);
  }

  function choose(id: string) {
    onChange(id);
    setQuery("");
    setOpen(false);
  }

  function onKey(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActive(Math.min(activeIndex + 1, Math.max(options.length - 1, 0)));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActive(Math.max(activeIndex - 1, 0));
    } else if (event.key === "Enter") {
      event.preventDefault();
      const option = options[activeIndex];
      if (option) choose(option.id);
    } else if (event.key === "Escape") {
      event.preventDefault();
      setOpen(false);
    }
  }

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => (open ? setOpen(false) : openMenu())}
        className="inline-flex h-10 items-center rounded-lg border border-line bg-white pr-8 pl-3 text-[13px] text-slate-600 outline-none focus:border-brand focus:ring-2 focus:ring-blue-100"
      >
        <span className="sr-only">Thành viên: </span>
        {selected?.name ?? "Tất cả thành viên"}
        <IconChevron className="pointer-events-none absolute top-1/2 right-2 h-4 w-4 -translate-y-1/2 text-slate-400" />
      </button>
      {open ? (
        <div className="absolute top-[calc(100%+4px)] left-0 z-40 w-64 rounded-lg border border-line bg-white p-1.5 shadow-[0_8px_24px_rgba(15,23,42,0.12)]">
          <input
            ref={inputRef}
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setActive(0);
            }}
            onKeyDown={onKey}
            placeholder="Tìm tên thành viên..."
            aria-label="Tìm tên thành viên"
            className="h-9 w-full rounded-md border border-line px-2.5 text-[13px] text-slate-800 outline-none placeholder:text-slate-400 focus:border-brand focus:ring-2 focus:ring-blue-100"
          />
          <ul role="listbox" aria-label="Thành viên" className="mt-1 max-h-64 overflow-auto">
            {options.length === 0 ? (
              <li className="px-2.5 py-2 text-[13px] text-slate-400">Không tìm thấy thành viên.</li>
            ) : (
              options.map((option, index) => (
                <li key={option.id} role="presentation">
                  <button
                    type="button"
                    role="option"
                    aria-selected={option.id === value}
                    onMouseEnter={() => setActive(index)}
                    onClick={() => choose(option.id)}
                    className={`flex w-full items-center rounded-md px-2.5 py-1.5 text-left text-[13px] ${
                      index === activeIndex ? "bg-blue-50 text-blue-700" : "text-slate-700"
                    } ${option.id === value ? "font-medium" : ""}`}
                  >
                    {option.name}
                  </button>
                </li>
              ))
            )}
          </ul>
        </div>
      ) : null}
    </div>
  );
}

function FilterSelect({
  label,
  value,
  onChange,
  children,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  children: ReactNode;
}) {
  return (
    <div className="relative">
      <select
        aria-label={label}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="h-10 appearance-none rounded-lg border border-line bg-white pr-8 pl-3 text-[13px] text-slate-600 outline-none focus:border-brand focus:ring-2 focus:ring-blue-100"
      >
        {children}
      </select>
      <IconChevron className="pointer-events-none absolute top-1/2 right-2 h-4 w-4 -translate-y-1/2 text-slate-400" />
    </div>
  );
}

function StatusScreen({
  title,
  detail,
  actionLabel,
  onAction,
}: {
  title: string;
  detail: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-canvas px-4">
      <div className="w-full max-w-md rounded-2xl border border-line bg-white px-7 py-8 text-center shadow-[0_8px_30px_rgba(15,23,42,0.06)]">
        <h1 className="text-[16px] font-semibold text-slate-900">{title}</h1>
        <p className="mt-2 text-sm leading-6 text-slate-500">{detail}</p>
        {actionLabel && onAction ? (
          <button type="button" onClick={onAction} className="mt-5 h-10 rounded-lg bg-brand px-4 text-sm font-medium text-white hover:bg-blue-700">
            {actionLabel}
          </button>
        ) : null}
      </div>
    </div>
  );
}

function Toast({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <div className="toast-in pointer-events-none fixed bottom-6 left-1/2 z-[70] -translate-x-1/2 rounded-full bg-slate-900 px-4 py-2 text-sm text-white shadow-lg">
      {message}
    </div>
  );
}
