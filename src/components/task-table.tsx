"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import type { Member, Task } from "@/lib/types";
import { DueDate, People, PriorityBadge, ProgressCell, Stars, StatusBadge } from "./bits";
import { IconChevron, IconGrip } from "./icons";

type MenuState = { id: string; top: number; left: number; flip: boolean };

type TaskTableProps = {
  tasks: Task[];
  members: Member[];
  allCount: number;
  variant: "list" | "review";
  refreshing?: boolean;
  onDetail: (id: string) => void;
  onUpdate: (id: string) => void;
  onDone: (id: string) => void | Promise<void>;
  onPause: (id: string) => void | Promise<void>;
  onResume: (id: string) => void | Promise<void>;
  onApprove: (id: string) => void;
  onReject: (id: string) => void;
  onDelete: (id: string) => void;
  onReorder: (fromId: string, toId: string) => void | Promise<void>;
  onClearFilters?: () => void;
  onCreate?: () => void;
  page?: number;
  pageSize?: number;
  onPageChange?: (page: number) => void;
};

export function TaskTable({
  tasks,
  members,
  allCount,
  variant,
  refreshing = false,
  onDetail,
  onUpdate,
  onDone,
  onPause,
  onResume,
  onApprove,
  onReject,
  onDelete,
  onReorder,
  onClearFilters,
  onCreate,
  page = 1,
  pageSize,
  onPageChange,
}: TaskTableProps) {
  const [menu, setMenu] = useState<MenuState | null>(null);
  const [overId, setOverId] = useState<string | null>(null);

  useEffect(() => {
    if (!menu) return;
    const close = () => setMenu(null);
    const onPointer = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      if (!target?.closest("[data-menu-root]")) close();
    };
    window.addEventListener("mousedown", onPointer);
    window.addEventListener("resize", close);
    window.addEventListener("scroll", close, { capture: true, passive: true });
    return () => {
      window.removeEventListener("mousedown", onPointer);
      window.removeEventListener("resize", close);
      window.removeEventListener("scroll", close, true);
    };
  }, [menu]);

  function toggleMenu(taskId: string, button: HTMLButtonElement) {
    if (menu?.id === taskId) {
      setMenu(null);
      return;
    }
    const rect = button.getBoundingClientRect();
    const flip = rect.bottom + 250 > window.innerHeight;
    setMenu({
      id: taskId,
      top: flip ? rect.top - 6 : rect.bottom + 6,
      left: rect.right,
      flip,
    });
  }

  const menuTask = tasks.find((task) => task.id === menu?.id);
  const size = pageSize && pageSize > 0 ? pageSize : tasks.length || 1;
  const pageCount = Math.max(1, Math.ceil(tasks.length / size));
  const currentPage = Math.min(Math.max(1, page), pageCount);
  const start = tasks.length === 0 ? 0 : (currentPage - 1) * size;
  const visible = onPageChange ? tasks.slice(start, start + size) : tasks;

  function changePage(next: number) {
    setMenu(null);
    onPageChange?.(Math.min(Math.max(1, next), pageCount));
  }

  return (
    <div className={`overflow-hidden rounded-xl border border-line bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] ${refreshing ? "opacity-60" : ""}`}>
      <p className="px-4 pt-3 text-[12px] text-slate-400 sm:hidden">Vuốt ngang để xem đủ các cột.</p>
      <div className="thin-scroll overflow-x-auto">
        <table className="w-full min-w-[1040px] border-collapse">
          <caption className="sr-only">Danh sách công việc</caption>
          <thead>
            <tr className="border-b border-[#eef2f7] text-left text-[11px] font-semibold uppercase tracking-[0.04em] text-slate-400">
              <th scope="col" className="px-4 py-3 font-semibold">Công việc</th>
              <th scope="col" className="px-4 py-3 font-semibold">Người thực hiện</th>
              <th scope="col" className="px-3 py-3 text-center font-semibold">Ưu tiên</th>
              <th scope="col" className="px-3 py-3 text-center font-semibold">Trạng thái</th>
              <th scope="col" className="px-4 py-3 font-semibold">Tiến độ</th>
              <th scope="col" className="w-[128px] px-4 py-3 font-semibold leading-4">
                Hạn hoàn
                <br />
                thành
              </th>
              <th scope="col" className="px-4 py-3 text-right font-semibold">Thao tác</th>
            </tr>
          </thead>
          <tbody>
            {tasks.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-6 py-16 text-center">
                  <p className="text-sm font-medium text-slate-700">
                    {allCount === 0 ? "Chưa có công việc nào." : "Không có công việc phù hợp với bộ lọc."}
                  </p>
                  <div className="mt-3">
                    {allCount === 0 && onCreate ? (
                      <button type="button" onClick={onCreate} className="text-sm font-medium text-brand hover:underline">
                        Giao việc mới
                      </button>
                    ) : null}
                    {allCount > 0 && onClearFilters ? (
                      <button type="button" onClick={onClearFilters} className="text-sm font-medium text-brand hover:underline">
                        Xóa bộ lọc
                      </button>
                    ) : null}
                  </div>
                </td>
              </tr>
            ) : (
              visible.map((task) => (
                <tr
                  key={task.id}
                  onDragOver={(event) => {
                    event.preventDefault();
                    setOverId(task.id);
                  }}
                  onDragLeave={() => setOverId((current) => (current === task.id ? null : current))}
                  onDrop={(event) => {
                    event.preventDefault();
                    const fromId = event.dataTransfer.getData("text/plain");
                    setOverId(null);
                    if (fromId) onReorder(fromId, task.id);
                  }}
                  className={`border-t border-[#f1f4f8] transition-colors hover:bg-[#f8fafc] ${overId === task.id ? "bg-blue-50/70" : ""}`}
                >
                  <td className="px-4 py-3 align-middle">
                    <div className="text-[11px] font-medium tracking-wide text-slate-400">{task.id}</div>
                    <div className="text-[13.5px] font-medium text-slate-800">{task.title}</div>
                  </td>
                  <td className="px-4 py-3 align-middle">
                    <People ids={task.assignees} members={members} />
                  </td>
                  <td className="px-3 py-3 text-center align-middle">
                    <PriorityBadge priority={task.priority} />
                  </td>
                  <td className="px-3 py-3 align-middle">
                    <div className="flex flex-col items-center">
                      <StatusBadge status={task.status} />
                      {task.status === "Đã duyệt" && task.rating != null ? (
                        <span className="mt-1">
                          <Stars value={task.rating} />
                        </span>
                      ) : null}
                    </div>
                  </td>
                  <td className="px-4 py-3 align-middle">
                    <ProgressCell task={task} />
                  </td>
                  <td className="px-4 py-3 align-middle">
                    <DueDate task={task} />
                  </td>
                  <td className="px-3 py-3 align-middle">
                    <div className="flex items-center justify-end gap-1 whitespace-nowrap">
                      <TextButton onClick={() => onDetail(task.id)}>Chi tiết</TextButton>
                      {variant === "review" || task.status === "Chờ duyệt" ? (
                        <>
                          <button
                            type="button"
                            onClick={() => onReject(task.id)}
                            className="h-7 rounded-md border border-rose-200 px-2 text-[12.5px] font-medium text-rose-600 hover:bg-rose-50"
                          >
                            Trả lại
                          </button>
                          <button
                            type="button"
                            onClick={() => onApprove(task.id)}
                            className="h-7 rounded-md bg-[#22c55e] px-2.5 text-[12.5px] font-medium text-white hover:bg-[#16a34a]"
                          >
                            Duyệt
                          </button>
                        </>
                      ) : null}
                      {variant === "list" && (task.status === "Đang làm" || task.status === "Tạm dừng") ? (
                        <TextButton onClick={() => onUpdate(task.id)}>Cập nhật</TextButton>
                      ) : null}
                      {variant === "list" && task.status === "Đang làm" ? (
                        <button
                          type="button"
                          onClick={() => onDone(task.id)}
                          className="h-7 rounded-md bg-[#22c55e] px-2.5 text-[12.5px] font-medium text-white hover:bg-[#16a34a]"
                        >
                          Xong
                        </button>
                      ) : null}
                      {variant === "list" && task.status === "Tạm dừng" ? (
                        <TextButton onClick={() => onResume(task.id)}>Tiếp tục</TextButton>
                      ) : null}
                      {variant === "list" ? (
                        <>
                          <button
                            type="button"
                            data-menu-root=""
                            aria-label="Mở thao tác"
                            aria-expanded={menu?.id === task.id}
                            onClick={(event) => toggleMenu(task.id, event.currentTarget)}
                            className="grid h-7 w-7 place-items-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                          >
                            <IconChevron className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            draggable
                            aria-label="Kéo để sắp xếp"
                            title="Kéo để sắp xếp"
                            onDragStart={(event) => {
                              event.dataTransfer.setData("text/plain", task.id);
                              event.dataTransfer.effectAllowed = "move";
                            }}
                            onDragEnd={() => setOverId(null)}
                            className="grid h-7 w-7 cursor-grab place-items-center rounded-md text-slate-300 hover:bg-slate-100 hover:text-slate-500 active:cursor-grabbing"
                          >
                            <IconGrip className="h-4 w-4" />
                          </button>
                        </>
                      ) : null}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      {onPageChange && tasks.length > 0 ? (
        <Pagination
          page={currentPage}
          pageCount={pageCount}
          from={start + 1}
          to={Math.min(start + size, tasks.length)}
          total={tasks.length}
          onPageChange={changePage}
        />
      ) : null}
      {menu && menuTask
        ? createPortal(
            <div
              data-menu-root=""
              className="fixed z-[45] w-52 overflow-hidden rounded-xl border border-line bg-white py-1 shadow-lg"
              style={{
                top: menu.top,
                left: menu.left,
                transform: menu.flip ? "translate(-100%, -100%)" : "translateX(-100%)",
              }}
            >
              <MenuButton
                label="Xem chi tiết"
                onClick={() => {
                  setMenu(null);
                  onDetail(menuTask.id);
                }}
              />
              {menuTask.status === "Đang làm" || menuTask.status === "Tạm dừng" ? (
                <MenuButton
                  label="Cập nhật tiến độ"
                  onClick={() => {
                    setMenu(null);
                    onUpdate(menuTask.id);
                  }}
                />
              ) : null}
              {menuTask.status === "Đang làm" ? (
                <MenuButton
                  label="Đánh dấu xong"
                  onClick={() => {
                    setMenu(null);
                    onDone(menuTask.id);
                  }}
                />
              ) : null}
              {menuTask.status === "Đang làm" ? (
                <MenuButton
                  label="Tạm dừng"
                  onClick={() => {
                    setMenu(null);
                    onPause(menuTask.id);
                  }}
                />
              ) : null}
              {menuTask.status === "Tạm dừng" ? (
                <MenuButton
                  label="Tiếp tục làm"
                  onClick={() => {
                    setMenu(null);
                    onResume(menuTask.id);
                  }}
                />
              ) : null}
              {menuTask.status === "Chờ duyệt" ? (
                <>
                  <MenuButton
                    label="Duyệt việc"
                    onClick={() => {
                      setMenu(null);
                      onApprove(menuTask.id);
                    }}
                  />
                  <MenuButton
                    label="Trả lại"
                    onClick={() => {
                      setMenu(null);
                      onReject(menuTask.id);
                    }}
                  />
                </>
              ) : null}
              {menuTask.status !== "Đã duyệt" ? (
                <MenuButton
                  label="Xóa việc"
                  danger
                  onClick={() => {
                    setMenu(null);
                    onDelete(menuTask.id);
                  }}
                />
              ) : null}
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}

function pageItems(current: number, total: number) {
  if (total <= 7) return Array.from({ length: total }, (_, index) => index + 1);
  const items: (number | "gap")[] = [1];
  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);
  if (start > 2) items.push("gap");
  for (let page = start; page <= end; page += 1) items.push(page);
  if (end < total - 1) items.push("gap");
  items.push(total);
  return items;
}

function Pagination({
  page,
  pageCount,
  from,
  to,
  total,
  onPageChange,
}: {
  page: number;
  pageCount: number;
  from: number;
  to: number;
  total: number;
  onPageChange: (page: number) => void;
}) {
  return (
    <nav aria-label="Phân trang" className="flex flex-wrap items-center justify-between gap-3 border-t border-[#eef2f7] px-4 py-3">
      <p className="text-[13px] text-slate-500">
        Hiển thị {from}–{to} trong {total} việc
      </p>
      {pageCount > 1 ? (
        <div className="flex items-center gap-1">
          <PageButton label="Trước" disabled={page <= 1} onClick={() => onPageChange(page - 1)} />
          {pageItems(page, pageCount).map((item, index) =>
            item === "gap" ? (
              <span key={`gap-${index}`} className="px-1 text-[13px] text-slate-400">
                …
              </span>
            ) : (
              <PageButton key={item} label={String(item)} active={item === page} onClick={() => onPageChange(item)} />
            ),
          )}
          <PageButton label="Sau" disabled={page >= pageCount} onClick={() => onPageChange(page + 1)} />
        </div>
      ) : null}
    </nav>
  );
}

function PageButton({
  label,
  onClick,
  disabled = false,
  active = false,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  active?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-current={active ? "page" : undefined}
      className={`h-8 min-w-8 rounded-lg px-2 text-[13px] font-medium disabled:cursor-default disabled:opacity-40 ${
        active ? "bg-brand text-white" : "border border-line bg-white text-slate-600 hover:bg-slate-50"
      }`}
    >
      {label}
    </button>
  );
}

function TextButton({ children, onClick }: { children: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="px-1.5 text-[13px] text-slate-500 hover:text-brand">
      {children}
    </button>
  );
}

function MenuButton({ label, onClick, danger = false }: { label: string; onClick: () => void; danger?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`block w-full px-3 py-2 text-left text-[13px] hover:bg-slate-50 ${danger ? "text-rose-600" : "text-slate-700"}`}
    >
      {label}
    </button>
  );
}
