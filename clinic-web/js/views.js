/* Public website, Auth screens, 7-role Workspace Shell & Patient views (100% real API state). */
import { getClinicToday } from './api.js';
import { ROLE_LABELS } from './auth.js';
import {
  actionButton,
  badge,
  brand,
  doctorAvatar,
  emptyState,
  escapeHtml,
  formatDate,
  formatTime,
  genderLabel,
  icon,
  iconButton,
  initialsOf,
  money,
  pageHeader,
  paginationBar,
  specialtyIconFor,
  stat,
  statusBadge,
  summaryLine,
} from './ui.js';

function getUniqueSpecialties(doctors) {
  const counts = new Map();
  for (const d of doctors || []) {
    if (!d?.specialty) continue;
    counts.set(d.specialty, (counts.get(d.specialty) || 0) + 1);
  }
  return Array.from(counts.entries()).map(([name, count]) => ({ name, count }));
}

export function renderLanding(state) {
  const doctors = state.publicDoctors || [];
  const specialties = getUniqueSpecialties(doctors);
  const loading = state.loading.landing;
  const loadError = state.errors.landing;

  return /* HTML */ `<div class="public-site">
    <div class="contact-strip">
      <div class="container">
        <span>${icon('map-pin')} Lã Xuân Oai, TP Thủ Đức</span>
        <span>${icon('clock-3')} Mở cửa: 07:30 – 20:00 (Thứ 2 – Chủ nhật)</span>
        <a href="tel:19006868">${icon('phone')} Gọi đặt lịch: <strong>1900 6868</strong></a>
      </div>
    </div>
    <header class="site-header" id="navbar">
      <div class="container nav-inner">
        ${brand()}
        <nav class="public-nav" id="publicNav" aria-label="Điều hướng chính">
          <a href="#specialties" data-action="close-nav">Chuyên khoa</a>
          <a href="#doctors" data-action="close-nav">Bác sĩ</a>
          <a href="#workflow" data-action="close-nav">Cách đặt lịch</a>
          <a href="#contact" data-action="close-nav">Liên hệ</a>
        </nav>
        <div class="nav-actions">
          ${
            state.currentUser
              ? actionButton('Không gian làm việc', 'open-workspace-or-appointments', {
                  iconName: 'layout-dashboard',
                  variant: 'primary nav-appointment',
                })
              : `${actionButton('Đăng nhập', 'navigate', {
                  iconName: 'log-in',
                  variant: 'secondary nav-login',
                  data: { view: 'login' },
                })}
                ${actionButton('Đặt lịch ngay', 'quick-start-booking', {
                  iconName: 'calendar-plus',
                  variant: 'primary nav-book-now',
                })}`
          }
          <button
            type="button"
            id="publicMenuButton"
            class="icon-btn menu-toggle"
            aria-label="Mở menu"
            aria-controls="publicNav"
            aria-expanded="false"
            data-action="toggle-public-menu"
          >
            ${icon('menu')}
          </button>
        </div>
      </div>
    </header>
    <main id="main-content">
      <section class="hero">
        <img
          class="hero-photo"
          src="assets/consultation.jpg?v=vn"
          alt="Bác sĩ AnTâm Clinic tư vấn sức khỏe cho bệnh nhân"
          width="1920"
          height="1280"
          fetchpriority="high"
        />
        <div class="hero-scrim"></div>
        <div class="container hero-inner">
          <div class="hero-copy">
            <p class="eyebrow">PHÒNG KHÁM ĐA KHOA ANTÂM CLINIC</p>
            <h1>Đặt lịch khám bệnh</h1>
            <p class="hero-subtitle">
              An tâm chăm sóc. Chủ động mỗi ngày.
            </p>
            <p class="hero-description">
              Chọn bác sĩ và giờ khám phù hợp chỉ trong 1 phút.
            </p>
            <div class="hero-actions">
              ${actionButton('Đặt lịch khám ngay', 'quick-start-booking', {
                iconName: 'calendar-plus',
                variant: 'primary large',
              })}
              <a class="btn btn-secondary large" href="#doctors">
                ${icon('stethoscope')}<span>Xem đội ngũ bác sĩ</span>
              </a>
            </div>
            <p class="hero-note">${icon('check-circle-2')} Nhận phiếu khám điện tử có mã QR ngay sau khi đặt</p>
          </div>
        </div>
      </section>

      <section class="care-strip" aria-label="Thông tin khám bệnh">
        <div class="container care-grid">
          <div>
            ${icon('stethoscope')}
            <span>
              <strong>${specialties.length || 0} chuyên khoa</strong>
              <small>${doctors.length || 0} bác sĩ đang tiếp nhận khám</small>
            </span>
          </div>
          <div>
            ${icon('calendar-check')}
            <span>
              <strong>Giờ khám thực tế</strong>
              <small>Chọn trực tiếp khung giờ còn trống</small>
            </span>
          </div>
          <div>
            ${icon('clipboard-list')}
            <span>
              <strong>Hồ sơ &amp; Đơn thuốc</strong>
              <small>Xem kết quả khám và in hóa đơn PDF</small>
            </span>
          </div>
        </div>
      </section>

      <section class="public-section" id="specialties">
        <div class="container">
          <div class="section-heading">
            <div>
              <p class="eyebrow">CHUYÊN KHOA KHÁM BỆNH</p>
              <h2>Bạn cần khám chuyên khoa nào?</h2>
            </div>
            <p class="muted">Bấm vào chuyên khoa để đặt lịch ngay.</p>
          </div>
          ${
            loading && specialties.length === 0
              ? `<p class="muted">Đang tải danh sách chuyên khoa...</p>`
              : loadError && specialties.length === 0
                ? `<div class="alert alert-warning">${icon('triangle-alert')}<span>${escapeHtml(loadError)}</span></div>`
                : specialties.length
                  ? `<div class="specialties-grid">
                      ${specialties
                        .map(
                          s => `<button
                            type="button"
                            class="specialty-tile"
                            data-action="quick-book-specialty"
                            data-specialty="${escapeHtml(s.name)}"
                          >
                            <span class="specialty-icon">${icon(specialtyIconFor(s.name))}</span>
                            <span>
                              <strong>${escapeHtml(s.name)}</strong>
                              <small>${s.count} bác sĩ phụ trách</small>
                            </span>
                            ${icon('arrow-up-right')}
                          </button>`,
                        )
                        .join('')}
                    </div>`
                  : emptyState('stethoscope', 'Chưa có chuyên khoa', 'Dữ liệu bác sĩ đang được cập nhật.')
          }
        </div>
      </section>

      <section class="public-section doctors-section" id="doctors">
        <div class="container">
          <div class="section-heading">
            <div>
              <p class="eyebrow">ĐỘI NGŨ BÁC SĨ</p>
              <h2>Bác sĩ tận tâm, giàu kinh nghiệm</h2>
            </div>
            <p class="muted">Chọn bác sĩ phù hợp để xem giờ khám trống.</p>
          </div>
          ${
            doctors.length
              ? `<div class="doctors-grid">
                  ${doctors
                    .map(d => {
                      const name = d.fullName || d.user?.fullName || 'Bác sĩ';
                      return `<article class="doctor-profile">
                        <div class="doctor-profile-top">
                          ${doctorAvatar(d)}
                          ${badge(d.specialty || 'Đa khoa', 'info')}
                        </div>
                        <h3>${escapeHtml(name)}</h3>
                        <p class="doctor-meta">${escapeHtml(d.qualification || 'Bác sĩ chuyên khoa')}${d.roomNumber ? ` · ${escapeHtml(/^phòng/i.test(String(d.roomNumber).trim()) ? d.roomNumber : `Phòng ${d.roomNumber}`)}` : ''}</p>
                        <div class="doctor-facts">
                          <span class="doctor-experience">
                            ${icon('badge-check')} ${Number(d.experienceYears || 0)} năm kinh nghiệm
                          </span>
                          <span class="doctor-fee">Phí khám: <strong>${escapeHtml(money(d.consultationFee || 0))}</strong></span>
                        </div>
                        ${actionButton('Đặt khám', 'quick-book-doctor', {
                          iconName: 'calendar-plus',
                          variant: 'secondary',
                          data: { id: d.id },
                        })}
                      </article>`;
                    })
                    .join('')}
                </div>`
              : emptyState('users', 'Chưa có danh sách bác sĩ', loadError || 'Vui lòng kiểm tra kết nối máy chủ.')
          }
        </div>
      </section>

      <section class="public-section" id="workflow">
        <div class="container">
          <div class="section-heading">
            <div>
              <p class="eyebrow">CÁCH ĐẶT LỊCH</p>
              <h2>4 bước đặt khám đơn giản</h2>
            </div>
          </div>
          <ol class="journey">
            ${[
              ['stethoscope', 'Chọn chuyên khoa', 'Chọn đúng khoa bạn muốn khám.'],
              ['user-round-check', 'Chọn bác sĩ', 'Xem kinh nghiệm và phí khám niêm yết.'],
              ['calendar-days', 'Chọn ngày & giờ', 'Chọn khung giờ còn trống phù hợp.'],
              ['clipboard-check', 'Nhận phiếu khám', 'Nhận mã hẹn QR để tiếp nhận nhanh.'],
            ]
              .map(
                ([i, title, text], n) =>
                  `<li><span class="journey-number">Bước 0${n + 1}</span>${icon(i)}<h3>${title}</h3><p class="journey-text">${text}</p></li>`,
              )
              .join('')}
          </ol>
        </div>
      </section>

      <section class="contact-section" id="features">
        <div class="container contact-content" id="contact">
          <div>
            <p class="eyebrow">HỖ TRỢ ĐẶT LỊCH QUA ĐIỆN THOẠI</p>
            <h2>Cần nhân viên hỗ trợ đặt khám?</h2>
            <p class="contact-desc">Gọi trực tiếp tổng đài AnTâm Clinic để được hướng dẫn nhanh.</p>
          </div>
          <a class="btn btn-primary large hotline-btn" href="tel:19006868">${icon('phone')} 1900 6868</a>
          <div class="contact-hours">
            <strong>07:30 – 20:00</strong><span>Mở cửa Thứ 2 đến Chủ nhật</span>
          </div>
        </div>
      </section>
    </main>

    <footer class="site-footer">
      <div class="container footer-main">
        ${brand()}
        <p>Lã Xuân Oai, TP Thủ Đức · Tổng đài 1900 6868</p>
        <button type="button" class="text-button" data-action="navigate" data-view="login">
          ${icon('log-in')} ${state.currentUser ? 'Đổi tài khoản' : 'Đăng nhập nhân viên / bệnh nhân'}
        </button>
      </div>
      <div class="container footer-bottom">
        <span>© 2026 AnTâm Clinic. Chăm sóc sức khỏe tận tâm.</span>
        <span>Hệ thống đặt lịch &amp; quản lý phòng khám trực tuyến</span>
      </div>
    </footer>
  </div>`;
}

const LOCAL_DEMO_ACCOUNTS = [
  { label: 'Bệnh nhân', email: 'patient@medicare.vn', pass: 'Patient@123' },
  { label: 'Lễ tân', email: 'receptionist@medicare.vn', pass: 'Recept@123' },
  { label: 'Bác sĩ', email: 'doctor.nguyen@medicare.vn', pass: 'Doctor@123' },
  { label: 'KTV CLS', email: 'technician@medicare.vn', pass: 'Tech@123' },
  { label: 'Thu ngân', email: 'cashier@medicare.vn', pass: 'Cashier@123' },
  { label: 'Dược sĩ', email: 'pharmacist@medicare.vn', pass: 'Pharma@123' },
  { label: 'Quản trị viên', email: 'admin@medicare.vn', pass: 'Admin@123' },
  { label: 'Quản lý', email: 'manager@medicare.vn', pass: 'Manager@123' },
];

function isLocalDemoHost() {
  return (
    typeof window !== 'undefined' &&
    ['localhost', '127.0.0.1'].includes(window.location.hostname)
  );
}

export function renderLogin(state) {
  const registering = state.authMode === 'register';
  const showDemoBox = !registering && isLocalDemoHost();
  return /* HTML */ `<div class="login-page">
    <header class="container login-header">
      ${brand()}
      ${actionButton('Trang chủ', 'navigate', {
        iconName: 'arrow-left',
        variant: 'secondary',
        data: { view: 'landing' },
      })}
    </header>
    <main id="main-content" class="login-main">
      <div class="login-heading">
        <p class="eyebrow">PHÒNG KHÁM ANTÂM CLINIC</p>
        <h1>${registering ? 'Tạo tài khoản mới' : 'Đăng nhập'}</h1>
        <p class="muted">
          ${registering
            ? 'Điền thông tin để đặt lịch và xem hồ sơ khám.'
            : 'Nhập email và mật khẩu để vào hệ thống.'}
        </p>
      </div>
      <form id="authForm" class="login-form" data-submit-action="auth-submit">
        ${
          registering
            ? `<div class="field">
                <label for="fullName">Họ và tên</label>
                <input
                  class="form-input"
                  id="fullName"
                  name="fullName"
                  placeholder="Ví dụ: Nguyễn Văn An"
                  autocomplete="name"
                  required
                  minlength="2"
                  maxlength="100"
                >
              </div>`
            : ''
        }
        <div class="field">
          <label for="loginEmail">Email</label>
          <input
            class="form-input"
            id="loginEmail"
            name="email"
            type="email"
            placeholder="Ví dụ: ten@email.com"
            required
            maxlength="100"
            autocomplete="username"
          >
        </div>
        <div class="field">
          <label for="loginPass">Mật khẩu</label>
          <div class="password-field">
            <input
              class="form-input"
              id="loginPass"
              name="password"
              type="password"
              placeholder="Nhập mật khẩu của bạn"
              required
              ${registering ? 'minlength="6" maxlength="50" aria-describedby="passwordHelp"' : ''}
              autocomplete="${registering ? 'new-password' : 'current-password'}"
            >
            <button
              type="button"
              class="password-toggle"
              data-action="toggle-password-visibility"
              data-target="loginPass"
              aria-label="Hiện mật khẩu"
              aria-pressed="false"
            >
              ${icon('eye')}<span>Hiện</span>
            </button>
          </div>
          ${
            registering
              ? '<small id="passwordHelp" class="field-help">Từ 6 ký tự, có chữ hoa, chữ thường và chữ số.</small>'
              : ''
          }
        </div>
        ${
          registering
            ? `<div class="field">
                <label for="confirmation">Nhập lại mật khẩu</label>
                <div class="password-field">
                  <input
                    class="form-input"
                    id="confirmation"
                    name="confirmation"
                    type="password"
                    placeholder="Gõ lại mật khẩu ở trên"
                    required
                    maxlength="50"
                    autocomplete="new-password"
                  >
                  <button
                    type="button"
                    class="password-toggle"
                    data-action="toggle-password-visibility"
                    data-target="confirmation"
                    aria-label="Hiện mật khẩu xác nhận"
                    aria-pressed="false"
                  >
                    ${icon('eye')}<span>Hiện</span>
                  </button>
                </div>
              </div>`
            : ''
        }
        <p id="authError" class="auth-error" role="alert"></p>
        <button class="btn btn-primary large full-width" type="submit">
          ${icon(registering ? 'user-plus' : 'log-in')}
          <span>${registering ? 'Tạo tài khoản' : 'Đăng nhập'}</span>
        </button>
        <div class="auth-switch">
          <span>${registering ? 'Đã có tài khoản?' : 'Chưa có tài khoản?'}</span>
          <button
            class="auth-switch-btn"
            type="button"
            data-action="set-auth-mode"
            data-mode="${registering ? 'login' : 'register'}"
          >
            ${registering ? 'Đăng nhập ngay' : 'Đăng ký ngay'}
          </button>
        </div>
      </form>
      ${
        showDemoBox
          ? `<details class="demo-accounts">
              <summary>${icon('key-round')} Tài khoản dùng thử 7 vai trò (chỉ hiện khi demo local)</summary>
              <div class="demo-account-grid">
                ${LOCAL_DEMO_ACCOUNTS.map(
                  acc => `<button
                    type="button"
                    class="demo-account-btn"
                    data-action="fill-demo-account"
                    data-email="${escapeHtml(acc.email)}"
                    data-pass="${escapeHtml(acc.pass)}"
                  >
                    <strong>${escapeHtml(acc.label)}</strong>
                    <span>${escapeHtml(acc.email)}</span>
                  </button>`,
                ).join('')}
              </div>
            </details>`
          : ''
      }
    </main>
    <footer class="login-footer muted">AnTâm Clinic · Hotline hỗ trợ: <a href="tel:19006868"><strong>1900 6868</strong></a></footer>
  </div>`;
}

function renderSidebar(state, role) {
  const isManager = state.currentUser?.role === 'MANAGER';
  const menus = {
    patient: [
      ['patient-dashboard', 'Tổng quan', 'layout-dashboard'],
      ['patient-booking', 'Đặt lịch khám', 'calendar-plus'],
      ['patient-appointments', 'Lịch hẹn của tôi', 'calendar-days'],
      ['patient-profile', 'Hồ sơ sức khỏe', 'user-round-cog'],
    ],
    receptionist: [
      ['receptionist-dashboard', 'Tiếp nhận trong ngày', 'clipboard-check'],
      ['receptionist-patients', 'Hồ sơ bệnh nhân', 'users-round'],
    ],
    doctor: [
      ['doctor-dashboard', 'Hàng đợi khám', 'users-round'],
      ['doctor-examination', 'Phiếu khám bệnh', 'clipboard-list'],
      ['doctor-schedules', 'Lịch trực & Khung giờ', 'calendar-clock'],
    ],
    technician: [['technician-dashboard', 'Hàng đợi CLS', 'microscope']],
    cashier: [
      ['cashier-dashboard', 'Danh sách hóa đơn', 'receipt-text'],
      ['cashier-invoice', 'Chi tiết & Thu ngân', 'wallet'],
    ],
    pharmacist: [['pharmacist-dashboard', 'Hàng đợi phát thuốc', 'pill']],
    admin: [
      [
        'admin-dashboard',
        isManager ? 'Báo cáo thống kê' : 'Quản lý phòng khám',
        'chart-no-axes-combined',
      ],
    ],
  };

  const userName = state.currentUser?.fullName || 'Người dùng';
  const roleLabel = ROLE_LABELS[state.currentUser?.role] || 'Nhân sự phòng khám';
  const initials = initialsOf(userName);
  const isPatient = role === 'patient';

  return /* HTML */ `<aside class="sidebar" id="sidebar" aria-label="Menu không gian làm việc">
    <div class="sidebar-brand">
      ${brand()}
      <button
        type="button"
        class="icon-btn sidebar-close"
        data-action="close-nav-focus-toggle"
        aria-label="Đóng menu"
      >
        ${icon('x')}
      </button>
    </div>
    <p class="sidebar-label">${isPatient ? 'DANH MỤC CỦA BẠN' : 'KHÔNG GIAN LÀM VIỆC'}</p>
    <nav class="sidebar-nav">
      ${(menus[role] || [])
        .map(
          ([view, label, i]) => `<button
            type="button"
            class="sidebar-link ${state.currentView === view ? 'active' : ''}"
            ${state.currentView === view ? 'aria-current="page"' : ''}
            data-action="navigate"
            data-view="${view}"
            data-role="${role}"
          >
            ${icon(i)}<span>${escapeHtml(label)}</span>
          </button>`,
        )
        .join('')}
    </nav>
    <div class="sidebar-support">
      ${icon('headset')}
      <span>${isPatient ? 'Tổng đài hỗ trợ' : 'Hỗ trợ nội bộ'}<a href="tel:19006868">1900 6868</a></span>
    </div>
    <div class="sidebar-user-block">
      <div class="sidebar-user">
        <span class="avatar">${escapeHtml(initials)}</span>
        <div>
          <strong>${escapeHtml(userName)}</strong>
          <span>${escapeHtml(roleLabel)}</span>
        </div>
      </div>
      ${actionButton('Đăng xuất', 'logout', {
        iconName: 'log-out',
        variant: 'secondary small full-width sidebar-logout',
      })}
    </div>
  </aside>`;
}

export function renderDashboardLayout(state, role, content) {
  const roleLabel = ROLE_LABELS[state.currentUser?.role] || 'Không gian làm việc';
  return /* HTML */ `<div class="workspace">
    ${renderSidebar(state, role)}
    <button type="button" class="nav-backdrop" data-action="close-nav" aria-label="Đóng menu"></button>
    <div class="workspace-body">
      <header class="workspace-topbar">
        <div class="row">
          <button
            type="button"
            id="sidebarToggle"
            class="icon-btn menu-toggle"
            aria-label="Mở menu"
            aria-controls="sidebar"
            aria-expanded="false"
            data-action="toggle-workspace-nav"
          >
            ${icon('menu')}
          </button>
          <span class="workspace-label">
            AnTâm Clinic <span>/</span> <strong>${escapeHtml(roleLabel)}</strong>
          </span>
        </div>
        <div class="row topbar-actions">
          ${badge(roleLabel, 'info')}
          ${actionButton('Đổi mật khẩu', 'open-change-password', {
            iconName: 'key-round',
            variant: 'secondary small topbar-action-btn',
          })}
          ${actionButton('Trang chủ', 'navigate', {
            iconName: 'house',
            variant: 'secondary small topbar-action-btn',
            data: { view: 'landing' },
          })}
        </div>
      </header>
      <main class="workspace-main" id="main-content">${content}</main>
      <footer class="workspace-footer">
        <span>AnTâm Clinic · Hệ thống phòng khám đa khoa</span>
        <span>Tổng đài hỗ trợ: <strong>1900 6868</strong></span>
      </footer>
    </div>
  </div>`;
}

/* ============================================================
   PATIENT WORKSPACE
   ============================================================ */

export function renderPatientDashboard(state) {
  const appointments = state.patient.appointments || [];
  const profile = state.patient.profile || state.currentUser?.patient || {};
  const upcoming = appointments.filter(a => ['PENDING', 'CONFIRMED', 'CHECKED_IN', 'IN_PROGRESS'].includes(a.status));
  const completed = appointments.filter(a => a.status === 'COMPLETED');

  return /* HTML */ `${pageHeader(
    'SỨC KHỎE CỦA BẠN',
    `Xin chào, ${state.currentUser?.fullName || 'bạn'}`,
    `Mã bệnh nhân: ${profile.patientCode || 'Đang cập nhật'} · Xem lịch hẹn và kết quả khám bệnh của bạn.`,
    actionButton('Đặt lịch khám', 'quick-start-booking', { iconName: 'calendar-plus' }),
  )}
    <div class="stats-grid">
      ${stat('Lịch hẹn sắp tới', String(upcoming.length), 'calendar-days')}
      ${stat('Lượt khám hoàn tất', String(completed.length), 'clipboard-check', 'green')}
      ${stat('Nhóm máu', profile.bloodType || 'Chưa rõ', 'droplets', 'amber')}
      ${stat('Dị ứng', profile.allergies || 'Không ghi nhận', 'shield-alert', 'rose')}
    </div>

    <section class="surface">
      <div class="section-heading">
        <h2>Lịch hẹn sắp tới</h2>
        ${actionButton('Xem tất cả lịch hẹn', 'navigate', {
          iconName: 'arrow-right',
          variant: 'ghost',
          data: { view: 'patient-appointments', role: 'patient' },
        })}
      </div>
      ${
        state.loading.patientDashboard && appointments.length === 0
          ? `<p class="muted">Đang tải danh sách lịch hẹn...</p>`
          : upcoming.length
            ? `<div class="appointment-grid">${upcoming.slice(0, 4).map(renderAppointmentCard).join('')}</div>`
            : emptyState(
                'calendar-days',
                'Chưa có lịch hẹn sắp tới',
                'Bấm nút bên dưới để chọn bác sĩ và giờ khám phù hợp.',
                actionButton('Đặt lịch khám ngay', 'quick-start-booking', {
                  iconName: 'calendar-plus',
                  variant: 'primary',
                }),
              )
      }
    </section>

    <section class="surface">
      <div class="section-heading"><h2>Lịch sử đã khám gần đây</h2></div>
      ${
        completed.length
          ? `<div class="history-list">
              ${completed
                .slice(0, 5)
                .map(
                  apt => `<div class="history-row">
                    <span class="history-icon">${icon('clipboard-check')}</span>
                    <div>
                      <strong>${escapeHtml(apt.chiefComplaint || 'Khám chuyên khoa')}</strong>
                      <p class="muted">
                        ${escapeHtml(apt.doctor?.fullName || apt.doctor?.user?.fullName || 'Bác sĩ')} · ${escapeHtml(apt.doctor?.specialty || '')}
                      </p>
                    </div>
                    <time>${escapeHtml(formatDate(apt.appointmentDate))}</time>
                    ${statusBadge(apt.status)}
                    ${actionButton('Xem kết quả', 'view-appointment-result', {
                      iconName: 'file-text',
                      variant: 'secondary small',
                      data: { id: apt.id },
                    })}
                  </div>`,
                )
                .join('')}
            </div>`
          : emptyState('clipboard-list', 'Chưa có lịch sử khám', 'Các lượt khám đã hoàn tất sẽ hiển thị tại đây.')
      }
    </section>`;
}

function renderAppointmentCard(apt) {
  const doctorName = apt.doctor?.fullName || apt.doctor?.user?.fullName || 'Bác sĩ AnTâm';
  const specialty = apt.doctor?.specialty || 'Đa khoa';
  const rawRoom = apt.schedule?.roomNumber || apt.doctor?.roomNumber || 'Phòng khám AnTâm';
  const room = /^phòng/i.test(String(rawRoom).trim()) ? rawRoom : `Phòng ${rawRoom}`;
  const canModify = ['PENDING', 'CONFIRMED'].includes(apt.status);
  const hasExam = Boolean(apt.examination?.id) || apt.status === 'COMPLETED';
  const hasPaidInvoice = apt.invoice?.id && apt.invoice?.status === 'PAID';

  return /* HTML */ `<article class="appointment-card">
    <div class="appointment-card-top">
      <span class="appointment-date">
        ${icon('calendar-days')} ${escapeHtml(formatDate(apt.appointmentDate))}
        <strong>${escapeHtml(formatTime(apt.appointmentTime))}</strong>
      </span>
      ${statusBadge(apt.status)}
    </div>
    <h3>${escapeHtml(doctorName)}</h3>
    <p class="muted">${escapeHtml(specialty)} · ${escapeHtml(room)}</p>
    <p class="appointment-code">
      Mã lịch hẹn: <strong>${escapeHtml(apt.bookingCode || apt.id)}</strong>
      ${apt.priorityNumber ? ` · Số thứ tự #${String(apt.priorityNumber).padStart(2, '0')}` : ''}
    </p>
    ${apt.chiefComplaint ? `<p class="appointment-reason">Lý do khám: ${escapeHtml(apt.chiefComplaint)}</p>` : ''}
    <div class="appointment-card-actions">
      ${
        canModify
          ? `${actionButton('Phiếu QR', 'view-appointment-slip', {
              iconName: 'qr-code',
              variant: 'secondary small',
              data: { id: apt.id },
            })}
            ${actionButton('Dời lịch', 'reschedule-appointment', {
              iconName: 'calendar-sync',
              variant: 'secondary small',
              data: { id: apt.id },
            })}
            ${actionButton('Hủy lịch', 'cancel-appointment', {
              iconName: 'calendar-x',
              variant: 'danger-ghost small',
              data: { id: apt.id },
            })}`
          : ''
      }
      ${
        hasExam
          ? actionButton('Xem kết quả', 'view-appointment-result', {
              iconName: 'file-text',
              variant: 'secondary small',
              data: { id: apt.id },
            })
          : ''
      }
      ${
        hasPaidInvoice
          ? actionButton('Hóa đơn PDF', 'download-invoice-pdf', {
              iconName: 'file-down',
              variant: 'primary small',
              data: { id: apt.invoice.id, code: apt.invoice.invoiceNumber || apt.bookingCode },
            })
          : ''
      }
    </div>
  </article>`;
}

export function renderPatientAppointments(state) {
  const { items, pagination, statusFilter } = state.patient.appointmentsList;
  const statuses = [
    ['', 'Tất cả trạng thái'],
    ['PENDING', 'Chờ xác nhận'],
    ['CONFIRMED', 'Đã xác nhận'],
    ['CHECKED_IN', 'Đã tiếp nhận'],
    ['IN_PROGRESS', 'Đang khám'],
    ['COMPLETED', 'Đã hoàn tất'],
    ['CANCELLED', 'Đã hủy'],
  ];

  return /* HTML */ `${pageHeader(
    'LỊCH KHÁM',
    'Lịch hẹn của tôi',
    `Tổng ${pagination.total} lịch hẹn trên hệ thống`,
    actionButton('Đặt lịch mới', 'quick-start-booking', { iconName: 'calendar-plus' }),
  )}
    <div class="filter-bar">
      <div class="field">
        <label for="patientAptStatusFilter">Lọc theo trạng thái</label>
        <select
          id="patientAptStatusFilter"
          class="form-input"
          data-change-action="filter-patient-appointments"
        >
          ${statuses
            .map(
              ([val, label]) =>
                `<option value="${val}" ${statusFilter === val ? 'selected' : ''}>${escapeHtml(label)}</option>`,
            )
            .join('')}
        </select>
      </div>
      <div class="filter-actions">
        ${actionButton('Làm mới', 'refresh-patient-appointments', {
          iconName: 'refresh-cw',
          variant: 'secondary',
        })}
      </div>
    </div>
    ${
      state.loading.patientAppointments
        ? `<p class="muted">Đang tải danh sách lịch hẹn...</p>`
        : items.length
          ? `<div class="appointment-grid">${items.map(renderAppointmentCard).join('')}</div>`
          : emptyState('calendar-days', 'Không có lịch hẹn phù hợp', 'Hãy thử đổi bộ lọc hoặc đặt lịch hẹn mới.')
    }
    ${paginationBar(pagination, 'page-patient-appointments')}`;
}

export function renderPatientBooking(state) {
  const step = state.booking.step;
  if (step === 5) return renderBookingSuccess(state);

  const doctors = state.publicDoctors || [];
  const specialties = getUniqueSpecialties(doctors);
  const selectedDoctor = doctors.find(d => d.id === state.booking.doctorId) || null;
  const selectedSlot = (state.booking.slots || []).find(s => s.id === state.booking.scheduleId) || null;
  const steps = ['Chuyên khoa', 'Bác sĩ', 'Thời gian', 'Xác nhận'];

  const disabled =
    step === 1
      ? !state.booking.specialty
      : step === 2
        ? !selectedDoctor
        : step === 3
          ? !state.booking.scheduleId || String(state.booking.reason || '').trim().length < 5
          : state.loading.bookingSubmit;

  const fee = selectedDoctor?.consultationFee || 0;
  const patientName = state.currentUser?.fullName || 'Người bệnh';
  const chosenTimeText = state.booking.time
    ? `${formatTime(state.booking.time)} · ${formatDate(state.booking.date)}`
    : 'Chưa chọn';

  return /* HTML */ `${pageHeader('LỊCH HẸN MỚI', 'Đặt lịch khám', 'Chọn bác sĩ và khung giờ trống thực tế.')}
    <ol class="booking-progress" aria-label="Tiến trình đặt lịch">
      ${steps
        .map(
          (label, i) =>
            `<li class="${step === i + 1 ? 'active' : step > i + 1 ? 'complete' : ''}" ${step === i + 1 ? 'aria-current="step"' : ''}><span>${step > i + 1 ? icon('check') : i + 1}</span><strong>${label}</strong></li>`,
        )
        .join('')}
    </ol>

    ${
      step > 1
        ? `<div class="booking-context">
            <div class="booking-context-meta">
              <span>${icon('stethoscope')} ${escapeHtml(state.booking.specialty || '')}</span>
              ${selectedDoctor ? `<span>· ${escapeHtml(selectedDoctor.fullName || selectedDoctor.user?.fullName || '')}</span>` : ''}
              ${state.booking.time ? `<span>· ${escapeHtml(chosenTimeText)}</span>` : ''}
            </div>
            <strong>Phí khám: ${escapeHtml(fee ? money(fee) : 'Theo bác sĩ')}</strong>
          </div>`
        : ''
    }

    <div class="booking-layout">
      <section class="booking-content">
        ${[
          () => renderBookingStep1(state, specialties),
          () => renderBookingStep2(state, doctors),
          () => renderBookingStep3(state, selectedDoctor, selectedSlot),
          () => renderBookingStep4(state, selectedDoctor),
        ][step - 1]()}
        <div class="wizard-actions">
          ${actionButton(step === 1 ? 'Quay về' : 'Quay lại', step === 1 ? 'navigate' : 'booking-prev', {
            iconName: 'arrow-left',
            variant: 'secondary',
            data: step === 1 ? { view: 'patient-dashboard', role: 'patient' } : {},
          })}
          <div class="wizard-next-wrap">
            ${
              disabled && step < 4
                ? `<span class="wizard-hint">${
                    step === 1
                      ? 'Hãy chọn 1 chuyên khoa để tiếp tục'
                      : step === 2
                        ? 'Hãy chọn 1 bác sĩ để tiếp tục'
                        : 'Chọn khung giờ và nhập lý do khám (tối thiểu 5 ký tự)'
                  }</span>`
                : ''
            }
            ${actionButton(
              step === 4
                ? state.loading.bookingSubmit
                  ? 'Đang gửi...'
                  : 'Xác nhận đặt lịch'
                : 'Tiếp theo',
              step === 4 ? 'confirm-booking' : 'booking-next',
              {
                iconName: step === 4 ? 'check' : 'arrow-right',
                variant: 'primary',
                disabled,
              },
            )}
          </div>
        </div>
      </section>

      <aside class="booking-aside">
        <h3>Thông tin lịch hẹn</h3>
        <dl class="summary-list">
          ${summaryLine('Người khám', patientName)}
          ${summaryLine('Cơ sở', 'Phòng khám AnTâm Clinic')}
          ${summaryLine('Chuyên khoa', state.booking.specialty || 'Chưa chọn')}
          ${summaryLine('Bác sĩ', selectedDoctor ? selectedDoctor.fullName || selectedDoctor.user?.fullName : 'Chưa chọn')}
          ${summaryLine('Phòng khám', selectedSlot?.roomNumber || selectedDoctor?.roomNumber || 'Theo lịch bác sĩ')}
          ${summaryLine('Thời gian', chosenTimeText)}
        </dl>
        <div class="fee-summary">
          <span>Phí khám dự kiến</span>
          <strong>${escapeHtml(fee ? money(fee) : 'Chọn bác sĩ')}</strong>
        </div>
        <a href="tel:19006868" class="support-link">${icon('headset')} Hỗ trợ: 1900 6868</a>
      </aside>
    </div>`;
}

function renderBookingStep1(state, specialties) {
  return /* HTML */ `<div class="step-heading">
      <p class="eyebrow">BƯỚC 01 / 04</p>
      <h2 tabindex="-1">Bạn muốn khám chuyên khoa nào?</h2>
      <p class="muted">Chọn một chuyên khoa để xem danh sách bác sĩ đang mở lịch.</p>
    </div>
    ${
      specialties.length
        ? `<div class="booking-specialties">
            ${specialties
              .map(
                s => `<button
                  type="button"
                  class="specialty-choice ${state.booking.specialty === s.name ? 'selected' : ''}"
                  aria-pressed="${state.booking.specialty === s.name}"
                  data-focus-key="specialty-${escapeHtml(s.name)}"
                  data-action="select-booking-specialty"
                  data-specialty="${escapeHtml(s.name)}"
                >
                  <span class="specialty-icon">${icon(specialtyIconFor(s.name))}</span>
                  <div>
                    <strong>${escapeHtml(s.name)}</strong>
                    <div class="muted small">${s.count} bác sĩ</div>
                  </div>
                  <span class="selection-mark">${icon(state.booking.specialty === s.name ? 'circle-check' : 'circle')}</span>
                </button>`,
              )
              .join('')}
          </div>`
        : emptyState('stethoscope', 'Chưa tải được chuyên khoa', 'Vui lòng thử làm mới trang.')
    }`;
}

function renderBookingStep2(state, doctors) {
  const filtered = doctors.filter(d => d.specialty === state.booking.specialty);
  return /* HTML */ `<div class="step-heading">
      <p class="eyebrow">BƯỚC 02 / 04</p>
      <h2 tabindex="-1">Chọn bác sĩ của bạn</h2>
      <p class="muted">${escapeHtml(state.booking.specialty || '')} · Phòng khám AnTâm Clinic</p>
    </div>
    <div class="doctor-choices">
      ${
        filtered.length
          ? filtered
              .map(d => {
                const name = d.fullName || d.user?.fullName || 'Bác sĩ';
                const selected = state.booking.doctorId === d.id;
                return `<button
                  type="button"
                  class="doctor-choice ${selected ? 'selected' : ''}"
                  aria-pressed="${selected}"
                  data-focus-key="doctor-${escapeHtml(d.id)}"
                  data-action="select-booking-doctor"
                  data-id="${escapeHtml(d.id)}"
                >
                  ${doctorAvatar(d)}
                  <span>
                    <strong>${escapeHtml(name)}</strong>
                    <small>${escapeHtml(d.qualification || 'Bác sĩ chuyên khoa')} · ${Number(d.experienceYears || 0)} năm kinh nghiệm</small>
                    <small>${escapeHtml(d.roomNumber || 'Phòng khám')} · Phí khám ${escapeHtml(money(d.consultationFee || 0))}</small>
                  </span>
                  <span class="selection-mark">${icon(selected ? 'circle-check' : 'circle')}</span>
                </button>`;
              })
              .join('')
          : emptyState('calendar-x', 'Chưa có bác sĩ trong chuyên khoa này', 'Vui lòng chọn chuyên khoa khác.')
      }
    </div>`;
}

function renderBookingStep3(state, selectedDoctor) {
  const today = getClinicToday();
  const chosenDate = state.booking.date || today;
  const slots = state.booking.slots || [];
  const morningSlots = slots.filter(s => String(s.startTime || '') < '12:00');
  const afternoonSlots = slots.filter(s => String(s.startTime || '') >= '12:00');

  return /* HTML */ `<div class="step-heading">
      <p class="eyebrow">BƯỚC 03 / 04</p>
      <h2 tabindex="-1">Chọn ngày &amp; khung giờ trống</h2>
      <p class="muted">
        Lịch trống thực tế của ${escapeHtml(selectedDoctor?.fullName || selectedDoctor?.user?.fullName || 'bác sĩ')} (giờ Việt Nam).
      </p>
    </div>
    <div class="field date-field">
      <label for="bookingDate">Ngày khám</label>
      <input
        type="date"
        id="bookingDate"
        class="form-input"
        min="${today}"
        value="${escapeHtml(chosenDate)}"
        data-change-action="select-booking-date"
        required
      />
    </div>
    ${
      state.loading.bookingSlots
        ? `<p class="muted">Đang kiểm tra khung giờ trống...</p>`
        : slots.length === 0
          ? emptyState(
              'calendar-x',
              'Không có lịch trống trong ngày này',
              'Bác sĩ chưa mở ca hoặc đã kín chỗ ngày đã chọn. Vui lòng chọn ngày khác.',
            )
          : [
              ['Buổi sáng', '07:00 - 12:00', morningSlots],
              ['Buổi chiều', '13:00 - 18:00', afternoonSlots],
            ]
              .filter(([, , list]) => list.length > 0)
              .map(
                ([label, range, list]) => `<fieldset class="time-period">
                  <legend>${label}<span>${range}</span></legend>
                  <div class="time-slots">
                    ${list
                      .map(slot => {
                        const remaining = Number(slot.remainingSlots ?? (slot.maxPatients - slot.bookedPatients));
                        const disabled = remaining <= 0;
                        const selected = state.booking.scheduleId === slot.id;
                        const timeLabel = formatTime(slot.startTime);
                        return `<button
                          type="button"
                          class="time-slot ${selected ? 'selected' : ''}"
                          aria-pressed="${selected}"
                          data-focus-key="slot-${escapeHtml(slot.id)}"
                          data-action="select-booking-slot"
                          data-id="${escapeHtml(slot.id)}"
                          data-time="${escapeHtml(timeLabel)}"
                          ${disabled ? 'disabled title="Khung giờ đã kín"' : ''}
                        >
                          <strong>${escapeHtml(timeLabel)}</strong>
                          <small class="slot-remaining">${disabled ? 'Hết chỗ' : `Còn ${remaining} chỗ`}</small>
                        </button>`;
                      })
                      .join('')}
                  </div>
                </fieldset>`,
              )
              .join('')
    }
    <div class="field">
      <label for="bookingReason">Triệu chứng / Lý do khám <span class="muted small">(bắt buộc, tối thiểu 5 ký tự)</span></label>
      <textarea
        id="bookingReason"
        class="form-input"
        rows="3"
        minlength="5"
        maxlength="500"
        required
        placeholder="Mô tả ngắn triệu chứng hoặc lý do bạn muốn khám (ví dụ: Đau đầu chóng mặt 2 ngày)"
        data-input-action="update-booking-reason"
      >${escapeHtml(state.booking.reason || '')}</textarea>
    </div>`;
}

function renderBookingStep4(state, selectedDoctor) {
  const b = state.booking;
  const selectedSlot = (b.slots || []).find(s => s.id === b.scheduleId);
  return /* HTML */ `<div class="step-heading">
      <p class="eyebrow">BƯỚC 04 / 04</p>
      <h2 tabindex="-1">Xác nhận lịch khám</h2>
      <p class="muted">Kiểm tra lại thông tin trước khi hệ thống ghi nhận lịch hẹn.</p>
    </div>
    <dl class="summary-list confirmation-summary">
      ${summaryLine('Người khám', state.currentUser?.fullName || 'Bệnh nhân')}
      ${summaryLine('Chuyên khoa', b.specialty || '')}
      ${summaryLine('Bác sĩ', selectedDoctor?.fullName || selectedDoctor?.user?.fullName || '')}
      ${summaryLine('Phòng khám', selectedSlot?.roomNumber || selectedDoctor?.roomNumber || 'AnTâm Clinic')}
      ${summaryLine('Ngày khám', formatDate(b.date))}
      ${summaryLine('Giờ khám', formatTime(b.time))}
      ${summaryLine('Địa điểm', 'Lã Xuân Oai, TP Thủ Đức')}
      ${summaryLine('Lý do khám', b.reason || '')}
      ${summaryLine('Phí khám dự kiến', money(selectedDoctor?.consultationFee || 0))}
    </dl>
    <div class="alert alert-info">
      ${icon('info')}<span>Phí xét nghiệm cận lâm sàng và thuốc (nếu có) được tính minh bạch sau khi bác sĩ chỉ định.</span>
    </div>`;
}

function renderBookingSuccess(state) {
  const apt = state.lastCreatedAppointment;
  if (!apt) {
    return emptyState('calendar-days', 'Không tìm thấy phiếu khám', 'Vui lòng xem trong mục Lịch hẹn của tôi.');
  }
  const patientName = apt.patient?.fullName || state.currentUser?.fullName || 'Bệnh nhân';
  const doctorName = apt.doctor?.fullName || apt.doctor?.user?.fullName || 'Bác sĩ AnTâm';
  const specialty = apt.doctor?.specialty || state.booking.specialty || 'Đa khoa';
  const room = apt.schedule?.roomNumber || apt.doctor?.roomNumber || 'AnTâm Clinic';
  const qrPayload = apt.bookingCode || apt.qrCode || apt.id;

  return /* HTML */ `${pageHeader('PHIẾU HẸN KHÁM', 'Lịch hẹn đã được ghi nhận', 'Xuất trình mã QR hoặc mã lịch hẹn khi đến quầy tiếp nhận AnTâm Clinic.')}
    <section class="appointment-slip" id="appointmentSlip">
      <div class="slip-heading">
        <div>
          ${brand()}
          <p class="muted small">Phòng khám đa khoa AnTâm Clinic</p>
        </div>
        ${statusBadge(apt.status)}
      </div>
      <div class="slip-body">
        <div>
          <p class="eyebrow">PHIẾU KHÁM ĐIỆN TỬ</p>
          <h2>${escapeHtml(patientName)}</h2>
          <dl class="summary-list">
            ${summaryLine('Mã lịch hẹn', apt.bookingCode || apt.id)}
            ${summaryLine('Bác sĩ', doctorName)}
            ${summaryLine('Chuyên khoa', specialty)}
            ${summaryLine('Ngày & giờ khám', `${formatTime(apt.appointmentTime)} · ${formatDate(apt.appointmentDate)}`)}
            ${summaryLine('Phòng khám', room)}
            ${summaryLine('Lý do khám', apt.chiefComplaint || 'Khám chuyên khoa')}
          </dl>
        </div>
        <div class="slip-code">
          <div
            data-qr-code="${escapeHtml(qrPayload)}"
            class="qr-box"
            role="img"
            aria-label="Mã QR lịch hẹn ${escapeHtml(apt.bookingCode || '')}"
          ></div>
          <span class="muted small">Số thứ tự</span>
          <strong>${apt.priorityNumber ? `#${String(apt.priorityNumber).padStart(2, '0')}` : 'Cấp khi check-in'}</strong>
        </div>
      </div>
      <div class="slip-footer">
        ${icon('map-pin')} Lã Xuân Oai, TP Thủ Đức · Hotline 1900 6868
      </div>
    </section>
    <div class="slip-actions">
      ${actionButton('In phiếu khám', 'print-page', { iconName: 'printer' })}
      ${actionButton('Lịch hẹn của tôi', 'navigate', {
        iconName: 'calendar-days',
        variant: 'secondary',
        data: { view: 'patient-appointments', role: 'patient' },
      })}
      ${actionButton('Đặt lịch mới', 'quick-start-booking', { iconName: 'plus', variant: 'ghost' })}
    </div>`;
}

export function renderPatientProfile(state) {
  const p = state.patient.profile || state.currentUser?.patient;
  const user = state.currentUser || {};
  const bloodTypes = ['', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

  return /* HTML */ `${pageHeader(
    'HỒ SƠ CÁ NHÂN',
    'Hồ sơ sức khỏe',
    p ? `Mã bệnh nhân: ${p.patientCode} · Cập nhật thông tin giúp bác sĩ thăm khám chính xác hơn.` : 'Thông tin sức khỏe cá nhân của bạn.',
  )}
    ${
      state.loading.patientProfile && !p
        ? `<p class="muted">Đang tải hồ sơ...</p>`
        : !p
          ? emptyState('user-x', 'Chưa có hồ sơ bệnh nhân', 'Vui lòng làm mới hoặc liên hệ quầy tiếp nhận.')
          : `<form class="card-surface stack" data-submit-action="save-patient-profile" data-id="${escapeHtml(p.id)}">
              <div class="section-heading">
                <h2>Thông tin cá nhân</h2>
              </div>
              <div class="form-grid">
                <div class="field">
                  <label for="pfFullName">Họ và tên</label>
                  <input id="pfFullName" name="fullName" class="form-input" required minlength="2" maxlength="100" value="${escapeHtml(p.fullName || user.fullName || '')}" />
                </div>
                <div class="field">
                  <label for="pfPhone">Số điện thoại</label>
                  <input id="pfPhone" name="phone" type="tel" class="form-input" required value="${escapeHtml(p.phone || '')}" placeholder="Ví dụ: 0901234567" />
                </div>
                <div class="field">
                  <label for="pfDob">Ngày sinh</label>
                  <input id="pfDob" name="dateOfBirth" type="date" class="form-input" value="${escapeHtml((p.dateOfBirth || '').slice(0, 10))}" />
                </div>
                <div class="field">
                  <label for="pfGender">Giới tính</label>
                  <select id="pfGender" name="gender" class="form-input">
                    ${['MALE', 'FEMALE', 'OTHER']
                      .map(
                        g =>
                          `<option value="${g}" ${p.gender === g ? 'selected' : ''}>${escapeHtml(genderLabel(g))}</option>`,
                      )
                      .join('')}
                  </select>
                </div>
                <div class="field">
                  <label for="pfIdCard">Số Căn cước (CCCD)</label>
                  <input id="pfIdCard" name="idCardNumber" class="form-input" maxlength="20" value="${escapeHtml(p.idCardNumber || '')}" placeholder="Nhập 9 hoặc 12 chữ số" />
                </div>
                <div class="field">
                  <label for="pfInsurance">Số thẻ Bảo hiểm y tế</label>
                  <input id="pfInsurance" name="insuranceNumber" class="form-input" maxlength="50" value="${escapeHtml(p.insuranceNumber || '')}" placeholder="Không bắt buộc" />
                </div>
                <div class="field">
                  <label for="pfBloodType">Nhóm máu</label>
                  <select id="pfBloodType" name="bloodType" class="form-input">
                    ${bloodTypes
                      .map(
                        bt =>
                          `<option value="${bt}" ${p.bloodType === bt ? 'selected' : ''}>${bt || 'Chưa rõ'}</option>`,
                      )
                      .join('')}
                  </select>
                </div>
                <div class="field">
                  <label for="pfAddress">Địa chỉ nhà</label>
                  <input id="pfAddress" name="address" class="form-input" maxlength="255" value="${escapeHtml(p.address || '')}" />
                </div>
                <div class="field">
                  <label for="pfEmergencyName">Người thân liên hệ khi cần</label>
                  <input id="pfEmergencyName" name="emergencyContactName" class="form-input" maxlength="100" value="${escapeHtml(p.emergencyContactName || '')}" />
                </div>
                <div class="field">
                  <label for="pfEmergencyPhone">Số điện thoại người thân</label>
                  <input id="pfEmergencyPhone" name="emergencyContactPhone" type="tel" class="form-input" value="${escapeHtml(p.emergencyContactPhone || '')}" />
                </div>
              </div>
              <div class="section-heading" style="margin-top:8px;">
                <h2>Thông tin dị ứng &amp; bệnh nền</h2>
              </div>
              <div class="field">
                <label for="pfAllergies">Dị ứng thuốc hoặc thức ăn</label>
                <textarea id="pfAllergies" name="allergies" class="form-input" rows="2" maxlength="500" placeholder="Ví dụ: Không có, hoặc ghi tên thuốc/thức ăn bị dị ứng">${escapeHtml(p.allergies || '')}</textarea>
              </div>
              <div class="field">
                <label for="pfChronic">Bệnh đang điều trị lâu năm</label>
                <textarea id="pfChronic" name="chronicDiseases" class="form-input" rows="2" maxlength="500" placeholder="Ví dụ: Huyết áp cao, tiểu đường (nếu có)">${escapeHtml(p.chronicDiseases || '')}</textarea>
              </div>
              <div class="field">
                <label for="pfHistory">Ghi chú sức khỏe khác</label>
                <textarea id="pfHistory" name="medicalHistory" class="form-input" rows="2" maxlength="1000" placeholder="Thông tin thêm muốn bác sĩ lưu ý">${escapeHtml(p.medicalHistory || '')}</textarea>
              </div>
              <div class="actions">
                <button type="submit" class="btn btn-primary large">${icon('save')}<span>Lưu hồ sơ sức khỏe</span></button>
              </div>
            </form>`
    }`;
}
