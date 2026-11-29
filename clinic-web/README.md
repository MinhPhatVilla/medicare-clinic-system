# AnTâm Clinic Frontend (`clinic-web`)

Giao diện Web SPA cho hệ thống phòng khám **AnTâm Clinic**, xây dựng bằng **HTML5, CSS3 (Design System Deep Teal `#0D6E6E` + Trắng ngà `#FAF8F5`) và JavaScript ES6 modular** không cần bước build.

Toàn bộ giao diện đã **gỡ bỏ hoàn toàn `MOCK_DATA` / `Dữ liệu demo`** và kết nối **100% REST API & SSE thật** với `clinic-api` (PostgreSQL Supabase / Docker).

## Khởi Chạy

1. Đảm bảo Backend `clinic-api` đang chạy tại `http://localhost:3000`.
2. Chạy server tĩnh của Frontend tại `http://127.0.0.1:5500`:
   ```bash
   cd clinic-web
   npm start
   ```
3. Mở trình duyệt tại **http://127.0.0.1:5500** *(không mở trực tiếp bằng `file://` vì chính sách CORS)*.

> Cấu hình `API_BASE` nằm trong [`js/api.js`](js/api.js). Backend cần cho phép origin `http://127.0.0.1:5500` trong `CORS_ORIGIN`.

## 7 Không Gian Làm Việc Thực Tế

- **Trang chủ công khai & Xác thực:** Hiển thị đội ngũ bác sĩ thật theo chuyên khoa từ API, đăng ký bệnh nhân, đăng nhập, tự động refresh token khi hết hạn, khôi phục phiên theo tab (`sessionStorage`) và đăng xuất thu hồi phiên trên server.
- **Bệnh nhân (`PATIENT`):** Đặt lịch 4 bước dùng lịch trống thật của bác sĩ, dời lịch, hủy lịch, phiếu khám điện tử có mã QR, cập nhật hồ sơ sức khỏe cá nhân, xem kết quả khám/đơn thuốc & tải hóa đơn PDF thật.
- **Lễ tân (`RECEPTIONIST`):** Tra cứu lịch hẹn hôm nay, check-in nhanh cấp STT thật, tiếp nhận bệnh nhân vãng lai (`walk-in`) và quản lý danh sách bệnh nhân.
- **Bác sĩ (`DOCTOR`):** Hàng đợi khám theo STT, tạo/quản lý ca trực tự chia slot, bắt đầu khám, lưu nháp sinh hiệu + BMI tự động lên server, chỉ định CLS, xem kết quả CLS có cảnh báo chỉ số bất thường, kê đơn thuốc theo danh mục & ICD-10, hoàn tất và khóa hồ sơ bệnh án.
- **Kỹ thuật viên CLS (`TECHNICIAN`):** Hàng đợi chỉ định cận lâm sàng & nhập chi tiết chỉ số đo lường, khoảng tham chiếu, kết luận.
- **Thu ngân (`CASHIER`):** Tra cứu hóa đơn, bảng kê chi tiết, thu trước CLS (`prepaidAmount`), áp BHYT/giảm giá, quyết toán (`CASH`, `VIET_QR`, `POS_CARD`), tải hóa đơn **PDF Unicode**, xem **bản in nhiệt 42 cột** và xác nhận xuất viện.
- **Dược sĩ Nhà thuốc (`PHARMACIST`):** Hàng đợi đơn thuốc đã thanh toán cập nhật **thời gian thực bằng SSE** (`/invoices/pharmacy/events`) và chuyển trạng thái phát thuốc tuần tự đến `DISPENSED` + xuất viện.
- **Quản trị / Quản lý (`ADMIN` / `MANAGER`):** Dashboard thống kê thật (doanh thu, lượt khám, hiệu suất bác sĩ, top 5 chẩn đoán, top thuốc) và quản trị danh mục Bác sĩ, Dịch vụ CLS, Kho thuốc.

## Cấu Trúc Tệp

| Tệp | Vai Trò |
| :--- | :--- |
| `index.html` | Điểm vào ứng dụng, favicon SVG AnTâm Clinic, thứ tự tải script |
| `server.cjs` | HTTP static server cục bộ (`127.0.0.1:5500`) với kiểm soát đường dẫn an toàn |
| `css/fonts.css` | Font `Be Vietnam Pro` lưu cục bộ (hoạt động không phụ thuộc CDN ngoài) |
| `css/style.css` | Design tokens Deep Teal `#0D6E6E`, bố cục responsive desktop/mobile, in phiếu |
| `js/api.js` | Tầng HTTP client tập trung: Bearer token, tự động refresh 401, tải PDF Blob, SSE stream |
| `js/auth.js` | Quản lý đăng ký, đăng nhập, khôi phục phiên, phân luồng 8 vai trò & đăng xuất |
| `js/app.js` | Trạng thái ứng dụng, router, điều phối toàn bộ hành động nghiệp vụ gọi API thật |
| `js/ui.js` | Logo SVG AnTâm Clinic, component dùng chung, escape XSS, quản lý focus & menu |
| `js/dialogs.js` | Hệ thống hộp thoại `<dialog>` chuẩn accessibility (Escape, focus trap, HTML validation) |
| `js/views.js` | Trang chủ công khai, đăng nhập/đăng ký, khung workspace & luồng Bệnh nhân |
| `js/clinical-views.js` | Hàng đợi Bác sĩ, lịch trực, phiếu khám EMR, CLS, đơn thuốc & màn hình Kỹ thuật viên CLS |
| `js/operations-views.js` | Màn hình Lễ tân, Thu ngân, Nhà thuốc SSE realtime & Dashboard/Danh mục Quản trị |
| `js/vendor/` | Thư viện cục bộ Lucide icons & `qrcode-generator` |

## Tài Nguyên & Bản Quyền

- **Logo AnTâm Clinic:** Biểu tượng chữ thập trái tim SVG thiết kế riêng cho dự án.
- **Ảnh tư vấn minh họa:** `assets/consultation.jpg` (Pexels License).
- **Font chữ:** Be Vietnam Pro (`assets/fonts/LICENSE`, SIL Open Font License).
- **Thư viện cục bộ:** Lucide (`js/vendor/LUCIDE-LICENSE`, ISC) và `qrcode-generator` (MIT).
