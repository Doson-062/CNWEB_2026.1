const Role = require("../models/Role");
const User = require("../models/User");
const { fail, isObjectId } = require("./http");

// Những quyền trong danh sách mà người gọi KHÔNG có (BR-02)
const missingPermissions = (codes, myPermissions) => [...new Set(codes)].filter((c) => !myPermissions.has(c));

// user có phải super-admin active cuối cùng không (BR-04)
async function isLastSuperAdmin(user) {
  if (user.status !== "active") return false; // khóa/xóa người không active không làm giảm số super-admin active
  const sa = await Role.findOne({ code: "super-admin" });
  if (!sa || !user.roles.some((r) => String(r._id || r) === String(sa._id))) return false;
  const others = await User.countDocuments({ _id: { $ne: user._id }, status: "active", roles: sa._id });
  return others === 0;
}

// Số người dùng chưa bị xóa đang mang vai trò
const countUsers = (roleId) => User.countDocuments({ roles: roleId, status: { $ne: "deleted" } });

// Nạp vai trò theo :roleId -> req.role, không có thì 404
async function loadRole(req, res, next) {
  const { roleId } = req.params;
  const role = isObjectId(roleId) ? await Role.findById(roleId) : null;
  if (!role) return fail(res, 404, "ROLE_NOT_FOUND", "Không tìm thấy vai trò.");
  req.role = role;
  next();
}

module.exports = { missingPermissions, isLastSuperAdmin, countUsers, loadRole };
