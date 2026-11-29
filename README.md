# AnTâm Clinic — Hệ Thống Quản Lý Đặt Lịch & Quy Trình Khám Bệnh

[![CI - AnTâm Clinic Monorepo](https://github.com/MinhPhatVilla/medicare-clinic-system/actions/workflows/ci.yml/badge.svg)](https://github.com/MinhPhatVilla/medicare-clinic-system/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Node.js](https://img.shields.io/badge/Node.js-20.x%20%7C%2022.x-339933?logo=node.js)](https://nodejs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178C6?logo=typescript)](https://www.typescriptlang.org/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16%20%7C%20Supabase-4169E1?logo=postgresql)](https://www.postgresql.org/)
[![Swagger OpenAPI](https://img.shields.io/badge/OpenAPI-3.0.3%20(84%20ops)-85EA2D?logo=swagger)](http://localhost:3000/api-docs)

> **Đồ án môn học:** Phân tích và Thiết kế Hệ thống Thông tin — Học viện Công nghệ Bưu chính Viễn thông (PTIT)  
> **Đề tài 41:** Hệ thống đặt lịch khám tại phòng khám (*Hồ sơ bệnh nhân, bác sĩ, lịch khám, phiếu khám, hóa đơn — Luồng đặt lịch, khám, chỉ định và thanh toán*)  
> **Giảng viên hướng dẫn:** Nguyễn Thị Bích Nguyên

---

## 1. Giới Thiệu Tổng Quan

**AnTâm Clinic** là hệ thống phần mềm quản lý toàn diện quy trình khám chữa bệnh ngoại trú tại phòng khám đa khoa, kết nối **100% API thật** với **PostgreSQL (Supabase / Docker)** — không dùng dữ liệu mô phỏng (`MOCK_DATA`). Hệ thống giải quyết trọn vẹn 4 luồng nghiệp vụ trọng tâm (**Đặt lịch → Tiếp nhận → Khám & Chỉ định/Kê đơn → Thanh toán, Phát thuốc & Xuất viện**) với đầy đủ **7 không gian làm việc theo vai trò**:

- **Bệnh nhân (`PATIENT`):** Xem đội ngũ bác sĩ thật theo chuyên khoa, đặt lịch khám 4 bước theo slot còn chỗ, dời lịch, hủy lịch, nhận phiếu khám điện tử có mã QR, quản lý hồ sơ sức khỏe cá nhân, xem kết quả khám/đơn thuốc và tải hóa đơn PDF Unicode.
- **Lễ tân (`RECEPTIONIST`):** Tra cứu lịch hẹn trong ngày theo mã phiếu/SĐT, check-in cấp số thứ tự (STT) tự động và khởi tạo phiếu khám chờ, tiếp nhận bệnh nhân vãng lai (`walk-in`), quản lý/tra cứu hồ sơ bệnh nhân.
- **Bác sĩ (`DOCTOR`):** Hàng đợi khám theo STT, mở/quản lý ca trực tự chia slot (`30 phút`), bắt đầu khám, lưu nháp sinh hiệu + tự tính BMI lên DB, chỉ định cận lâm sàng (CLS) từ danh mục niêm yết, xem kết quả CLS có cảnh báo chỉ số bất thường, kê đơn thuốc liều 4 buổi kèm mã ICD-10, hoàn tất & khóa hồ sơ bệnh án (`isLocked`).
- **Kỹ thuật viên CLS (`TECHNICIAN`):** Theo dõi hàng đợi chỉ định xét nghiệm/CĐHA ưu tiên ca đã thu phí, nhập chỉ số đo lường, khoảng tham chiếu và kết luận.
- **Thu ngân (`CASHIER`):** Tra cứu hóa đơn, thu trước phí CLS (`prepaidAmount`), áp BHYT/giảm giá, quyết toán (`CASH`, `VIET_QR`, `POS_CARD`) chống thu trùng, xuất hóa đơn **PDF tiếng Việt Unicode** & **bản in nhiệt 42 ký tự**, xác nhận xuất viện (`discharge`).
- **Dược sĩ Nhà thuốc (`PHARMACIST`):** Theo dõi hàng đợi đơn thuốc đã thanh toán cập nhật **thời gian thực qua SSE** (`/api/v1/invoices/pharmacy/events`) và xử lý quy trình phát thuốc tuần tự (`READY_TO_PREPARE → PREPARING → READY_TO_DISPENSE → DISPENSED`).
- **Quản trị / Quản lý (`ADMIN` / `MANAGER`):** Bảng điều khiển thống kê từ giao dịch thật (doanh thu, lượt khám, hiệu suất bác sĩ, top 5 chẩn đoán ICD-10, top thuốc đã phát) và quản trị danh mục Bác sĩ, Dịch vụ CLS, Kho thuốc.

---

## 2. Cấu Trúc Dự Án

```plaintext
medicare-clinic-system/
├── .github/workflows/ci.yml                 # GitHub Actions CI (Lint & Build clinic-api)
├── clinic-api/                              # Backend REST API (Express + TypeScript + TypeORM + Zod)
│   ├── docs/
│   │   ├── invoices.md                      # Đặc tả quyết toán, nhà thuốc SSE, xuất viện & in PDF/nhiệt
│   │   └── supabase.md                      # Hướng dẫn kết nối PostgreSQL Supabase (Session Pooler + TLS)
│   ├── scripts/check-database.cjs           # Kiểm tra kết nối DB an toàn (SELECT 1)
│   ├── src/
│   │   ├── config/                          # env.ts (Zod), database.ts, openapi.ts (84 operations), swagger.ts
│   │   ├── exceptions/                      # AppError, GlobalErrorHandler
│   │   ├── middlewares/                     # auth (JWT + token_version), roleGuard, recordAccess, validate
│   │   ├── migrations/                      # 4 TypeORM Migrations (Schema, Payment, Reporting, TokenVersion)
│   │   ├── models/                          # 12 TypeORM Entities khớp chuẩn ERD
│   │   ├── modules/                         # 10 modules: auth, patients, doctors, appointments, reception,
│   │   │                                    # examinations, service-orders, prescriptions, invoices, dashboard
│   │   ├── seeds/seed.ts                    # Seed idempotent: 13 tài khoản, 6 bác sĩ, 384+ slot, 12 CLS, 8 thuốc
│   │   └── utils/                           # ApiResponse, pagination, phone, transformers, validation
│   ├── tests/                               # 55/55 tests (embedded-postgres): system, invoices, admin-catalog, security
│   └── .env.example
├── clinic-web/                              # Frontend SPA thuần (HTML5 + CSS3 Deep Teal + JS ES6 modular)
│   ├── assets/                              # Ảnh tư vấn & font Be Vietnam Pro cục bộ
│   ├── css/                                 # fonts.css, style.css (Design System AnTâm Clinic)
│   ├── js/                                  # api.js, auth.js, app.js, ui.js, dialogs.js,
│   │                                        # views.js, clinical-views.js, operations-views.js, vendor/
│   ├── tests/                               # Bộ kiểm thử Playwright & Accessibility
│   ├── index.html
│   └── server.cjs                           # Static server cục bộ tại http://127.0.0.1:5500
├── docs/
│   ├── architecture.md                      # Tổng quan kiến trúc hệ thống
│   └── diagrams/                            # 9 sơ đồ UML 2.x & ERD (Visual Paradigm Online) + 10 ảnh chụp thực tế
├── infrastructure/docker/                   # Docker Compose & init.sql cho PostgreSQL 16 cục bộ
├── Bao_Cao_Do_An_AnTam_Clinic_DeTai41.docx  # Báo cáo đồ án chính thức (54 trang, chuẩn mẫu PTIT)
├── docker-compose.yml                       # Khởi chạy PostgreSQL 16 + pgAdmin 4 cục bộ
├── LICENSE                                  # MIT License
└── package.json                             # Root scripts
```

---

## 3. Bộ Sơ Đồ Thiết Kế & Báo Cáo Đồ Án

- **Báo cáo chính thức (54 trang, chuẩn mẫu PTIT):** [`Bao_Cao_Do_An_AnTam_Clinic_DeTai41.docx`](Bao_Cao_Do_An_AnTam_Clinic_DeTai41.docx)
- **9 sơ đồ UML 2.x & ERD** dựng trên **Visual Paradigm Online** tại [`docs/diagrams/`](docs/diagrams/):
  1. `01_use_case_tong_quat.png` — Sơ đồ Use Case tổng quát (đủ tác nhân & `<<include>>` / `<<extend>>`)
  2. `02_state_appointment.png` — Sơ đồ Trạng thái Lịch hẹn (`Appointment`)
  3. `03_state_invoice.png` — Sơ đồ Trạng thái Hóa đơn (`Invoice`)
  4. `04_sequence_dat_lich.png` — Sơ đồ Tuần tự Đặt lịch
  5. `05_sequence_kham_cls_thanh_toan.png` — Sơ đồ Tuần tự Khám, Chỉ định & Thanh toán
  6. `06_activity_dat_lich.png` — Sơ đồ Hoạt động Đặt lịch
  7. `07_activity_kham_cls_thanh_toan.png` — Sơ đồ Hoạt động Khám, Chỉ định & Thanh toán
  8. `08_class_diagram_12_lop.png` — Sơ đồ Lớp (12 lớp chuẩn UML 3 ngăn)
  9. `09_erd_crows_foot_12_bang.png` — Sơ đồ ERD Crow's Foot (12 bảng PostgreSQL)
- **Ảnh chụp màn hình thực tế 7 vai trò:** [`docs/diagrams/screenshots/`](docs/diagrams/screenshots/)

---

## 4. Yêu Cầu Môi Trường

- **Node.js:** `20.x` hoặc `22.x LTS` (khuyến nghị `22.13+` để chạy đủ bộ test PDF)
- **NPM:** `10.x` trở lên
- **PostgreSQL:** Kết nối **Supabase Cloud** (xem [`clinic-api/docs/supabase.md`](clinic-api/docs/supabase.md)) hoặc **Docker Desktop** để chạy PostgreSQL 16 cục bộ

---

## 5. Hướng Dẫn Cài Đặt & Khởi Chạy

### Bước 1: Clone dự án
```bash
git clone https://github.com/MinhPhatVilla/medicare-clinic-system.git
cd medicare-clinic-system
```

### Bước 2: Cấu hình Cơ sở dữ liệu & Biến môi trường
- **Cách 1 — Dùng PostgreSQL cục bộ (Docker):**
  ```bash
  docker compose up -d
  cd clinic-api
  cp .env.example .env
  ```
- **Cách 2 — Dùng Supabase Cloud chung của nhóm:**
  - Tạo `clinic-api/.env` dựa theo [`clinic-api/docs/supabase.md`](clinic-api/docs/supabase.md) (điền thông số Session Pooler & chứng chỉ CA, không commit `.env`).

### Bước 3: Cài đặt, Build, Migration & Khởi chạy Backend (`clinic-api`)
```bash
cd clinic-api
npm install
npm run build

# Chỉ cần chạy migration & seed khi khởi tạo DB mới (Supabase của nhóm đã có sẵn)
npm run db:check
npm run migration:run
npm run seed

# Khởi chạy Backend API
npm start
```
- **Backend API:** `http://localhost:3000/api/v1`
- **Health Check:** `http://localhost:3000/health`
- **Swagger OpenAPI Docs (84 operations):** `http://localhost:3000/api-docs`

### Bước 4: Khởi chạy Frontend (`clinic-web`)
Mở một terminal mới tại thư mục gốc:
```bash
cd clinic-web
npm start
```
- **Web AnTâm Clinic:** `http://127.0.0.1:5500` *(mở qua HTTP server, không mở trực tiếp bằng `file://` để bảo đảm CORS)*

---

## 6. Tài Khoản Test Mẫu (Seed Data)

| Vai trò | Email | Mật khẩu | Ghi chú |
| :--- | :--- | :--- | :--- |
| **Bệnh nhân** | `patient@medicare.vn` | `Patient@123` | Bệnh Nhân Phạm Tuấn (`BN-202412-0001`) |
| **Lễ tân** | `receptionist@medicare.vn` | `Recept@123` | Tiếp Tân Trần Thu |
| **Bác sĩ (6 chuyên khoa)** | `doctor.nguyen@medicare.vn` *(và `.le`, `.pham`, `.tran`, `.vo`, `.hoang`)* | `Doctor@123` | Đa khoa, Tim mạch, Nhi khoa, Xương khớp, Da liễu, Tai mũi họng |
| **Kỹ thuật viên CLS** | `technician@medicare.vn` | `Tech@123` | Nhập kết quả xét nghiệm / CĐHA |
| **Thu ngân** | `cashier@medicare.vn` | `Cashier@123` | Thu CLS, quyết toán, xuất PDF/nhiệt |
| **Dược sĩ Nhà thuốc** | `pharmacist@medicare.vn` | `Pharma@123` | Hàng đợi SSE realtime & phát thuốc |
| **Quản trị viên** | `admin@medicare.vn` | `Admin@123` | Toàn quyền + Dashboard + Quản lý danh mục |
| **Quản lý** | `manager@medicare.vn` | `Manager@123` | Xem báo cáo thống kê Dashboard |

---

## 7. Kiểm Thử Chất Lượng

```bash
# Kiểm thử tự động Backend (55/55 tests trên embedded-postgres độc lập)
cd clinic-api
npm test
```

- **Backend (`clinic-api`):** `55/55` test tích hợp & bảo mật PASS (gồm `system.test.cjs`, `invoices.test.cjs`, `admin-catalog.test.cjs`, `security-edge-cases.test.cjs`).
- **Frontend (`clinic-web`):** Đã kiểm thử E2E trọn luồng 7 vai trò (`120` kịch bản: chức năng cơ bản, trường hợp biên, liên hoàn đa vai trò & kiểm thử bảo mật, 0 lỗi console/API).

---

## 8. Nhóm Thực Hiện (PTIT)

| STT | Họ và Tên | MSSV | Lớp | Vai Trò & Phạm Vi Chính |
| :-: | :--- | :--- | :--- | :--- |
| 1 | **Ngô Minh Phát** *(Trưởng nhóm)* | `N23DCCN044` | `D23CQCN01-N` | Phân tích hệ thống (Use Case, Class, ERD), thiết kế CSDL & Migrations, Auth/RBAC, hồ sơ Bệnh nhân, Bác sĩ/Lịch trực, Dashboard thống kê & tích hợp Supabase. |
| 2 | **Nguyễn Văn Phúc Hiệp** | `N23DCAT024` | `D23CQAT01-N` | Phân tích Activity/Sequence đặt lịch, API Đặt/Dời/Hủy lịch & Tiếp nhận (Check-in STT, Walk-in), giao diện Bệnh nhân & Lễ tân. |
| 3 | **Nguyễn Đức Ý** | `N22DCCN199` | `D22CQCNPM02-N` | Phân tích Activity/Sequence khám–chỉ định–thanh toán, API Phiếu khám, CLS, Kê đơn ICD-10, Hóa đơn/PDF/Nhà thuốc SSE, giao diện Bác sĩ, KTV, Thu ngân & Dược sĩ. |

---

## 9. Giấy Phép

Dự án được phát hành theo giấy phép **[MIT License](LICENSE)**, phục vụ mục đích học tập và nghiên cứu. Toàn bộ dữ liệu mẫu là dữ liệu giả lập.
