const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const { authenticate } = require("../middleware/auth");
const { fail, detail, userView } = require("../utils/http");

const router = express.Router();
const ACCESS_TTL = Number(process.env.ACCESS_TOKEN_TTL || 3600);

// Mở rộng: giới hạn đăng nhập sai -> 429. Đếm theo IP + email trong cửa sổ 15 phút.
// ponytail: lưu trong RAM của 1 process, restart là mất; nhiều instance thì chuyển sang Redis
const MAX_FAILS = 5;
const WINDOW_MS = 15 * 60 * 1000;
const fails = new Map(); // key -> { count, resetAt }

function tooManyFails(key) {
  const f = fails.get(key);
  if (f && f.resetAt < Date.now()) fails.delete(key);
  const cur = fails.get(key);
  return cur && cur.count >= MAX_FAILS ? Math.ceil((cur.resetAt - Date.now()) / 1000) : 0;
}
function recordFail(key) {
  const f = fails.get(key) || { count: 0, resetAt: Date.now() + WINDOW_MS };
  f.count += 1;
  fails.set(key, f);
}

router.post("/auth/tokens", async (req, res) => {
  const { grantType, email, password } = req.body || {};
  const details = [];
  if (grantType !== "password") details.push(detail("grantType", "UNSUPPORTED", "grantType phải là 'password'."));
  if (!email || typeof email !== "string") details.push(detail("email", "REQUIRED", "Thiếu email."));
  if (!password || typeof password !== "string") details.push(detail("password", "REQUIRED", "Thiếu mật khẩu."));
  if (details.length) return fail(res, 400, "VALIDATION_ERROR", "Dữ liệu đầu vào không hợp lệ.", details);

  const normEmail = email.trim().toLowerCase();
  const key = `${req.ip}|${normEmail}`;
  const retryAfter = tooManyFails(key);
  if (retryAfter) {
    res.set("Retry-After", String(retryAfter));
    return fail(res, 429, "TOO_MANY_ATTEMPTS", `Đăng nhập sai quá nhiều lần. Thử lại sau ${retryAfter} giây.`);
  }

  const user = await User.findOne({ email: normEmail, status: { $ne: "deleted" } }).select("+passwordHash");
  const ok = user && (await bcrypt.compare(password, user.passwordHash));
  if (!ok) {
    recordFail(key);
    return fail(res, 401, "INVALID_CREDENTIALS", "Email hoặc mật khẩu không đúng.");
  }
  fails.delete(key);
  // Chỉ báo "bị khóa" khi đã đúng mật khẩu: người lạ không dò được tài khoản nào đang bị khóa
  if (user.status === "locked") return fail(res, 403, "ACCOUNT_LOCKED", "Tài khoản đã bị khóa. Liên hệ quản trị viên.");

  user.lastLoginAt = new Date();
  await user.save();

  const accessToken = jwt.sign({ sub: String(user._id) }, process.env.JWT_SECRET, { expiresIn: ACCESS_TTL, algorithm: "HS256" });
  res.set("Cache-Control", "no-store");
  res.json({ tokenType: "Bearer", accessToken, expiresIn: ACCESS_TTL });
});

router.get("/me", authenticate, (req, res) => {
  res.json({ ...userView(req.user), permissions: [...req.permissions].sort() });
});

module.exports = router;
