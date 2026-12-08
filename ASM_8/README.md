# ASM 8 – Fullstack RBAC (IT4409)

Đỗ Thanh Sơn – 20235413

Ứng dụng quản lý người dùng và phân quyền theo vai trò (RBAC): Backend Node.js/Express 5 + MongoDB (Mongoose), Frontend React (CDN) + Axios trong một file `index.html`.

| Thành phần | Đường dẫn |
|---|---|
| Frontend (Vercel) | https://cnweb-2026-1.vercel.app/ASM_8/ |
| Backend (Vercel) | https://rbac-20235413.vercel.app/api/v1 |
| Postman collection | `postman/IT4409_RBAC_T01-T24.postman_collection.json` |

## Cấu trúc

```
ASM_8/
├── index.html                 chuyển hướng tới frontend/
├── frontend/index.html        React + Axios (CDN)
├── backend/
│   ├── server.js              CORS, routes, error handler
│   ├── seed.js                dữ liệu mẫu
│   ├── models/                Permission, Role, User
│   ├── middleware/auth.js     authenticate, requirePermission
│   ├── routes/                auth, users, roles, permissions
│   └── utils/                 http.js (lỗi, phân trang, view), rbac.js (BR-02, BR-04)
└── postman/                   T01–T24
```

## Chạy ở máy local

```bash
cd backend
npm install
cp .env.example .env      # điền MONGODB_URI, JWT_SECRET
npm run seed              # XÓA dữ liệu cũ rồi tạo lại
npm start                 # http://localhost:3001/api/v1
```

Frontend: mở `frontend/index.html` bằng VS Code Live Server (`http://127.0.0.1:5500`), không mở bằng `file://`.

Kiểm thử: import collection trong `postman/` vào Postman → Run collection (biến `baseUrl` mặc định là localhost).

## Tài khoản kiểm tra

| Vai trò | Email | Mật khẩu |
|---|---|---|
| super-admin | gv.admin@it4409.dev | GvAdmin@2026 |
| user-manager | gv.manager@it4409.dev | GvManager@2026 |
| auditor | gv.auditor@it4409.dev | GvAuditor@2026 |
| member | gv.member@it4409.dev | GvMember@2026 |

## Phần mở rộng

- Giới hạn đăng nhập sai: 5 lần sai / 15 phút theo IP + email → `429 TOO_MANY_ATTEMPTS` kèm header `Retry-After`.
- Triển khai online: Frontend trên Vercel, Backend là project Vercel riêng (thư mục backend), CSDL MongoDB Atlas.
