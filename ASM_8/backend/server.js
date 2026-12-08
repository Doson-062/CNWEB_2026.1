require("dotenv").config({ quiet: true });
const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const { fail, mongooseDetails } = require("./utils/http");

const app = express();
app.disable("x-powered-by");
app.set("trust proxy", 1); // chạy sau proxy của Vercel -> req.ip là IP thật của client

// CORS: chỉ cho phép origin trong danh sách trắng
const allowed = (process.env.CORS_ORIGINS || "").split(",").map((s) => s.trim()).filter(Boolean);
app.use(cors({
  origin: (origin, cb) => cb(null, !origin || allowed.includes(origin)),
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
  allowedHeaders: ["Authorization", "Content-Type"],
  exposedHeaders: ["Location", "Retry-After"],
  maxAge: 600,
}));
app.use(express.json({ limit: "100kb" }));

// Kết nối MongoDB một lần cho mỗi instance; trên Vercel (serverless) kết nối khi có request đầu tiên
let connecting = null;
async function connectDb() {
  connecting ??= mongoose.connect(process.env.MONGODB_URI);
  try {
    await connecting;
  } catch (err) {
    connecting = null; // lần sau thử kết nối lại
    throw err;
  }
}
app.use(async (req, res, next) => {
  await connectDb();
  next();
});

app.use("/api/v1", require("./routes/auth"));
app.use("/api/v1/users", require("./routes/users"));
app.use("/api/v1/roles", require("./routes/roles"));
app.use("/api/v1/permissions", require("./routes/permissions"));

app.use((req, res) => fail(res, 404, "ENDPOINT_NOT_FOUND", `Không có endpoint ${req.method} ${req.path}.`));

// Error handler chung: không trả stack trace ra ngoài
app.use((err, req, res, next) => {
  if (err.type === "entity.parse.failed") return fail(res, 400, "MALFORMED_JSON", "Body không phải JSON hợp lệ.");
  if (err.type === "entity.too.large") return fail(res, 413, "PAYLOAD_TOO_LARGE", "Body quá lớn.");
  if (err.name === "ValidationError") return fail(res, 400, "VALIDATION_ERROR", "Dữ liệu đầu vào không hợp lệ.", mongooseDetails(err));
  if (err.code === 11000) {
    const key = Object.keys(err.keyPattern || {})[0];
    if (key === "email") return fail(res, 409, "EMAIL_ALREADY_EXISTS", "Email đã được sử dụng.");
    if (key === "code") return fail(res, 409, "ROLE_CODE_EXISTS", "Mã vai trò đã tồn tại.");
    return fail(res, 409, "CONFLICT", "Dữ liệu bị trùng.");
  }
  console.error(err);
  fail(res, 500, "INTERNAL_ERROR", "Đã có lỗi phía server. Vui lòng thử lại sau.");
});

module.exports = app; // Vercel dùng app được export

// Chạy ở máy local: node server.js
if (require.main === module) {
  const PORT = Number(process.env.PORT || 3001);
  (async () => {
    try {
      await connectDb();
      console.log("Connected to MongoDB");
      app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));
    } catch (err) {
      console.error("MongoDB Error:", err.message);
      process.exit(1);
    }
  })();
}
