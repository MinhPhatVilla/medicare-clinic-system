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
        <span>${icon('clock-3')} Thứ 2 - Chủ nhật: 07:30 - 20:00</span>
        <a href="tel:19006868">${icon('phone')} Hotline <strong>1900 6868</strong></a>
      </div>
    </div>
    <header class="site-header" id="navbar">
      <div class="container nav-inner">
        ${brand()}
        <nav class="public-nav" id="publicNav" aria-label="Điều hướng chính">
          <a href="#specialties" data-action="close-nav">Chuyên khoa</a>
          <a href="#doctors" data-action="close-nav">Bác sĩ</a>
          <a href="#workflow" data-action="close-nav">Quy trình khám</a>
          <a href="#contact" data-action="close-nav">Liên hệ</a>
        </nav>
        <div class="nav-actions">
          ${actionButton(
            state.currentUser ? 'Không gian làm việc' : 'Lịch hẹn của tôi',
            'open-workspace-or-appointments',
            {
              iconName: state.currentUser ? 'layout-dashboard' : 'calendar-days',
              variant: 'secondary nav-appointment',
            },
          )}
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
          src="assets/consultation.jpg"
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
              An tâm chăm sóc.<br />
              Chủ động mỗi ngày.
            </p>
            <p class="hero-description">
              Chọn bác sĩ và khung giờ trống thực tế phù hợp với bạn.<br />
              AnTâm Clinic đồng hành cùng sức khỏe của cả gia đình.
            </p>
            ${actionButton('Đặt lịch khám ngay', 'quick-start-booking', {
              iconName: 'calendar-plus',
              variant: 'primary large',
            })}
            <p class="hero-note">${icon('clock-3')} Đặt hẹn trực tuyến, nhận phiếu khám QR tức thì</p>
          </div>
        </div>
      </section>

      <section class="care-strip" aria-label="Thông tin khám bệnh">
        <div class="container care-grid">
          <div>
            ${icon('stethoscope')}
            <span>
              <strong>${specialties.length || 0} chuyên khoa</strong>
              <small>${doctors.length || 0} bác sĩ đang tiếp nhận lịch khám</small>
            </span>
          </div>
          <div>
            ${icon('calendar-check')}
            <span>
              <strong>Lịch trống thực tế</strong>
              <small>Cập nhật theo ca trực từng bác sĩ</small>
            </span>
          </div>
          <div>
            ${icon('clipboard-list')}
            <span>
              <strong>Hồ sơ &amp; Hóa đơn số</strong>
              <small>Xem kết quả CLS, đơn thuốc &amp; xuất PDF</small>
            </span>
          </div>
        </div>
      </section>

      <section class="public-section" id="specialties">
        <div class="container">
          <div class="section-heading">
            <div>
              <p class="eyebrow">CHĂM SÓC ĐÚNG CHUYÊN KHOA</p>
              <h2>Bạn cần khám chuyên khoa nào?</h2>
            </div>
            <p class="muted">Lựa chọn chuyên khoa đang hoạt động tại AnTâm Clinic.</p>
          </div>
          ${
            loading && specialties.length === 0
              ? `<p class="muted">Đang tải danh sách chuyên khoa từ hệ thống...</p>`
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
                              <small>${s.count} bác sĩ chuyên khoa</small>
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
              <h2>Chuyên môn vững vàng.<br />Chăm sóc tận tâm.</h2>
            </div>
            <p class="muted">Tìm bác sĩ phù hợp và xem lịch khám còn trống.</p>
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
                        <p class="muted small">${escapeHtml(d.qualification || 'Bác sĩ chuyên khoa')}${d.roomNumber ? ` · ${escapeHtml(d.roomNumber)}` : ''}</p>
                        <p class="doctor-experience">
                          ${icon('badge-check')} ${Number(d.experienceYears || 0)} năm kinh nghiệm · Phí khám ${escapeHtml(money(d.consultationFee || 0))}
                        </p>
                        ${actionButton('Đặt lịch với bác sĩ', 'quick-book-doctor', {
                          iconName: 'arrow-right',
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
              <p class="eyebrow">ĐƠN GIẢN TỪ LẦN HẸN ĐẦU</p>
              <h2>Một lịch hẹn, bốn bước dễ dàng</h2>
            </div>
          </div>
          <ol class="journey">
            ${[
              ['stethoscope', 'Chọn chuyên khoa', 'Theo đúng nhu cầu thăm khám của bạn.'],
              ['user-round-check', 'Chọn bác sĩ', 'Xem kinh nghiệm, phòng khám và chi phí niêm yết.'],
              ['calendar-days', 'Chọn thời gian', 'Chọn trực tiếp trên các khung giờ còn trống thực tế.'],
              ['clipboard-check', 'Xác nhận lịch hẹn', 'Nhận mã lịch hẹn PKB và phiếu khám QR điện tử.'],
            ]
              .map(
                ([i, title, text], n) =>
                  `<li><span class="journey-number">0${n + 1}</span>${icon(i)}<h3>${title}</h3><p class="muted small">${text}</p></li>`,
              )
              .join('')}
          </ol>
        </div>
      </section>

      <section class="contact-section" id="features">
        <div class="container contact-content" id="contact">
          <div>
            <p class="eyebrow">ANTÂM CLINIC LUÔN SẴN SÀNG</p>
            <h2>Cần hỗ trợ đặt lịch?</h2>
            <p class="muted">Liên hệ tổng đài hoặc đến trực tiếp quầy tiếp nhận AnTâm Clinic.</p>
          </div>
          <a class="btn btn-primary large" href="tel:19006868">${icon('phone')} 1900 6868</a>
          <div class="contact-hours">
            <strong>07:30 - 20:00</strong><span>Thứ 2 đến Chủ nhật</span>
          </div>
        </div>
      </section>
    </main>

    <footer class="site-footer">
      <div class="container footer-main">
        ${brand()}
        <p>Lã Xuân Oai, TP Thủ Đức · Hotline 1900 6868</p>
        <button type="button" class="text-button" data-action="navigate" data-view="login">
          ${icon('log-in')} ${state.currentUser ? 'Tài khoản khác' : 'Đăng nhập'}
        </button>
      </div>
      <div class="container footer-bottom">
        <span>© 2026 AnTâm Clinic. Chăm sóc sức khỏe, từ sự tận tâm.</span>
        <span>Hệ thống đặt lịch &amp; quản lý phòng khám trực tuyến</span>
      </div>
    </footer>
  </div>`;
}

export function renderLogin(state) {
  const registering = state.authMode === 'register';
  return /* HTML */ `<div class="login-page">
    <header class="container login-header">
      ${brand()}
      ${actionButton('Trang chủ', 'navigate', {
        iconName: 'arrow-left',
        variant: 'ghost',
        data: { view: 'landing' },
      })}
    </header>
    <main id="main-content" class="login-main">
      <div class="login-heading">
        <p class="eyebrow">ANTÂM CLINIC</p>
        <h1>${registering ? 'Đăng ký tài khoản' : 'Chào mừng bạn trở lại'}</h1>
        <p class="muted">${registering ? 'Tài khoản dành cho người bệnh đặt lịch và theo dõi hồ sơ.' : 'Đăng nhập vào hệ thống AnTâm Clinic bằng tài khoản của bạn.'}</p>
      </div>
      <form id="authForm" class="login-form" data-submit-action="auth-submit">
        ${
          registering
            ? '<div class="field"><label for="fullName">Họ và tên</label><input class="form-input" id="fullName" name="fullName" autocomplete="name" required minlength="2" maxlength="100"></div>'
            : ''
        }
        <div class="field">
          <label for="loginEmail">Email</label>
          <input class="form-input" id="loginEmail" name="email" type="email" required maxlength="100" autocomplete="username">
        </div>
        <div class="field">
          <label for="loginPass">Mật khẩu</label>
          <input class="form-input" id="loginPass" name="password" type="password" required ${
            registering
              ? 'minlength="6" maxlength="50" aria-describedby="passwordHelp"'
              : ''
          } autocomplete="${registering ? 'new-password' : 'current-password'}">
          ${
            registering
              ? '<small id="passwordHelp" class="muted">6–50 ký tự, gồm chữ hoa, chữ thường và chữ số.</small>'
              : ''
          }
        </div>
        ${
          registering
            ? '<div class="field"><label for="confirmation">Nhập lại mật khẩu</label><input class="form-input" id="confirmation" name="confirmation" type="password" required maxlength="50" autocomplete="new-password"></div>'
            : ''
        }
        <p id="authError" role="alert"></p>
        <button class="btn btn-primary large full-width" type="submit">
          ${icon(registering ? 'user-plus' : 'log-in')}
          <span>${registering ? 'Tạo tài khoản' : 'Đăng nhập'}</span>
        </button>
        <button
          class="text-button"
          type="button"
          data-action="set-auth-mode"
          data-mode="${registering ? 'login' : 'register'}"
        >
          ${registering ? 'Đã có tài khoản? Đăng nhập' : 'Chưa có tài khoản? Đăng ký'}
        </button>
      </form>
    </main>
    <footer class="login-footer muted small">AnTâm Clinic · Chăm sóc sức khỏe, từ sự tận tâm</footer>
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
      ['doctor-schedules', 'Lịch trực & Slot', 'calendar-clock'],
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
    <p class="sidebar-label">KHÔNG GIAN LÀM VIỆC</p>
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
      <span>Hỗ trợ nội bộ<a href="tel:19006868">1900 6868</a></span>
    </div>
    <div class="sidebar-user">
      <span class="avatar">${escapeHtml(initials)}</span>
      <div>
        <strong>${escapeHtml(userName)}</strong>
        <span>${escapeHtml(roleLabel)}</span>
      </div>
      ${iconButton('Đăng xuất', 'logout', 'log-out')}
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
            AnTâm Clinic <span>/</span> ${escapeHtml(roleLabel)}
          </span>
        </div>
        <div class="row">
          ${badge(roleLabel, 'info')}
          ${iconButton('Đổi mật khẩu', 'open-change-password', 'key-round')}
          ${iconButton('Về trang chủ', 'navigate', 'house', { data: { view: 'landing' } })}
        </div>
      </header>
      <main class="workspace-main" id="main-content">${content}</main>
      <footer class="workspace-footer">
        <span>AnTâm Clinic · Hệ thống phòng khám đa khoa</span>
        <span>Hotline: 1900 6868</span>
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
    `Mã bệnh nhân: ${profile.patientCode || 'Đang cập nhật'} · Theo dõi lịch hẹn và kết quả khám bệnh.`,
    actionButton('Đặt lịch khám', 'quick-start-booking', { iconName: 'calendar-plus' }),
  )}
    <div class="stats-grid">
      ${stat('Lịch hẹn sắp tới', String(upcoming.length), 'calendar-days')}
      ${stat('Lượt khám hoàn tất', String(completed.length), 'clipboard-check', 'green')}
      ${stat('Nhóm máu', profile.bloodType || 'Chưa cập nhật', 'droplets', 'amber')}
      ${stat('Dị ứng ghi nhận', profile.allergies || 'Không ghi nhận', 'shield-alert', 'rose')}
    </div>

    <section class="surface">
      <div class="section-heading">
        <h2>Lịch hẹn sắp tới &amp; gần nhất</h2>
        ${actionButton('Tất cả lịch hẹn', 'navigate', {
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
                'Bạn có thể đặt lịch khám mới với bác sĩ chuyên khoa ngay bây giờ.',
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
                      <p class="muted small">
                        ${escapeHtml(apt.doctor?.fullName || apt.doctor?.user?.fullName || 'Bác sĩ')} · ${escapeHtml(apt.doctor?.specialty || '')}
                      </p>
                    </div>
                    <time>${escapeHtml(formatDate(apt.appointmentDate))}</time>
                    ${statusBadge(apt.status)}
                    ${actionButton('Kết quả', 'view-appointment-result', {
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
  const room = apt.schedule?.roomNumber || apt.doctor?.roomNumber || 'Phòng khám AnTâm';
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
    <p class="small muted">
      Mã: <strong>${escapeHtml(apt.bookingCode || apt.id)}</strong>
      ${apt.priorityNumber ? ` · STT #${String(apt.priorityNumber).padStart(2, '0')}` : ''}
    </p>
    ${apt.chiefComplaint ? `<p class="small">Lý do: ${escapeHtml(apt.chiefComplaint)}</p>` : ''}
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
            ${iconButton('Hủy lịch hẹn', 'cancel-appointment', 'calendar-x', { data: { id: apt.id } })}`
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
          ${actionButton(step === 1 ? 'Hủy' : 'Quay lại', step === 1 ? 'navigate' : 'booking-prev', {
            iconName: 'arrow-left',
            variant: 'secondary',
            data: step === 1 ? { view: 'patient-dashboard', role: 'patient' } : {},
          })}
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
                          <small style="display:block;font-size:10px;">${disabled ? 'Hết chỗ' : `Còn ${remaining} chỗ`}</small>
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
    p ? `Mã bệnh nhân: ${p.patientCode}` : 'Thông tin y tế cá nhân của bạn',
    actionButton('Đổi mật khẩu', 'open-change-password', { iconName: 'key-round', variant: 'secondary' }),
  )}
    ${
      state.loading.patientProfile && !p
        ? `<p class="muted">Đang tải hồ sơ...</p>`
        : !p
          ? emptyState('user-x', 'Chưa có hồ sơ bệnh nhân', 'Vui lòng làm mới hoặc liên hệ quầy tiếp nhận.')
          : `<form class="card-surface stack" data-submit-action="save-patient-profile" data-id="${escapeHtml(p.id)}">
              <div class="section-heading">
                <h2>Thông tin hành chính &amp; y tế</h2>
                ${badge(p.patientCode || 'BN', 'info')}
              </div>
              <div class="form-grid">
                <div class="field">
                  <label for="pfFullName">Họ và tên</label>
                  <input id="pfFullName" name="fullName" class="form-input" required minlength="2" maxlength="100" value="${escapeHtml(p.fullName || user.fullName || '')}" />
                </div>
                <div class="field">
                  <label for="pfPhone">Số điện thoại</label>
                  <input id="pfPhone" name="phone" type="tel" class="form-input" required value="${escapeHtml(p.phone || '')}" placeholder="09xxxxxxxx" />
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
                  <label for="pfIdCard">Số CCCD/CMND</label>
                  <input id="pfIdCard" name="idCardNumber" class="form-input" maxlength="20" value="${escapeHtml(p.idCardNumber || '')}" placeholder="9 hoặc 12 chữ số" />
                </div>
                <div class="field">
                  <label for="pfInsurance">Số thẻ BHYT</label>
                  <input id="pfInsurance" name="insuranceNumber" class="form-input" maxlength="50" value="${escapeHtml(p.insuranceNumber || '')}" />
                </div>
                <div class="field">
                  <label for="pfBloodType">Nhóm máu</label>
                  <select id="pfBloodType" name="bloodType" class="form-input">
                    ${bloodTypes
                      .map(
                        bt =>
                          `<option value="${bt}" ${p.bloodType === bt ? 'selected' : ''}>${bt || 'Chưa cập nhật'}</option>`,
                      )
                      .join('')}
                  </select>
                </div>
                <div class="field">
                  <label for="pfAddress">Địa chỉ</label>
                  <input id="pfAddress" name="address" class="form-input" maxlength="255" value="${escapeHtml(p.address || '')}" />
                </div>
                <div class="field">
                  <label for="pfEmergencyName">Người liên hệ khẩn cấp</label>
                  <input id="pfEmergencyName" name="emergencyContactName" class="form-input" maxlength="100" value="${escapeHtml(p.emergencyContactName || '')}" />
                </div>
                <div class="field">
                  <label for="pfEmergencyPhone">SĐT liên hệ khẩn cấp</label>
                  <input id="pfEmergencyPhone" name="emergencyContactPhone" type="tel" class="form-input" value="${escapeHtml(p.emergencyContactPhone || '')}" />
                </div>
              </div>
              <div class="field">
                <label for="pfAllergies">Tiền sử dị ứng (thuốc / thực phẩm)</label>
                <textarea id="pfAllergies" name="allergies" class="form-input" rows="2" maxlength="500">${escapeHtml(p.allergies || '')}</textarea>
              </div>
              <div class="field">
                <label for="pfChronic">Bệnh mãn tính</label>
                <textarea id="pfChronic" name="chronicDiseases" class="form-input" rows="2" maxlength="500">${escapeHtml(p.chronicDiseases || '')}</textarea>
              </div>
              <div class="field">
                <label for="pfHistory">Tiền sử bệnh lý khác</label>
                <textarea id="pfHistory" name="medicalHistory" class="form-input" rows="2" maxlength="1000">${escapeHtml(p.medicalHistory || '')}</textarea>
              </div>
              <div class="actions">
                <button type="submit" class="btn btn-primary">${icon('save')}<span>Lưu hồ sơ sức khỏe</span></button>
              </div>
            </form>`
    }`;
}
