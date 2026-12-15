import type { Permission, Role, User } from "./types";

export const PERMISSIONS: Permission[] = [
  { id: "task.read", name: "Xem công việc", description: "Xem danh sách, chi tiết và nhật ký công việc." },
  { id: "task.create", name: "Giao việc", description: "Tạo công việc mới và giao cho thành viên." },
  { id: "task.update", name: "Cập nhật tiến độ", description: "Sửa sản lượng, tạm dừng hoặc tiếp tục việc." },
  { id: "task.finish", name: "Gửi duyệt", description: "Chốt sản lượng và chuyển việc sang chờ duyệt." },
  { id: "task.approve", name: "Duyệt việc", description: "Duyệt hoặc trả lại việc đang chờ." },
  { id: "task.delete", name: "Xóa việc", description: "Xóa việc chưa được duyệt." },
  { id: "member.read", name: "Xem thành viên", description: "Xem danh sách thành viên và ca làm việc." },
  { id: "member.create", name: "Thêm thành viên", description: "Thêm thành viên mới vào nhóm sản xuất." },
  { id: "member.update", name: "Sửa thành viên", description: "Sửa họ tên, mã nhân viên và ca làm việc." },
  { id: "member.delete", name: "Xóa thành viên", description: "Xóa thành viên chưa được giao việc." },
  { id: "user.manage", name: "Quản lý người dùng", description: "Tạo, sửa và khóa tài khoản người dùng." },
  { id: "role.manage", name: "Quản lý vai trò", description: "Tạo vai trò và gán quyền." },
];

export const SUPER_USER_ROLE: Role = {
  id: "super_user",
  name: "Super user",
  description: "Toàn quyền trên công việc, thành viên, người dùng và vai trò.",
  permissionIds: PERMISSIONS.map((permission) => permission.id),
};

export const ADMIN_USER: User = {
  id: "admin",
  username: "admin",
  name: "Đào Duy Mạnh",
  code: "25921986",
  pin: "admin@1234",
  roleId: SUPER_USER_ROLE.id,
  active: true,
  createdAt: "2026-12-07T00:00:00.000Z",
};
