/* Shared presentation components, AnTâm Clinic brand SVG, status badges, QR rendering & focus management. */

export const UIState = {
  fields: {},
  slots: {},
  view: null,
  step: null,
  focus: null,
};

const SPECIALTY_ICON_MAP = {
  'Đa khoa': 'stethoscope',
  'Nội khoa': 'heart-pulse',
  'Tim mạch': 'heart-pulse',
  'Nhi khoa': 'baby',
  'Xương khớp': 'bone',
  'Cơ xương khớp': 'bone',
  'Thần kinh': 'brain',
  'Mắt': 'eye',
  'Tai mũi họng': 'ear',
  'Tai Mũi Họng': 'ear',
  'Da liễu': 'sparkles',
  'Sản phụ khoa': 'heart-handshake',
  'Nha khoa': 'smile',
};

export function specialtyIconFor(name) {
  return SPECIALTY_ICON_MAP[name] || 'stethoscope';
}

export function escapeHtml(value) {
  return String(value ?? '').replace(
    /[&<>"']/g,
    char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char],
  );
}

export function safeHref(value) {
  try {
    const url = new URL(String(value || ''));
    return /^https?:$/.test(url.protocol) ? escapeHtml(url.href) : '#';
  } catch {
    return '#';
  }
}

export function icon(name) {
  return /* HTML */ `<i data-lucide="${escapeHtml(name)}" aria-hidden="true"></i>`;
}

export function antamLogoSvg(size = 38) {
  return /* HTML */ `<svg
    class="brand-svg"
    width="${size}"
    height="${size}"
    viewBox="0 0 40 40"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
  >
    <rect width="40" height="40" rx="10" fill="#0D6E6E" />
    <path
      d="M20 31.2s-10.2-6.1-10.2-13.1a5.75 5.75 0 0 1 10.2-3.65 5.75 5.75 0 0 1 10.2 3.65c0 7-10.2 13.1-10.2 13.1Z"
      stroke="#FAF8F5"
      stroke-width="2.2"
      stroke-linejoin="round"
    />
    <path
      d="M20 15.6v6.8M16.6 19h6.8"
      stroke="#FAF8F5"
      stroke-width="2.2"
      stroke-linecap="round"
    />
  </svg>`;
}

export function brand() {
  return /* HTML */ `<button
    type="button"
    class="brand"
    data-action="navigate"
    data-view="landing"
    aria-label="AnTâm Clinic, trang chủ"
  >
    <span class="brand-mark">${antamLogoSvg(38)}</span>
    <span>AnTâm <span class="brand-accent">Clinic</span></span>
  </button>`;
}

export function actionButton(
  label,
  action,
  {
    iconName = 'arrow-right',
    variant = 'primary',
    data = {},
    disabled = false,
    focusKey = '',
    type = 'button',
    id = '',
  } = {},
) {
  const dataAttrs = Object.entries(data)
    .filter(([, v]) => v !== undefined && v !== null)
    .map(([k, v]) => `data-${k}="${escapeHtml(v)}"`)
    .join(' ');
  const key = focusKey || `${action}-${data.id || data.view || label}`;
  return /* HTML */ `<button
    type="${type}"
    ${id ? `id="${escapeHtml(id)}"` : ''}
    class="btn btn-${variant}"
    data-action="${escapeHtml(action)}"
    data-focus-key="${escapeHtml(key)}"
    ${dataAttrs}
    ${disabled ? 'disabled' : ''}
  >
    ${iconName ? icon(iconName) : ''}<span>${escapeHtml(label)}</span>
  </button>`;
}

export function iconButton(label, action, iconName, { data = {}, disabled = false, focusKey = '' } = {}) {
  const dataAttrs = Object.entries(data)
    .filter(([, v]) => v !== undefined && v !== null)
    .map(([k, v]) => `data-${k}="${escapeHtml(v)}"`)
    .join(' ');
  const key = focusKey || `${action}-${data.id || label}`;
  return /* HTML */ `<button
    type="button"
    class="icon-btn"
    data-action="${escapeHtml(action)}"
    data-focus-key="${escapeHtml(key)}"
    title="${escapeHtml(label)}"
    aria-label="${escapeHtml(label)}"
    ${dataAttrs}
    ${disabled ? 'disabled' : ''}
  >
    ${icon(iconName)}<span class="sr-only">${escapeHtml(label)}</span>
  </button>`;
}

export function badge(label, tone = 'info') {
  return /* HTML */ `<span class="badge badge-${tone}">${escapeHtml(label)}</span>`;
}

export function statusBadge(status) {
  const key = String(status || '').toUpperCase();
  const map = {
    PENDING: ['Chờ xác nhận', 'warning'],
    CONFIRMED: ['Đã xác nhận', 'success'],
    CHECKED_IN: ['Đã tiếp nhận', 'info'],
    'CHECKED-IN': ['Đã tiếp nhận', 'info'],
    IN_PROGRESS: ['Đang thực hiện', 'info'],
    COMPLETED: ['Đã hoàn tất', 'success'],
    EXAMINED: ['Đã khám', 'success'],
    LOCKED: ['Đã khóa hồ sơ', 'success'],
    CANCELLED: ['Đã hủy', 'neutral'],
    NO_SHOW: ['Vắng mặt', 'danger'],
    WAITING: ['Đang chờ', 'warning'],
    ORDERED: ['Chờ thu tiền', 'warning'],
    PAID: ['Đã thanh toán', 'success'],
    PARTIALLY_PAID: ['Thanh toán một phần', 'info'],
    REFUNDED: ['Đã hoàn tiền', 'neutral'],
    WAITING_PAYMENT: ['Chờ thanh toán', 'warning'],
    READY_TO_PREPARE: ['Chờ soạn thuốc', 'warning'],
    PREPARING: ['Đang chuẩn bị', 'info'],
    READY_TO_DISPENSE: ['Sẵn sàng phát', 'info'],
    DISPENSED: ['Đã phát thuốc', 'success'],
    TRUE: ['Hoạt động', 'success'],
    FALSE: ['Ngừng áp dụng', 'neutral'],
  };
  const [label, tone] = map[key] || [String(status || 'N/A'), 'neutral'];
  return badge(label, tone);
}

export function money(value) {
  return `${Number(value || 0).toLocaleString('vi-VN')} đ`;
}

export function formatDate(dateStr) {
  if (!dateStr) return 'N/A';
  const raw = String(dateStr);
  const normalized = /^\d{4}-\d{2}-\d{2}$/.test(raw) ? `${raw}T00:00:00+07:00` : raw;
  const d = new Date(normalized);
  if (Number.isNaN(d.getTime())) return raw;
  return d.toLocaleDateString('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

export function formatDateTime(dateStr) {
  if (!dateStr) return 'N/A';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return String(dateStr);
  return d.toLocaleString('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatTime(timeStr) {
  if (!timeStr) return '--:--';
  return String(timeStr).slice(0, 5);
}

export function initialsOf(name) {
  const cleaned = String(name || 'AT')
    .replace(
      /^(?:PGS\.?TS\.?|TS\.?BS\.?|ThS\.?BS\.?|BS\.?CKII\.?|BS\.?CKI\.?|BS\.?|Bệnh\s*nhân|Tiếp\s*tân|Lễ\s*tân|Thu\s*ngân|Dược\s*sĩ|Kỹ\s*thuật\s*viên)\s+/iu,
      '',
    )
    .trim();
  const parts = (cleaned || String(name || 'AT'))
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'AT';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] || ''}${parts[parts.length - 1][0] || ''}`.toUpperCase();
}

export function genderLabel(g) {
  if (g === 'MALE') return 'Nam';
  if (g === 'FEMALE') return 'Nữ';
  if (g === 'OTHER') return 'Khác';
  return g || 'Chưa cập nhật';
}

export function serviceTypeLabel(type) {
  const map = {
    LAB_TEST: 'Xét nghiệm',
    IMAGING: 'Chẩn đoán hình ảnh',
    ECG: 'Điện tim (ECG)',
    ENDOSCOPY: 'Nội soi',
    OTHER: 'Dịch vụ khác',
  };
  return map[type] || type || 'Cận lâm sàng';
}

export function paymentMethodLabel(method) {
  const map = {
    CASH: 'Tiền mặt',
    VIET_QR: 'Chuyển khoản VietQR',
    POS_CARD: 'Thẻ POS',
    BANK_TRANSFER: 'Chuyển khoản',
    MOMO: 'MoMo',
    ZALOPAY: 'ZaloPay',
    INSURANCE: 'Bảo hiểm',
  };
  return map[method] || method || 'Chưa thanh toán';
}

export function pageHeader(eyebrow, title, subtitle, actions = '') {
  return /* HTML */ `<header class="page-heading">
    <div>
      <p class="eyebrow">${escapeHtml(eyebrow)}</p>
      <h1 tabindex="-1">${escapeHtml(title)}</h1>
      ${subtitle ? `<p class="muted">${escapeHtml(subtitle)}</p>` : ''}
    </div>
    <div class="actions">${actions}</div>
  </header>`;
}

export function stat(label, value, iconName, tone = 'blue') {
  const valStr = String(value ?? '');
  const isLongText = valStr.length > 8;
  return /* HTML */ `<div class="stat">
    <span class="stat-icon tone-${tone}">${icon(iconName)}</span>
    <div>
      <span class="stat-label">${escapeHtml(label)}</span>
      <strong class="${isLongText ? 'stat-value-text' : ''}">${escapeHtml(valStr)}</strong>
    </div>
  </div>`;
}

export function emptyState(iconName, title, text, actionHtml = '') {
  return /* HTML */ `<div class="empty-state">
    ${icon(iconName)}
    <h3>${escapeHtml(title)}</h3>
    <p class="muted">${escapeHtml(text)}</p>
    ${actionHtml ? `<div class="empty-state-action">${actionHtml}</div>` : ''}
  </div>`;
}

export function summaryLine(label, value) {
  return /* HTML */ `<div class="summary-line">
    <dt>${escapeHtml(label)}</dt>
    <dd>${escapeHtml(value)}</dd>
  </div>`;
}

export function doctorAvatar(doctor) {
  const name = doctor?.fullName || doctor?.user?.fullName || doctor?.name || 'BS';
  return /* HTML */ `<span class="avatar doctor-avatar" aria-hidden="true">${escapeHtml(initialsOf(name))}</span>`;
}

export function table(headers, rowsHtml, bodyId = '') {
  return /* HTML */ `<div
    class="table-wrap"
    tabindex="0"
    role="region"
    aria-label="Bảng ${escapeHtml(headers[0] || 'dữ liệu')}"
  >
    <table class="data-table">
      <thead>
        <tr>
          ${headers.map(h => `<th scope="col">${escapeHtml(h)}</th>`).join('')}
        </tr>
      </thead>
      <tbody ${bodyId ? `id="${escapeHtml(bodyId)}"` : ''}>
        ${rowsHtml}
      </tbody>
    </table>
  </div>`;
}

export function paginationBar(pagination, actionName, extraData = {}) {
  const page = Number(pagination?.page || 1);
  const totalPages = Math.max(1, Number(pagination?.totalPages || 1));
  const total = Number(pagination?.total || 0);
  if (totalPages <= 1 && total <= 10) {
    return total > 0
      ? `<div class="pagination-bar"><span>Tổng cộng <strong>${total}</strong> bản ghi</span></div>`
      : '';
  }
  return /* HTML */ `<div class="pagination-bar">
    <span>Trang <strong>${page}</strong> / ${totalPages} · Tổng <strong>${total}</strong> bản ghi</span>
    <div class="pagination-controls">
      ${actionButton('Trước', actionName, {
        iconName: 'chevron-left',
        variant: 'secondary small',
        disabled: page <= 1,
        data: { ...extraData, page: page - 1 },
      })}
      ${actionButton('Sau', actionName, {
        iconName: 'chevron-right',
        variant: 'secondary small',
        disabled: page >= totalPages,
        data: { ...extraData, page: page + 1 },
      })}
    </div>
  </div>`;
}

export function togglePublicMenu() {
  const nav = document.getElementById('publicNav');
  if (!nav) return;
  const open = nav.classList.toggle('open');
  document.getElementById('publicMenuButton')?.setAttribute('aria-expanded', String(open));
}

export function closeNavigation() {
  document.getElementById('sidebar')?.classList.remove('open');
  document.getElementById('publicNav')?.classList.remove('open');
  document
    .querySelectorAll('[aria-controls="sidebar"], [aria-controls="publicNav"]')
    .forEach(el => el.setAttribute('aria-expanded', 'false'));
  document.body.classList.remove('nav-open');
  syncNavigationVisibility();
}

export function toggleWorkspaceNavigation() {
  const sidebar = document.getElementById('sidebar');
  if (!sidebar) return;
  sidebar.classList.toggle('open');
  const open = sidebar.classList.contains('open');
  document.body.classList.toggle('nav-open', open);
  syncNavigationVisibility();
  document.getElementById('sidebarToggle')?.setAttribute('aria-expanded', String(open));
  if (open) document.querySelector('#sidebar button')?.focus();
}

export function syncNavigationVisibility() {
  const sidebar = document.getElementById('sidebar');
  if (sidebar) {
    sidebar.inert =
      window.matchMedia('(max-width: 767px)').matches && !sidebar.classList.contains('open');
  }
}

export function fitTextarea(element) {
  if (!element) return;
  element.style.height = 'auto';
  element.style.height = `${Math.max(100, Math.min(360, element.scrollHeight + 2))}px`;
}

export function renderQrElements(root = document) {
  const qrFn = typeof window !== 'undefined' ? window.qrcode : null;
  if (typeof qrFn !== 'function') return;
  if (qrFn.stringToBytesFuncs?.['UTF-8']) {
    qrFn.stringToBytes = qrFn.stringToBytesFuncs['UTF-8'];
  }
  root.querySelectorAll('[data-qr-code]').forEach(el => {
    const text = el.dataset.qrCode;
    if (!text) return;
    try {
      const qr = qrFn(0, 'M');
      qr.addData(text);
      qr.make();
      el.innerHTML = qr.createSvgTag({
        cellSize: 4,
        margin: 6,
        scalable: true,
        alt: el.getAttribute('aria-label') || 'Mã QR AnTâm Clinic',
      });
    } catch {
      el.textContent = text;
    }
  });
}

export function capturePresentationState() {
  const clinical = document.querySelector('[data-exam-patient]');
  if (clinical) {
    const values = {};
    clinical.querySelectorAll('input[id], textarea[id], select[id]').forEach(el => {
      values[el.id] = el.value;
    });
    UIState.fields[clinical.dataset.examPatient] = values;
  }
  const active = document.activeElement;
  UIState.focus = active?.dataset?.focusKey || active?.id || null;
}

export function enhancePresentation(appState, onClinicalRestore) {
  if (typeof window !== 'undefined' && window.lucide) {
    window.lucide.createIcons({ attrs: { 'stroke-width': 1.7 } });
  }
  const clinical = document.querySelector('[data-exam-patient]');
  if (clinical) {
    const values = UIState.fields[clinical.dataset.examPatient];
    if (values) {
      Object.entries(values).forEach(([id, value]) => {
        const el = document.getElementById(id);
        if (el && value !== undefined) el.value = value;
      });
    }
    onClinicalRestore?.();
  }

  renderQrElements(document);

  const changed =
    UIState.view !== appState.currentView ||
    (appState.currentView === 'patient-booking' && UIState.step !== appState.booking.step);
  if (changed && UIState.view !== null) {
    const heading = document.querySelector('main h1, .booking-content h2');
    if (heading) {
      heading.tabIndex = -1;
      heading.focus({ preventScroll: true });
    }
    window.scrollTo({ top: 0, behavior: 'instant' });
  } else if (UIState.focus) {
    const focusEl =
      document.getElementById(UIState.focus) ||
      Array.from(document.querySelectorAll('[data-focus-key]')).find(
        el => el.dataset.focusKey === UIState.focus,
      );
    focusEl?.focus({ preventScroll: true });
  }

  UIState.view = appState.currentView;
  UIState.step = appState.booking.step;
  document.body.classList.remove('nav-open');
  syncNavigationVisibility();
  document.querySelectorAll('textarea.form-input').forEach(fitTextarea);
  const pageTitle = document.querySelector('h1')?.textContent?.trim();
  document.title = `${pageTitle ? `${pageTitle} | ` : ''}AnTâm Clinic`;
}

const MAX_VISIBLE_TOASTS = 3;

export function showToast(message, type = 'info') {
  const container = document.getElementById('toastContainer') || createToastContainer();
  const cleanMessage = String(message || '')
    .replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu, '')
    .trim();
  if (!cleanMessage) return;

  // Deduplicate identical active toast messages to avoid visual clutter
  const existing = Array.from(container.children).find(
    el => el.dataset.toastKey === `${type}:${cleanMessage}`,
  );
  if (existing) existing.remove();

  // Keep at most MAX_VISIBLE_TOASTS on screen at once
  while (container.children.length >= MAX_VISIBLE_TOASTS) {
    container.firstElementChild?.remove();
  }

  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.dataset.toastKey = `${type}:${cleanMessage}`;
  const symbol = document.createElement('span');
  symbol.className = 'toast-icon';
  symbol.innerHTML = icon(
    type === 'success'
      ? 'circle-check'
      : type === 'error'
        ? 'circle-x'
        : type === 'warning'
          ? 'triangle-alert'
          : 'info',
  );
  const text = document.createElement('span');
  text.className = 'toast-text';
  text.textContent = cleanMessage;

  const dismiss = () => {
    if (!toast.isConnected) return;
    toast.classList.add('toast-leaving');
    setTimeout(() => toast.remove(), 180);
  };

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'toast-close';
  closeBtn.setAttribute('aria-label', 'Đóng thông báo');
  closeBtn.innerHTML = icon('x');
  closeBtn.addEventListener('click', dismiss);

  toast.append(symbol, text, closeBtn);
  container.appendChild(toast);
  if (typeof window !== 'undefined' && window.lucide) {
    window.lucide.createIcons({ root: toast });
  }

  const durationMs = type === 'error' || type === 'warning' ? 4200 : 2800;
  let timer = setTimeout(dismiss, durationMs);
  toast.addEventListener('mouseenter', () => clearTimeout(timer));
  toast.addEventListener('mouseleave', () => {
    timer = setTimeout(dismiss, 1400);
  });
}

function createToastContainer() {
  const container = document.createElement('div');
  container.id = 'toastContainer';
  container.className = 'toast-container';
  container.setAttribute('aria-live', 'polite');
  container.setAttribute('aria-atomic', 'false');
  document.body.appendChild(container);
  return container;
}

export function bindGlobalUiEvents() {
  window.addEventListener('resize', syncNavigationVisibility);
  document.addEventListener('input', event => {
    if (event.target.matches('textarea.form-input')) fitTextarea(event.target);
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      const wasOpen = document.body.classList.contains('nav-open');
      closeNavigation();
      if (wasOpen) document.getElementById('sidebarToggle')?.focus();
    }
    if (event.key === 'Tab' && document.body.classList.contains('nav-open')) {
      const controls = Array.from(document.querySelectorAll('#sidebar button, #sidebar a')).filter(
        el => el.offsetParent !== null,
      );
      const first = controls[0];
      const last = controls[controls.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    }
  });
}
