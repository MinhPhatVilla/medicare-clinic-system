# AnTâm Clinic API (`clinic-api`)

Backend RESTful API cho **Hệ thống Quản lý Đặt lịch & Quy trình Khám bệnh AnTâm Clinic** (Đề tài 41 — PT&TKHTTT, PTIT).

## Tech Stack

| Công nghệ | Phiên bản | Mục đích |
| :--- | :--- | :--- |
| Node.js | 20 / 22 LTS | Runtime |
| Express | v4 | HTTP Framework |
| TypeScript | v5 | Type Safety |
| TypeORM | v0.3 | ORM & Migrations cho PostgreSQL |
| PostgreSQL | 16 / Supabase | Cơ sở dữ liệu quan hệ (12 bảng, 4 migrations) |
| JWT + bcrypt | - | Xác thực, xoay vòng Refresh Token & thu hồi phiên (`token_version`) |
| Zod | v3 | Input Validation & tự sinh schema OpenAPI 3.0.3 |
| PDFKit + DejaVuSans | - | Xuất hóa đơn PDF tiếng Việt Unicode & bản in nhiệt 42 cột |
| Winston + Morgan | v3 | Structured Logging |
| Swagger UI | v5 | Tài liệu API tự sinh tại `/api-docs` (84 operations) |

## Kiến Trúc Thư Mục

```plaintext
src/
├── config/          # env.ts (Zod), database.ts, openapi.ts, openapi.examples.ts, swagger.ts
├── exceptions/      # AppError, globalErrorHandler
├── middlewares/     # authMiddleware (JWT + token_version), roleGuard, recordAccess, validate, logger
├── migrations/      # 4 migrations: InitialSchema, InvoicePaymentWorkflow, ReportingIndexes, UserTokenVersion
├── models/          # 12 TypeORM Entities (User, Patient, Doctor, DoctorSchedule, Appointment,
│                    # Examination, MedicalService, ServiceOrder, Medicine, Prescription,
│                    # PrescriptionDetail, Invoice)
├── modules/
│   ├── auth/            # Đăng ký bệnh nhân, đăng nhập, refresh rotation, đổi mật khẩu, logout
│   ├── patients/        # CRUD hồ sơ bệnh nhân, chuẩn hóa SĐT, tra cứu nhanh (lookup)
│   ├── doctors/         # Danh sách bác sĩ, tạo/sửa bác sĩ, chia ca trực theo slot, chống trùng lịch/phòng
│   ├── appointments/    # Đặt/dời/hủy lịch với Pessimistic Lock chống race condition & deadlock
│   ├── reception/       # Tra cứu lịch hôm nay, check-in cấp STT tự động, tiếp nhận vãng lai (walk-in)
│   ├── examinations/    # Hàng đợi bác sĩ, bắt đầu khám, lưu nháp sinh hiệu/BMI, hoàn tất khám
│   ├── service-orders/  # Danh mục CLS (CRUD), bác sĩ chỉ định, thu trước CLS, hàng đợi KTV & trả kết quả
│   ├── prescriptions/   # Danh mục thuốc (CRUD), tra cứu ICD-10, kê đơn 4 buổi, khóa bệnh án
│   ├── invoices/        # Lập/tra cứu hóa đơn, quyết toán (CASH/VIET_QR/POS_CARD), PDF/in nhiệt,
│   │                    # hàng đợi Nhà thuốc + SSE realtime (/pharmacy/events), xuất viện (/discharge)
│   └── dashboard/       # 6 API báo cáo quản trị chạy trên transaction REPEATABLE READ (READ ONLY)
├── seeds/           # seed.ts (13 tài khoản, 6 bác sĩ, 384+ slot 8 ngày, 12 CLS, 8 thuốc)
└── utils/           # ApiResponse, pagination, phone.util, transformers, validation
```

## Phân Quyền (8 Vai Trò)

- `PATIENT` — Xem bác sĩ/lịch trống, đặt/dời/hủy lịch cá nhân, xem hồ sơ/kết quả khám & tải hóa đơn PDF của mình.
- `RECEPTIONIST` — Tra cứu lịch hẹn, check-in cấp STT, tiếp nhận vãng lai, quản lý bệnh nhân, hỗ trợ thu ngân.
- `DOCTOR` — Quản lý lịch trực cá nhân, xem hàng đợi khám, khám/lưu nháp, chỉ định CLS, kê đơn, hoàn tất & khóa bệnh án.
- `TECHNICIAN` — Xem hàng đợi chỉ định CLS, nhập chỉ số đo lường & kết luận xét nghiệm/CĐHA.
- `CASHIER` — Thu phí CLS, áp BHYT/giảm giá, quyết toán hóa đơn, xuất PDF/in nhiệt, xác nhận xuất viện.
- `PHARMACIST` — Theo dõi hàng đợi Nhà thuốc (SSE realtime), chuẩn bị & phát thuốc tuần tự, xác nhận xuất viện.
- `MANAGER` — Xem toàn bộ 6 báo cáo thống kê Dashboard.
- `ADMIN` — Toàn quyền vận hành, quản trị danh mục Bác sĩ, Dịch vụ CLS, Kho thuốc và Báo cáo.

## Cài Đặt & Chạy Local

```bash
cd clinic-api
npm install
cp .env.example .env   # Hoặc cấu hình Supabase theo docs/supabase.md
npm run build
npm run db:check
npm run migration:run
npm run seed
npm start
```

- **Base URL:** `http://localhost:3000/api/v1`
- **Swagger Docs:** `http://localhost:3000/api-docs`
- **Health Check:** `http://localhost:3000/health`

## Scripts & Kiểm Thử

```bash
npm run dev           # Chạy development với hot-reload
npm run build         # Biên dịch TypeScript → dist/
npm start             # Chạy production build (node dist/server.js)
npm run db:check      # Kiểm tra kết nối DB (SELECT 1)
npm run migration:run # Áp dụng migrations (yêu cầu DB_SYNCHRONIZE=false)
npm run seed          # Nạp dữ liệu mẫu idempotent
npm test              # Chạy toàn bộ 55/55 tests trên embedded-postgres độc lập
npm run lint          # Kiểm tra ESLint
```

Xem thêm tài liệu chi tiết tại [`docs/invoices.md`](docs/invoices.md) và [`docs/supabase.md`](docs/supabase.md).
