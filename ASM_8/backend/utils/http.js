// Lỗi thống nhất { error: { code, message, details? } }
function fail(res, status, code, message, details) {
  const error = { code, message };
  if (details && details.length) error.details = details;
  return res.status(status).json({ error });
}

const detail = (field, issue, message) => ({ field, issue, message });

// Chống mass assignment: trường ngoài allow-list -> FIELD_NOT_ALLOWED
function notAllowedFields(body, allowed) {
  return Object.keys(body || {})
    .filter((k) => !allowed.includes(k))
    .map((k) => detail(k, "FIELD_NOT_ALLOWED", `Trường '${k}' không được phép gửi lên endpoint này.`));
}

// Chuyển lỗi validate của Mongoose thành details
const mongooseDetails = (err) =>
  err ? Object.values(err.errors).map((e) => detail(e.path, e.kind === "required" ? "REQUIRED" : "INVALID_VALUE", e.message)) : [];

// Chuỗi 24 ký tự hex; kiểm tra trước khi truy vấn để id sai trả 404 thay vì CastError (500)
const isObjectId = (id) => typeof id === "string" && /^[0-9a-f]{24}$/.test(id);

// Body phải là object JSON (không phải mảng, chuỗi...)
const isPlainBody = (body) => body !== null && typeof body === "object" && !Array.isArray(body);

function parsePaging(query, details) {
  const page = query.page === undefined ? 1 : Number(query.page);
  const limit = query.limit === undefined ? 10 : Number(query.limit);
  if (!Number.isInteger(page) || page < 1) details.push(detail("page", "INVALID_VALUE", "page phải là số nguyên ≥ 1."));
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) details.push(detail("limit", "OUT_OF_RANGE", "limit phải trong khoảng 1–100."));
  return { page, limit };
}

// "-createdAt,fullName" -> { createdAt: -1, fullName: 1 }
function parseSort(raw, allowed, details) {
  const sort = {};
  for (const part of String(raw).split(",").map((s) => s.trim()).filter(Boolean)) {
    const field = part.replace(/^-/, "");
    if (!allowed.includes(field)) {
      details.push(detail("sort", "FIELD_NOT_SORTABLE", `Không sắp xếp được theo '${field}'.`));
      continue;
    }
    sort[field] = part.startsWith("-") ? -1 : 1;
  }
  return sort;
}

const escapeRegex = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const pageMeta = (page, limit, totalItems) => ({ page, limit, totalItems, totalPages: Math.max(1, Math.ceil(totalItems / limit)) });

// ---- Biểu diễn tài nguyên: chỉ trả các trường được phép ----
const roleSummary = (r) => ({ id: String(r._id), code: r.code, name: r.name });

const userView = (u) => ({
  id: String(u._id),
  email: u.email,
  fullName: u.fullName,
  phone: u.phone ?? null,
  status: u.status,
  roles: (u.roles || []).filter((r) => r && r.code).map(roleSummary),
  lastLoginAt: u.lastLoginAt ?? null,
  createdAt: u.createdAt,
  updatedAt: u.updatedAt,
});

const roleView = (r, userCount) => ({
  id: String(r._id),
  code: r.code,
  name: r.name,
  description: r.description ?? null,
  isSystem: r.isSystem,
  permissions: [...r.permissions],
  userCount,
  createdAt: r.createdAt,
  updatedAt: r.updatedAt,
});

const permissionView = (p) => ({ code: p.code, resource: p.resource, action: p.action, description: p.description });

module.exports = {
  fail, detail, notAllowedFields, mongooseDetails, isObjectId, isPlainBody, parsePaging, parseSort,
  escapeRegex, pageMeta, roleSummary, userView, roleView, permissionView,
};
