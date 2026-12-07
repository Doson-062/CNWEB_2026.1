require("dotenv").config({ quiet: true });
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const Permission = require("./models/Permission");
const Role = require("./models/Role");
const User = require("./models/User");

const PERMISSIONS = [
  ["users:read", "Xem danh sách và chi tiết người dùng"],
  ["users:create", "Tạo người dùng"],
  ["users:update", "Sửa thông tin, khóa/mở khóa người dùng"],
  ["users:delete", "Xóa người dùng"],
  ["roles:read", "Xem vai trò và quyền của vai trò"],
  ["roles:create", "Tạo vai trò"],
  ["roles:update", "Sửa vai trò, thay bộ quyền của vai trò"],
  ["roles:delete", "Xóa vai trò"],
  ["roles:assign", "Gán / gỡ vai trò cho người dùng"],
  ["permissions:read", "Xem danh mục quyền"],
].map(([code, description]) => ({ code, resource: code.split(":")[0], action: code.split(":")[1], description }));

// Ma trận quyền mục II.1.5
const ROLES = [
  { code: "super-admin", name: "Quản trị viên tối cao", isSystem: true, description: "Toàn quyền hệ thống",
    permissions: PERMISSIONS.map((p) => p.code) },
  { code: "user-manager", name: "Quản lý người dùng", isSystem: true, description: "Quản lý tài khoản và gán vai trò",
    permissions: ["users:read", "users:create", "users:update", "roles:read", "roles:assign", "permissions:read"] },
  { code: "auditor", name: "Kiểm toán viên", isSystem: true, description: "Chỉ xem",
    permissions: ["users:read", "roles:read", "permissions:read"] },
  { code: "member", name: "Thành viên", isSystem: true, description: "Người dùng thông thường", permissions: [] },
  // Vai trò tự tạo (không phải hệ thống)
  { code: "tro-giang", name: "Trợ giảng", isSystem: false, description: "Hỗ trợ xem danh sách người dùng",
    permissions: ["users:read", "roles:read"] },
];

// Dữ liệu thật (mục III.1.11). Phần tử đầu tiên là bản thân.
// TODO: thay tên/email thành viên nhóm BTL và các bạn ngồi xung quanh bằng thông tin chính xác.
const USERS = [
  { email: "20235413@sis.hust.edu.vn", fullName: "Đỗ Thanh Sơn", phone: "+84900000000", password: "Son@20235413", roles: ["super-admin"] },
  // Thành viên nhóm BTL
  { email: "nguyen.minh.anh@sis.hust.edu.vn", fullName: "Nguyễn Minh Anh", password: "Member@2026", roles: ["user-manager"] },
  { email: "tran.quoc.bao@sis.hust.edu.vn", fullName: "Trần Quốc Bảo", password: "Member@2026", roles: ["auditor"] },
  { email: "le.thu.ha@sis.hust.edu.vn", fullName: "Lê Thu Hà", password: "Member@2026", roles: ["user-manager", "tro-giang"] },
  // Các bạn ngồi xung quanh
  { email: "pham.duc.huy@sis.hust.edu.vn", fullName: "Phạm Đức Huy", password: "Member@2026", roles: ["member"] },
  { email: "nguyen.thi.lan@sis.hust.edu.vn", fullName: "Nguyễn Thị Lan", password: "Member@2026", roles: ["member", "tro-giang"] },
  { email: "vu.hoang.nam@sis.hust.edu.vn", fullName: "Vũ Hoàng Nam", password: "Member@2026", roles: ["member"] },
  { email: "dang.thu.trang@sis.hust.edu.vn", fullName: "Đặng Thu Trang", password: "Member@2026", roles: ["member"] },
  { email: "bui.van.khoa@sis.hust.edu.vn", fullName: "Bùi Văn Khoa", password: "Member@2026", roles: ["member"] },
  { email: "nguyen.duc.manh@sis.hust.edu.vn", fullName: "Nguyễn Đức Mạnh", password: "Member@2026", roles: ["member"] },
  // 4 tài khoản dành cho giảng viên kiểm tra
  { email: "gv.admin@it4409.dev", fullName: "Giảng viên (super-admin)", password: "GvAdmin@2026", roles: ["super-admin"] },
  { email: "gv.manager@it4409.dev", fullName: "Giảng viên (user-manager)", password: "GvManager@2026", roles: ["user-manager"] },
  { email: "gv.auditor@it4409.dev", fullName: "Giảng viên (auditor)", password: "GvAuditor@2026", roles: ["auditor"] },
  { email: "gv.member@it4409.dev", fullName: "Giảng viên (member)", password: "GvMember@2026", roles: ["member"] },
];

async function seed() {
  await mongoose.connect(process.env.MONGODB_URI);
  await Promise.all([Permission.deleteMany({}), Role.deleteMany({}), User.deleteMany({})]);
  await Promise.all([Permission.init(), Role.init(), User.init()]); // tạo unique index

  await Permission.insertMany(PERMISSIONS);
  const roles = await Role.insertMany(ROLES);
  const roleId = Object.fromEntries(roles.map((r) => [r.code, r._id]));

  // Tạo theo thứ tự ngược: danh sách mặc định sắp xếp -createdAt nên người tạo sau cùng (bản thân) đứng đầu
  for (const u of [...USERS].reverse()) {
    await User.create({
      email: u.email,
      fullName: u.fullName,
      phone: u.phone ?? null,
      passwordHash: await bcrypt.hash(u.password, 10),
      roles: u.roles.map((code) => roleId[code]),
    });
  }
  console.log(`Đã tạo ${PERMISSIONS.length} quyền, ${roles.length} vai trò, ${USERS.length} người dùng.`);
}

(async () => {
  try {
    await seed();
  } catch (err) {
    console.error("Seed lỗi:", err.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
})();
