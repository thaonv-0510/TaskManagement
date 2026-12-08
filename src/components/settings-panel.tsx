"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import {
  assignSettingsPermissions,
  createSettingsRole,
  createSettingsUser,
  getSettings,
  login,
  updateSettingsUser,
  type SettingsDirectory,
} from "@/lib/api";
import type { AuthSession } from "@/lib/session";
import type { Member, PublicUser, Role } from "@/lib/types";
import { fold } from "@/lib/utils";
import { Field, fieldClass } from "./bits";
import { IconChevron } from "./icons";

type SettingsPage = "users" | "roles";

export function SettingsPanel({
  auth,
  onAuthenticated,
  onExpired,
}: {
  auth: AuthSession | null;
  onAuthenticated: (session: AuthSession) => void;
  onExpired: () => void;
}) {
  const [page, setPage] = useState<SettingsPage>("users");
  const [directory, setDirectory] = useState<SettingsDirectory | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const canUsers = auth?.user.permissions.includes("user.manage") ?? false;
  const canRoles = auth?.user.permissions.includes("role.manage") ?? false;

  useEffect(() => {
    if (!auth) return;
    const timer = window.setTimeout(() => {
      void getSettings()
        .then((data) => {
          setDirectory(data);
          setError("");
        })
        .catch((reason: unknown) => {
          if (reason instanceof Error && "status" in reason && reason.status === 401) {
            onExpired();
            return;
          }
          setError(reason instanceof Error ? reason.message : "Không tải được cài đặt.");
        });
    }, 0);
    return () => window.clearTimeout(timer);
  }, [auth, onExpired]);

  if (!auth) {
    return (
      <AdminGate
        onAuthenticated={onAuthenticated}
      />
    );
  }

  const visiblePage = page === "users" && !canUsers && canRoles ? "roles" : page;

  if (!canUsers && !canRoles) {
    return <p className="text-sm text-slate-500">Tài khoản này không có quyền quản lý người dùng hoặc vai trò.</p>;
  }

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-[15px] font-semibold text-slate-900">Cài đặt</h2>
          <p className="mt-0.5 text-[13px] text-slate-500">Thêm người dùng, tạo vai trò và gán quyền. Phiên quản trị có hiệu lực 8 giờ. PIN được mã hóa trước khi lưu.</p>
        </div>
        <div className="flex gap-1 rounded-lg bg-[#eef2f8] p-1">
          {canUsers ? (
            <PageButton active={visiblePage === "users"} onClick={() => setPage("users")}>
              Người dùng
            </PageButton>
          ) : null}
          {canRoles ? (
            <PageButton active={visiblePage === "roles"} onClick={() => setPage("roles")}>
              Vai trò
            </PageButton>
          ) : null}
        </div>
      </div>
      {error ? <p className="text-[13px] text-rose-600">{error}</p> : null}
      {notice ? <p className="text-[13px] text-emerald-700">{notice}</p> : null}
      {!directory ? <p className="text-sm text-slate-500">Đang tải cài đặt...</p> : null}
      {directory && visiblePage === "users" && canUsers ? (
        <UsersPage
          directory={directory}
          onCreated={(message) => {
            setNotice(message);
            setError("");
          }}
          onError={(message) => {
            setError(message);
            setNotice("");
          }}
          onReload={setDirectory}
        />
      ) : null}
      {directory && visiblePage === "roles" && canRoles ? (
        <RolesPage
          directory={directory}
          onCreated={(message) => {
            setNotice(message);
            setError("");
          }}
          onError={(message) => {
            setError(message);
            setNotice("");
          }}
          onReload={setDirectory}
        />
      ) : null}
    </section>
  );
}

function AdminGate({ onAuthenticated }: { onAuthenticated: (session: AuthSession) => void }) {
  const [username, setUsername] = useState("admin");
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");

  return (
    <form
      className="mx-auto max-w-md space-y-4 rounded-xl border border-line bg-white px-5 py-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]"
      onSubmit={(event) => {
        event.preventDefault();
        void login(username.trim(), pin)
          .then((session) => {
            if (!session.user.permissions.includes("user.manage") && !session.user.permissions.includes("role.manage")) {
              setError("Tài khoản này không có quyền vào cài đặt.");
              return;
            }
            onAuthenticated(session);
          })
          .catch((reason: unknown) => {
            setError(reason instanceof Error ? reason.message : "Đăng nhập không thành công.");
          });
      }}
    >
      <div>
        <h2 className="text-[15px] font-semibold text-slate-900">Vào cài đặt</h2>
        <p className="mt-1 text-[13px] leading-5 text-slate-500">Xác nhận tài khoản admin.</p>
      </div>
      <Field label="Tài khoản">
        <input value={username} onChange={(event) => setUsername(event.target.value)} className={fieldClass} autoComplete="username" />
      </Field>
      <Field label="PIN">
        <input type="password" inputMode="numeric" value={pin} onChange={(event) => setPin(event.target.value)} className={fieldClass} autoComplete="current-password" />
      </Field>
      {error ? <p className="text-[13px] text-rose-600">{error}</p> : null}
      <button type="submit" className="h-10 rounded-lg bg-brand px-4 text-sm font-medium text-white hover:bg-blue-700">
        Xác nhận
      </button>
    </form>
  );
}

function UsersPage({
  directory,
  onCreated,
  onError,
  onReload,
}: {
  directory: SettingsDirectory;
  onCreated: (message: string) => void;
  onError: (message: string) => void;
  onReload: (directory: SettingsDirectory) => void;
}) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [memberId, setMemberId] = useState("");
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [code, setCode] = useState("");
  const [pin, setPin] = useState("");
  const [roleId, setRoleId] = useState(directory.roles[0]?.id ?? "");
  const [pending, setPending] = useState(false);
  const takenCodes = new Set(directory.users.map((user) => user.code));
  const fromMember = !editingId && Boolean(memberId);

  function clearForm() {
    setEditingId(null);
    setMemberId("");
    setName("");
    setUsername("");
    setCode("");
    setPin("");
    setRoleId(directory.roles[0]?.id ?? "");
  }

  function applyMember(id: string) {
    setMemberId(id);
    const member = directory.members.find((item) => item.id === id);
    if (!member) {
      setName("");
      setCode("");
      setUsername("");
      return;
    }
    setName(member.name);
    setCode(member.code);
    setUsername(member.id);
  }

  function startEdit(user: PublicUser) {
    setEditingId(user.id);
    setMemberId("");
    setName(user.name);
    setUsername(user.username);
    setCode(user.code);
    setPin("");
    setRoleId(user.roleId);
  }

  return (
    <div className="grid gap-4 xl:grid-cols-[340px_1fr]">
      <form
        className="space-y-3 rounded-xl border border-line bg-white px-4 py-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)]"
        onSubmit={(event) => {
          event.preventDefault();
          setPending(true);
          const save = editingId
            ? updateSettingsUser(editingId, { name, username, code, pin, roleId })
            : createSettingsUser({ name, username, code, pin, roleId, memberId: memberId || undefined });
          void save
            .then(async (result) => {
              clearForm();
              onCreated(editingId ? `Đã cập nhật ${result.user.username}` : `Đã thêm ${result.user.username}`);
              onReload(await getSettings());
            })
            .catch((reason: unknown) => onError(reason instanceof Error ? reason.message : "Không lưu được người dùng."))
            .finally(() => setPending(false));
        }}
      >
        <h3 className="text-sm font-semibold text-slate-900">{editingId ? "Sửa người dùng" : "Thêm người dùng"}</h3>
        {editingId ? null : (
          <Field label="Thành viên">
            <MemberPicker members={directory.members} takenCodes={takenCodes} value={memberId} onChange={applyMember} />
          </Field>
        )}
        <Field label="Họ tên">
          <input value={name} onChange={(event) => setName(event.target.value)} readOnly={fromMember} className={`${fieldClass} read-only:bg-slate-50`} />
        </Field>
        <Field label="Tài khoản">
          <input value={username} onChange={(event) => setUsername(event.target.value)} className={fieldClass} autoComplete="off" />
        </Field>
        <Field label="Mã nhân viên">
          <input value={code} onChange={(event) => setCode(event.target.value)} readOnly={fromMember} inputMode="numeric" className={`${fieldClass} read-only:bg-slate-50`} />
        </Field>
        <Field label={editingId ? "PIN mới" : "PIN"}>
          <input
            type="password"
            inputMode="numeric"
            value={pin}
            onChange={(event) => setPin(event.target.value)}
            placeholder={editingId ? "Để trống nếu không đổi" : undefined}
            className={fieldClass}
            autoComplete="new-password"
          />
        </Field>
        <Field label="Vai trò">
          <select value={roleId} onChange={(event) => setRoleId(event.target.value)} className={fieldClass}>
            {directory.roles.map((role) => (
              <option key={role.id} value={role.id}>
                {role.name}
              </option>
            ))}
          </select>
        </Field>
        <div className="flex gap-2">
          <button type="submit" disabled={pending} className="h-10 rounded-lg bg-brand px-4 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60">
            {editingId ? "Lưu" : "Thêm người dùng"}
          </button>
          {editingId ? (
            <button type="button" onClick={clearForm} className="h-10 rounded-lg border border-line px-4 text-sm font-medium text-slate-600 hover:bg-slate-50">
              Hủy
            </button>
          ) : null}
        </div>
      </form>
      <div className="overflow-hidden rounded-xl border border-line bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="border-b border-[#eef2f7] text-[11px] font-semibold uppercase tracking-[0.04em] text-slate-400">
              <th className="px-4 py-3">Người dùng</th>
              <th className="px-4 py-3">Mã</th>
              <th className="px-4 py-3">Vai trò</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody>
            {directory.users.map((user) => (
              <tr key={user.id} className={`border-t border-[#f1f4f8] ${user.id === editingId ? "bg-blue-50" : ""}`}>
                <td className="px-4 py-3">
                  <div className="text-[13.5px] font-medium text-slate-800">{user.name}</div>
                  <div className="text-[12px] text-slate-400">{user.username}</div>
                </td>
                <td className="px-4 py-3 text-[13px] text-slate-600">{user.code}</td>
                <td className="px-4 py-3 text-[13px] text-slate-600">{user.roleName}</td>
                <td className="px-4 py-3 text-right">
                  <button type="button" onClick={() => startEdit(user)} className="text-[13px] font-medium text-brand hover:underline">
                    Sửa
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function RolesPage({
  directory,
  onCreated,
  onError,
  onReload,
}: {
  directory: SettingsDirectory;
  onCreated: (message: string) => void;
  onError: (message: string) => void;
  onReload: (directory: SettingsDirectory) => void;
}) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [pending, setPending] = useState(false);

  return (
    <div className="space-y-4">
      <form
        className="grid gap-3 rounded-xl border border-line bg-white px-4 py-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)] md:grid-cols-[1fr_1fr_auto] md:items-end"
        onSubmit={(event) => {
          event.preventDefault();
          setPending(true);
          void createSettingsRole({ name, description })
            .then(async (result) => {
              setName("");
              setDescription("");
              onCreated(`Đã thêm vai trò ${result.role.name}`);
              onReload(await getSettings());
            })
            .catch((reason: unknown) => onError(reason instanceof Error ? reason.message : "Không thêm được vai trò."))
            .finally(() => setPending(false));
        }}
      >
        <Field label="Tên vai trò">
          <input value={name} onChange={(event) => setName(event.target.value)} className={fieldClass} />
        </Field>
        <Field label="Mô tả">
          <input value={description} onChange={(event) => setDescription(event.target.value)} className={fieldClass} />
        </Field>
        <button type="submit" disabled={pending} className="h-10 rounded-lg bg-brand px-4 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60">
          Thêm vai trò
        </button>
      </form>
      <div className="grid gap-3">
        {directory.roles.map((role) => (
          <RoleCard
            key={`${role.id}:${role.permissionIds.join(",")}`}
            role={role}
            permissions={directory.permissions}
            onSaved={(message) => {
              onCreated(message);
              void getSettings().then(onReload).catch((reason: unknown) => onError(reason instanceof Error ? reason.message : "Không tải lại được vai trò."));
            }}
            onError={onError}
          />
        ))}
      </div>
    </div>
  );
}

function RoleCard({
  role,
  permissions,
  onSaved,
  onError,
}: {
  role: Role;
  permissions: SettingsDirectory["permissions"];
  onSaved: (message: string) => void;
  onError: (message: string) => void;
}) {
  const [selected, setSelected] = useState<string[]>(role.permissionIds);
  const [pending, setPending] = useState(false);

  function toggle(id: string) {
    setSelected((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]));
  }

  return (
    <article className="rounded-xl border border-line bg-white px-4 py-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">{role.name}</h3>
          {role.description ? <p className="mt-0.5 text-[13px] text-slate-500">{role.description}</p> : null}
        </div>
        <button
          type="button"
          disabled={pending}
          onClick={() => {
            setPending(true);
            void assignSettingsPermissions(role.id, selected)
              .then(() => onSaved(`Đã gán quyền cho ${role.name}`))
              .catch((reason: unknown) => onError(reason instanceof Error ? reason.message : "Không lưu được quyền."))
              .finally(() => setPending(false));
          }}
          className="h-9 rounded-lg border border-line bg-white px-3 text-[13px] font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
        >
          Lưu quyền
        </button>
      </div>
      <div className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
        {permissions.map((permission) => (
          <label key={permission.id} className="flex items-start gap-2 rounded-lg border border-[#eef2f7] px-3 py-2" title={permission.description}>
            <input
              type="checkbox"
              className="mt-0.5 h-3.5 w-3.5 accent-blue-600"
              checked={selected.includes(permission.id)}
              onChange={() => toggle(permission.id)}
            />
            <span>
              <span className="block text-[13px] font-medium text-slate-700">{permission.name}</span>
              <span className="block text-[12px] leading-4 text-slate-400">{permission.description}</span>
            </span>
          </label>
        ))}
      </div>
    </article>
  );
}

function MemberPicker({
  members,
  takenCodes,
  value,
  onChange,
}: {
  members: Member[];
  takenCodes: Set<string>;
  value: string;
  onChange: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const selected = members.find((member) => member.id === value);
  const needle = fold(query.trim());
  const options = [
    ...(!needle || fold("Nhập tay").includes(needle) ? [{ id: "", label: "Nhập tay", disabled: false }] : []),
    ...members
      .filter((member) => !needle || fold(member.name).includes(needle))
      .map((member) => {
        const taken = takenCodes.has(member.code);
        return {
          id: member.id,
          label: taken ? `${member.name} — đã có tài khoản` : `${member.name} · Ca ${member.shift}`,
          disabled: taken,
        };
      }),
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
    const memberIndex = members.findIndex((member) => member.id === value);
    setActive(memberIndex < 0 ? 0 : memberIndex + 1);
    setOpen(true);
  }

  function choose(id: string) {
    onChange(id);
    setQuery("");
    setOpen(false);
  }

  function move(direction: 1 | -1) {
    let index = activeIndex;
    for (let step = 0; step < options.length; step += 1) {
      index += direction;
      if (index < 0 || index >= options.length) return;
      if (!options[index]?.disabled) {
        setActive(index);
        return;
      }
    }
  }

  function onKey(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      move(1);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      move(-1);
    } else if (event.key === "Enter") {
      event.preventDefault();
      const option = options[activeIndex];
      if (option && !option.disabled) choose(option.id);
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
        className={`${fieldClass} flex items-center pr-8 text-left`}
      >
        <span className="truncate">{selected?.name ?? "Nhập tay"}</span>
        <IconChevron className="pointer-events-none absolute top-1/2 right-2 h-4 w-4 -translate-y-1/2 text-slate-400" />
      </button>
      {open ? (
        <div className="absolute top-[calc(100%+4px)] left-0 z-40 w-full rounded-lg border border-line bg-white p-1.5 shadow-[0_8px_24px_rgba(15,23,42,0.12)]">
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
                <li key={option.id || "manual"} role="presentation">
                  <button
                    type="button"
                    role="option"
                    aria-selected={option.id === value}
                    aria-disabled={option.disabled}
                    disabled={option.disabled}
                    onMouseEnter={() => setActive(index)}
                    onClick={() => choose(option.id)}
                    className={`flex w-full items-center rounded-md px-2.5 py-1.5 text-left text-[13px] disabled:text-slate-300 ${
                      index === activeIndex && !option.disabled ? "bg-blue-50 text-blue-700" : "text-slate-700"
                    } ${option.id === value ? "font-medium" : ""}`}
                  >
                    {option.label}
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

function PageButton({ children, active, onClick }: { children: string; active: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`h-8 rounded-md px-3 text-[13px] font-medium ${active ? "bg-white text-brand shadow-sm" : "text-slate-500 hover:text-slate-800"}`}
    >
      {children}
    </button>
  );
}
