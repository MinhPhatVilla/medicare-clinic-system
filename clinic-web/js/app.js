/* AnTâm Clinic SPA Entry Point — ES6 Module, Hash Router, Event Delegation & Real API Orchestration. */
import {
  addDaysClinicDate,
  apiData,
  apiRequest,
  downloadPdfBlob,
  fetchThermalText,
  getClinicToday,
  normalizePaginated,
  subscribeSseWithAuth,
} from './api.js';
import {
  AUTH_ROLES,
  AUTH_STORAGE_KEY,
  bindAuthApp,
  DEFAULT_VIEW_BY_ROLE,
  getAuthTokens,
  handleLogin,
  handleLogout,
  restoreAuth,
  saveAuthTokens,
  setAuthMode,
  authRequest,
} from './auth.js';
import {
  computeBmiDisplay,
  renderDoctorDashboard,
  renderDoctorExamination,
  renderDoctorSchedules,
  renderTechnicianDashboard,
} from './clinical-views.js';
import { confirmAction, openDetailDialog, printThermalContent, requestForm } from './dialogs.js';
import {
  renderAdminDashboard,
  renderCashierDashboard,
  renderCashierInvoice,
  renderPharmacistDashboard,
  renderReceptionistDashboard,
  renderReceptionistPatients,
  syncRevenueChartScroll,
} from './operations-views.js';
import {
  badge,
  bindGlobalUiEvents,
  capturePresentationState,
  closeNavigation,
  enhancePresentation,
  escapeHtml,
  formatDate,
  formatDateTime,
  formatTime,
  money,
  safeHref,
  showToast,
  summaryLine,
  table,
  togglePublicMenu,
  toggleWorkspaceNavigation,
  UIState,
} from './ui.js';
import {
  renderDashboardLayout,
  renderLanding,
  renderLogin,
  renderPatientAppointments,
  renderPatientBooking,
  renderPatientDashboard,
  renderPatientProfile,
} from './views.js';

const SPECIALTY_OPTIONS = [
  'Đa khoa',
  'Nhi khoa',
  'Tim mạch',
  'Da liễu',
  'Xương khớp',
  'Tai mũi họng',
  'Mắt',
  'Thần kinh',
  'Sản phụ khoa',
  'Nha khoa',
].map(s => ({ value: s, label: s }));

const SERVICE_TYPE_OPTIONS = [
  { value: 'LAB_TEST', label: 'Xét nghiệm (LAB_TEST)' },
  { value: 'IMAGING', label: 'Chẩn đoán hình ảnh (IMAGING)' },
  { value: 'ECG', label: 'Điện tim (ECG)' },
  { value: 'ENDOSCOPY', label: 'Nội soi (ENDOSCOPY)' },
  { value: 'OTHER', label: 'Dịch vụ khác (OTHER)' },
];

const MEDICINE_UNIT_OPTIONS = ['viên', 'nang', 'gói', 'chai', 'tuýp', 'lọ', 'ống', 'ml', 'mg'].map(
  u => ({ value: u, label: u }),
);

function normalizeMedicineUnit(unit) {
  const normalized = String(unit || '')
    .trim()
    .toLowerCase();
  return MEDICINE_UNIT_OPTIONS.find(u => u.value === normalized)?.value || 'viên';
}

function createEmptySessionSlices() {
  const today = getClinicToday();
  const monthStart = `${today.slice(0, 7)}-01`;
  return {
    patient: {
      profile: null,
      appointments: [],
      appointmentsList: {
        items: [],
        pagination: { page: 1, limit: 10, total: 0, totalPages: 1 },
        statusFilter: '',
        page: 1,
      },
    },
    receptionist: {
      appointments: [],
      pagination: { page: 1, limit: 20, total: 0, totalPages: 1 },
      filters: { query: '', date: today, status: '', page: 1 },
      patients: [],
      patientsPagination: { page: 1, limit: 10, total: 0, totalPages: 1 },
      patientSearch: '',
      patientPage: 1,
    },
    doctor: {
      profile: null,
      queueDate: today,
      queueData: null,
      activeExamId: null,
      activeExamKind: 'exam',
      activeExam: null,
      clsOrders: [],
      clsResults: [],
      prescription: null,
      icd10: [],
      autoSaveText: 'Tự động lưu nháp: Sẵn sàng',
      scheduleDate: today,
      schedules: [],
    },
    technician: {
      items: [],
      pagination: { page: 1, limit: 20, total: 0, totalPages: 1 },
      filters: { serviceType: '', status: '', date: '', search: '', page: 1 },
    },
    cashier: {
      invoices: [],
      pagination: { page: 1, limit: 15, total: 0, totalPages: 1 },
      filters: { keyword: '', status: '', page: 1 },
      activeInvoiceId: null,
      activeInvoiceDetail: null,
      paymentMethod: 'CASH',
      cashReceived: '',
      paymentReference: '',
    },
    pharmacist: {
      items: [],
      pagination: { page: 1, limit: 20, total: 0, totalPages: 1 },
      filters: { status: '', keyword: '', page: 1 },
      sseStatus: 'connecting',
    },
    admin: {
      tab: 'overview',
      overviewFilters: { period: 'day', from: monthStart, to: today },
      overview: null,
      doctors: [],
      allDoctors: [],
      doctorsPagination: { page: 1, limit: 20, total: 0, totalPages: 1 },
      doctorsPage: 1,
      scheduleDoctorId: '',
      scheduleDate: today,
      schedules: [],
      services: [],
      servicesPagination: { page: 1, limit: 20, total: 0, totalPages: 1 },
      servicesPage: 1,
      medicines: [],
      medicinesPagination: { page: 1, limit: 20, total: 0, totalPages: 1 },
      medicinesPage: 1,
    },
  };
}

export const AppState = {
  currentView: 'landing',
  currentRole: null,
  currentUser: null,
  authMode: 'login',
  afterLogin: null,
  publicDoctors: [],
  lastCreatedAppointment: null,
  sseController: null,
  isLoggingOut: false,
  booking: {
    step: 1,
    specialty: null,
    doctorId: null,
    date: getClinicToday(),
    scheduleId: null,
    time: null,
    reason: '',
    slots: [],
  },
  loading: {},
  errors: {},
  ...createEmptySessionSlices(),
};

function resetSessionState() {
  AppState.isLoggingOut = false;
  stopPharmacySse();
  clearTimeout(autoSaveTimer);
  Object.assign(AppState, createEmptySessionSlices());
  AppState.currentUser = null;
  AppState.currentRole = null;
  AppState.afterLogin = null;
  AppState.authMode = 'login';
  AppState.lastCreatedAppointment = null;
  UIState.fields = {};
}

/* ============================================================
   HASH ROUTER & VIEW NAVIGATION
   ============================================================ */

function buildHash(view, params = {}) {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== '') sp.set(k, String(v));
  }
  const qs = sp.toString();
  return `#${view}${qs ? `?${qs}` : ''}`;
}

function parseHash() {
  const raw = (window.location.hash || '').replace(/^#/, '');
  if (!raw) return { view: 'landing', params: {} };
  const [view, qs] = raw.split('?');
  const params = Object.fromEntries(new URLSearchParams(qs || ''));
  return { view: view || 'landing', params };
}

function stopPharmacySse() {
  if (AppState.sseController) {
    AppState.sseController.abort();
    AppState.sseController = null;
  }
}

export function navigate(view, role = null, params = {}, { updateHash = true } = {}) {
  const protectedSections = [
    'patient',
    'receptionist',
    'doctor',
    'technician',
    'cashier',
    'pharmacist',
    'admin',
  ];
  const section = view.split('-')[0];

  if (protectedSections.includes(section)) {
    if (!AppState.currentUser) {
      AppState.afterLogin = view;
      view = 'login';
      role = null;
    } else if (section !== AppState.currentRole) {
      showToast('Tài khoản không có quyền truy cập mục này.', 'warning');
      return;
    }
  }

  if (view !== 'pharmacist-dashboard') {
    stopPharmacySse();
  }

  if (params.id && view === 'cashier-invoice') {
    AppState.cashier.activeInvoiceId = params.id;
  }
  if (params.id && view === 'doctor-examination') {
    AppState.doctor.activeExamId = params.id;
    AppState.doctor.activeExamKind = params.kind || 'exam';
  }

  if (role) AppState.currentRole = role;
  AppState.currentView = view;

  if (updateHash) {
    const targetHash = buildHash(view, params);
    if (window.location.hash !== targetHash) {
      history.replaceState(null, '', targetHash);
    }
  }

  render();
  loadViewData(view, params);
  window.scrollTo(0, 0);
}

/* ============================================================
   MAIN RENDER
   ============================================================ */

export function render() {
  capturePresentationState();
  const app = document.getElementById('app');
  if (!app) return;

  let html = '';
  switch (AppState.currentView) {
    case 'landing':
      html = renderLanding(AppState);
      break;
    case 'login':
      html = renderLogin(AppState);
      break;
    case 'patient-dashboard':
      html = renderDashboardLayout(AppState, 'patient', renderPatientDashboard(AppState));
      break;
    case 'patient-booking':
      html = renderDashboardLayout(AppState, 'patient', renderPatientBooking(AppState));
      break;
    case 'patient-appointments':
      html = renderDashboardLayout(AppState, 'patient', renderPatientAppointments(AppState));
      break;
    case 'patient-profile':
      html = renderDashboardLayout(AppState, 'patient', renderPatientProfile(AppState));
      break;
    case 'receptionist-dashboard':
      html = renderDashboardLayout(AppState, 'receptionist', renderReceptionistDashboard(AppState));
      break;
    case 'receptionist-patients':
      html = renderDashboardLayout(AppState, 'receptionist', renderReceptionistPatients(AppState));
      break;
    case 'doctor-dashboard':
      html = renderDashboardLayout(AppState, 'doctor', renderDoctorDashboard(AppState));
      break;
    case 'doctor-examination':
      html = renderDashboardLayout(AppState, 'doctor', renderDoctorExamination(AppState));
      break;
    case 'doctor-schedules':
      html = renderDashboardLayout(AppState, 'doctor', renderDoctorSchedules(AppState));
      break;
    case 'technician-dashboard':
      html = renderDashboardLayout(AppState, 'technician', renderTechnicianDashboard(AppState));
      break;
    case 'cashier-dashboard':
      html = renderDashboardLayout(AppState, 'cashier', renderCashierDashboard(AppState));
      break;
    case 'cashier-invoice':
      html = renderDashboardLayout(AppState, 'cashier', renderCashierInvoice(AppState));
      break;
    case 'pharmacist-dashboard':
      html = renderDashboardLayout(AppState, 'pharmacist', renderPharmacistDashboard(AppState));
      break;
    case 'admin-dashboard':
      html = renderDashboardLayout(AppState, 'admin', renderAdminDashboard(AppState));
      break;
    default:
      html = renderLanding(AppState);
  }

  app.innerHTML = html;
  enhancePresentation(AppState, () => {
    const h = document.getElementById('vitalHeight')?.value;
    const w = document.getElementById('vitalWeight')?.value;
    const bmiEl = document.getElementById('bmiBadge');
    if (bmiEl && (h || w)) {
      const info = computeBmiDisplay(h, w);
      bmiEl.className = `badge badge-${info.tone}`;
      bmiEl.textContent = info.text;
    }
  });
  syncRevenueChartScroll();
}

/* ============================================================
   ASYNC DATA LOADERS BY VIEW
   ============================================================ */

async function ensurePublicDoctors(force = false) {
  if (!force && AppState.publicDoctors.length > 0) return AppState.publicDoctors;
  AppState.loading.landing = true;
  AppState.errors.landing = null;
  try {
    const resp = await apiRequest('/doctors', { query: { page: 1, limit: 100 }, auth: false });
    const { items } = normalizePaginated(resp);
    AppState.publicDoctors = items;
    return items;
  } catch (err) {
    AppState.errors.landing = err.message;
    return [];
  } finally {
    AppState.loading.landing = false;
    if (AppState.currentView === 'landing' || AppState.currentView === 'patient-booking') render();
  }
}

async function loadPatientDashboard() {
  AppState.loading.patientDashboard = true;
  try {
    const [aptsResp, meData] = await Promise.all([
      apiRequest('/appointments/my', { query: { page: 1, limit: 50 } }),
      apiData('/patients/me').catch(() => null),
    ]);
    AppState.patient.appointments = normalizePaginated(aptsResp).items;
    if (meData) AppState.patient.profile = meData;
  } catch (err) {
    showToast(err.message, 'error');
  } finally {
    AppState.loading.patientDashboard = false;
    if (AppState.currentView === 'patient-dashboard') render();
  }
}

async function loadPatientAppointments() {
  AppState.loading.patientAppointments = true;
  const list = AppState.patient.appointmentsList;
  try {
    const resp = await apiRequest('/appointments/my', {
      query: { page: list.page, limit: 10, status: list.statusFilter },
    });
    const norm = normalizePaginated(resp);
    list.items = norm.items;
    list.pagination = norm.pagination;
  } catch (err) {
    showToast(err.message, 'error');
  } finally {
    AppState.loading.patientAppointments = false;
    if (AppState.currentView === 'patient-appointments') render();
  }
}

async function loadPatientProfile() {
  AppState.loading.patientProfile = true;
  try {
    AppState.patient.profile = await apiData('/patients/me');
  } catch (err) {
    showToast(err.message, 'error');
  } finally {
    AppState.loading.patientProfile = false;
    if (AppState.currentView === 'patient-profile') render();
  }
}

async function loadBookingSlots() {
  const { doctorId, date } = AppState.booking;
  if (!doctorId) return;
  const targetDate = date || getClinicToday();
  AppState.booking.date = targetDate;
  AppState.loading.bookingSlots = true;
  render();
  try {
    const data = await apiData(`/doctors/${doctorId}/available-slots`, {
      query: { date: targetDate },
      auth: false,
    });
    AppState.booking.slots = Array.isArray(data) ? data : [];
  } catch (err) {
    AppState.booking.slots = [];
    showToast(err.message, 'error');
  } finally {
    AppState.loading.bookingSlots = false;
    if (AppState.currentView === 'patient-booking') render();
  }
}

async function loadReceptionistAppointments() {
  AppState.loading.receptionistApts = true;
  const filters = AppState.receptionist.filters;
  try {
    const trimmed = String(filters.query || '').trim();
    const resp = trimmed
      ? await apiRequest('/reception/appointments/today', {
          query: {
            query: trimmed,
            date: filters.date || getClinicToday(),
            status: filters.status,
            page: filters.page,
            limit: 20,
          },
        })
      : await apiRequest('/appointments', {
          query: {
            date: filters.date || getClinicToday(),
            status: filters.status,
            page: filters.page,
            limit: 20,
          },
        });
    const norm = normalizePaginated(resp);
    AppState.receptionist.appointments = norm.items;
    AppState.receptionist.pagination = norm.pagination;
  } catch (err) {
    showToast(err.message, 'error');
  } finally {
    AppState.loading.receptionistApts = false;
    if (AppState.currentView === 'receptionist-dashboard') render();
  }
}

async function loadReceptionistPatients() {
  AppState.loading.receptionistPatients = true;
  if (AppState.currentView === 'receptionist-patients' && AppState.receptionist.patients.length === 0) {
    render();
  }
  try {
    const query = {
      page: AppState.receptionist.patientPage,
      limit: 10,
    };
    const keyword = AppState.receptionist.patientSearch.trim();
    if (keyword) query.search = keyword;
    const resp = await apiRequest('/patients', { query });
    const norm = normalizePaginated(resp);
    AppState.receptionist.patients = norm.items;
    AppState.receptionist.patientsPagination = norm.pagination;
  } catch (err) {
    showToast(err.message, 'error');
  } finally {
    AppState.loading.receptionistPatients = false;
    if (AppState.currentView === 'receptionist-patients') render();
  }
}

async function resolveCurrentDoctorProfile() {
  if (AppState.currentUser?.doctor?.id) {
    AppState.doctor.profile = AppState.currentUser.doctor;
    return AppState.doctor.profile;
  }
  if (AppState.doctor.profile?.id) return AppState.doctor.profile;
  const doctors = await ensurePublicDoctors(true);
  const found = doctors.find(d => d.userId === AppState.currentUser?.id || d.user?.id === AppState.currentUser?.id);
  if (found) AppState.doctor.profile = found;
  return found || null;
}

async function loadDoctorQueue() {
  AppState.loading.doctorQueue = true;
  try {
    const data = await apiData('/examinations/queue', {
      query: { date: AppState.doctor.queueDate || getClinicToday() },
    });
    AppState.doctor.queueData = data;
    if (data?.doctor?.id) AppState.doctor.profile = { ...AppState.doctor.profile, ...data.doctor };
  } catch (err) {
    showToast(err.message, 'error');
  } finally {
    AppState.loading.doctorQueue = false;
    if (AppState.currentView === 'doctor-dashboard') render();
  }
}

async function loadDoctorSchedules() {
  AppState.loading.doctorSchedules = true;
  try {
    const doc = await resolveCurrentDoctorProfile();
    if (!doc?.id) {
      AppState.doctor.schedules = [];
      return;
    }
    const baseDate = AppState.doctor.scheduleDate || getClinicToday();
    const data = await apiData(`/doctors/${doc.id}/schedules`, {
      query: { from: baseDate, to: addDaysClinicDate(baseDate, 14) },
    });
    AppState.doctor.schedules = Array.isArray(data) ? data : [];
  } catch (err) {
    showToast(err.message, 'error');
  } finally {
    AppState.loading.doctorSchedules = false;
    if (AppState.currentView === 'doctor-schedules') render();
  }
}

async function loadDoctorExamination(id, kind = 'exam') {
  if (!id) {
    // Fallback: check currentInProgress from queue
    try {
      const q = await apiData('/examinations/queue', { query: { date: getClinicToday() } });
      if (q?.currentInProgress?.id) {
        id = q.currentInProgress.id;
        kind = 'appointment';
      }
    } catch {
      /* Ignore */
    }
  }
  if (!id) return;

  AppState.loading.doctorExam = true;
  try {
    const exam =
      kind === 'appointment'
        ? await apiData(`/examinations/appointment/${id}`)
        : await apiData(`/examinations/${id}`);
    AppState.doctor.activeExam = exam;
    AppState.doctor.activeExamId = exam.id;
    AppState.doctor.activeExamKind = 'exam';
    delete UIState.fields[exam.id];

    const [ordersData, resultsData, presData, icdData] = await Promise.all([
      apiData(`/service-orders/examination/${exam.id}`).catch(() => null),
      apiData(`/service-orders/examination/${exam.id}/results`).catch(() => null),
      exam.prescription?.id
        ? apiData(`/prescriptions/examination/${exam.id}`).catch(() => exam.prescription || null)
        : Promise.resolve(exam.prescription || null),
      AppState.doctor.icd10.length
        ? Promise.resolve({ items: AppState.doctor.icd10 })
        : apiData('/prescriptions/icd10', { query: { limit: 50 } }).catch(() => ({ items: [] })),
    ]);

    AppState.doctor.clsOrders = ordersData?.orders || exam.serviceOrders || [];
    AppState.doctor.clsResults = resultsData?.results || [];
    AppState.doctor.prescription = presData || exam.prescription || null;
    if (icdData?.items) AppState.doctor.icd10 = icdData.items;
  } catch (err) {
    showToast(err.message, 'error');
  } finally {
    AppState.loading.doctorExam = false;
    if (AppState.currentView === 'doctor-examination') render();
  }
}

async function loadTechnicianQueue() {
  AppState.loading.techQueue = true;
  const f = AppState.technician.filters;
  try {
    const resp = await apiRequest('/service-orders/technician/queue', {
      query: {
        serviceType: f.serviceType,
        status: f.status,
        date: f.date,
        search: String(f.search || '').trim(),
        page: f.page,
        limit: 20,
      },
    });
    const norm = normalizePaginated(resp);
    AppState.technician.items = norm.items;
    AppState.technician.pagination = norm.pagination;
  } catch (err) {
    showToast(err.message, 'error');
  } finally {
    AppState.loading.techQueue = false;
    if (AppState.currentView === 'technician-dashboard') render();
  }
}

async function loadCashierInvoices() {
  AppState.loading.cashierList = true;
  const f = AppState.cashier.filters;
  try {
    const resp = await apiRequest('/invoices', {
      query: {
        keyword: String(f.keyword || '').trim(),
        status: f.status,
        page: f.page,
        limit: 15,
      },
    });
    const norm = normalizePaginated(resp);
    AppState.cashier.invoices = norm.items;
    AppState.cashier.pagination = norm.pagination;
  } catch (err) {
    showToast(err.message, 'error');
  } finally {
    AppState.loading.cashierList = false;
    if (AppState.currentView === 'cashier-dashboard') render();
  }
}

async function loadCashierInvoiceDetail(invoiceId) {
  if (!invoiceId) return;
  AppState.loading.cashierDetail = true;
  try {
    const detail = await apiData(`/invoices/${invoiceId}`);
    AppState.cashier.activeInvoiceId = invoiceId;
    AppState.cashier.activeInvoiceDetail = detail;
    const due = Math.max(
      0,
      Number(
        detail?.breakdown?.summary?.collectedAmount ??
          Number(detail?.invoice?.totalAmount || 0) - Number(detail?.invoice?.prepaidAmount || 0),
      ),
    );
    AppState.cashier.cashReceived = String(due);
  } catch (err) {
    showToast(err.message, 'error');
  } finally {
    AppState.loading.cashierDetail = false;
    if (AppState.currentView === 'cashier-invoice') render();
  }
}

let pharmacyQueueInFlight = null;

async function prepareLogout() {
  AppState.isLoggingOut = true;
  stopPharmacySse();
  clearTimeout(autoSaveTimer);
  if (pharmacyQueueInFlight) {
    await Promise.race([
      pharmacyQueueInFlight.catch(() => {}),
      new Promise(resolve => setTimeout(resolve, 1500)),
    ]);
  }
}

async function loadPharmacyQueue({ silent = false } = {}) {
  if (AppState.isLoggingOut || !AppState.currentUser) return;
  if (!silent) AppState.loading.pharmacyQueue = true;
  const f = AppState.pharmacist.filters;
  const reqPromise = apiRequest('/invoices/pharmacy/queue', {
    query: {
      status: f.status,
      keyword: String(f.keyword || '').trim(),
      page: f.page,
      limit: 20,
    },
  });
  pharmacyQueueInFlight = reqPromise;
  try {
    const resp = await reqPromise;
    if (AppState.isLoggingOut) return;
    const norm = normalizePaginated(resp);
    AppState.pharmacist.items = norm.items;
    AppState.pharmacist.pagination = norm.pagination;
  } catch (err) {
    if (!silent && !AppState.isLoggingOut) showToast(err.message, 'error');
  } finally {
    if (pharmacyQueueInFlight === reqPromise) {
      pharmacyQueueInFlight = null;
    }
    AppState.loading.pharmacyQueue = false;
    if (!AppState.isLoggingOut && AppState.currentView === 'pharmacist-dashboard') render();
  }
}

function ensurePharmacySse() {
  if (AppState.isLoggingOut || !AppState.currentUser || AppState.sseController) return;
  const controller = new AbortController();
  AppState.sseController = controller;
  subscribeSseWithAuth('/invoices/pharmacy/events', {
    signal: controller.signal,
    onStatus: status => {
      if (AppState.isLoggingOut || controller.signal.aborted) return;
      AppState.pharmacist.sseStatus = status;
      if (AppState.currentView === 'pharmacist-dashboard') {
        const indicator = document.querySelector('.live-indicator');
        if (indicator) {
          indicator.className = `live-indicator ${status}`;
          const label = indicator.querySelector('span:last-child');
          if (label) {
            label.textContent =
              status === 'connected'
                ? 'SSE Realtime: Đang kết nối trực tuyến'
                : status === 'reconnecting'
                  ? 'SSE Realtime: Đang tự kết nối lại...'
                  : 'SSE Realtime: Ngắt kết nối';
          }
        }
      }
    },
    onEvent: eventName => {
      if (
        AppState.isLoggingOut ||
        controller.signal.aborted ||
        !AppState.currentUser ||
        AppState.sseController !== controller
      ) {
        return;
      }
      if (eventName === 'pharmacy.queue.changed' && AppState.currentView === 'pharmacist-dashboard') {
        loadPharmacyQueue({ silent: true });
        showToast('Cập nhật đơn thuốc mới từ quầy Thu ngân.', 'info');
      }
    },
  });
}

async function loadAdminOverview() {
  AppState.loading.adminOverview = true;
  const f = AppState.admin.overviewFilters;
  try {
    const query = { period: f.period };
    if (f.from && f.to) {
      query.from = f.from;
      query.to = f.to;
    }
    AppState.admin.overview = await apiData('/dashboard/overview', { query });
  } catch (err) {
    showToast(err.message, 'error');
  } finally {
    AppState.loading.adminOverview = false;
    if (AppState.currentView === 'admin-dashboard') render();
  }
}

async function loadAdminDoctors() {
  AppState.loading.adminDoctors = true;
  try {
    const resp = await apiRequest('/doctors', {
      query: { page: AppState.admin.doctorsPage, limit: 20 },
    });
    const norm = normalizePaginated(resp);
    AppState.admin.doctors = norm.items;
    AppState.admin.doctorsPagination = norm.pagination;
  } catch (err) {
    showToast(err.message, 'error');
  } finally {
    AppState.loading.adminDoctors = false;
    if (AppState.currentView === 'admin-dashboard') render();
  }
}

async function loadAdminSchedules() {
  try {
    if (AppState.admin.allDoctors.length === 0) {
      const resp = await apiRequest('/doctors', { query: { page: 1, limit: 100 } });
      AppState.admin.allDoctors = normalizePaginated(resp).items;
    }
    if (!AppState.admin.scheduleDoctorId && AppState.admin.allDoctors[0]?.id) {
      AppState.admin.scheduleDoctorId = AppState.admin.allDoctors[0].id;
    }
    const docId = AppState.admin.scheduleDoctorId;
    if (!docId) return;
    const baseDate = AppState.admin.scheduleDate || getClinicToday();
    const data = await apiData(`/doctors/${docId}/schedules`, {
      query: { from: baseDate, to: addDaysClinicDate(baseDate, 7) },
    });
    AppState.admin.schedules = Array.isArray(data) ? data : [];
  } catch (err) {
    showToast(err.message, 'error');
  } finally {
    if (AppState.currentView === 'admin-dashboard') render();
  }
}

async function loadAdminServices() {
  AppState.loading.adminServices = true;
  try {
    const resp = await apiRequest('/service-orders/catalog', {
      query: { page: AppState.admin.servicesPage, limit: 20 },
    });
    const norm = normalizePaginated(resp);
    AppState.admin.services = norm.items;
    AppState.admin.servicesPagination = norm.pagination;
  } catch (err) {
    showToast(err.message, 'error');
  } finally {
    AppState.loading.adminServices = false;
    if (AppState.currentView === 'admin-dashboard') render();
  }
}

async function loadAdminMedicines() {
  AppState.loading.adminMedicines = true;
  try {
    const resp = await apiRequest('/prescriptions/medicines', {
      query: { page: AppState.admin.medicinesPage, limit: 20 },
    });
    const norm = normalizePaginated(resp);
    AppState.admin.medicines = norm.items;
    AppState.admin.medicinesPagination = norm.pagination;
  } catch (err) {
    showToast(err.message, 'error');
  } finally {
    AppState.loading.adminMedicines = false;
    if (AppState.currentView === 'admin-dashboard') render();
  }
}

function loadAdminTabData() {
  const isAdmin = AppState.currentUser?.role === 'ADMIN';
  const tab = isAdmin ? AppState.admin.tab : 'overview';
  if (tab === 'overview') loadAdminOverview();
  else if (tab === 'doctors') loadAdminDoctors();
  else if (tab === 'schedules') loadAdminSchedules();
  else if (tab === 'services') loadAdminServices();
  else if (tab === 'medicines') loadAdminMedicines();
}

function loadViewData(view, params = {}) {
  switch (view) {
    case 'landing':
      ensurePublicDoctors();
      break;
    case 'patient-dashboard':
      loadPatientDashboard();
      break;
    case 'patient-booking':
      ensurePublicDoctors().then(() => {
        if (AppState.booking.step === 3 && AppState.booking.doctorId) loadBookingSlots();
      });
      break;
    case 'patient-appointments':
      loadPatientAppointments();
      break;
    case 'patient-profile':
      loadPatientProfile();
      break;
    case 'receptionist-dashboard':
      loadReceptionistAppointments();
      break;
    case 'receptionist-patients':
      loadReceptionistPatients();
      break;
    case 'doctor-dashboard':
      loadDoctorQueue();
      break;
    case 'doctor-schedules':
      loadDoctorSchedules();
      break;
    case 'doctor-examination':
      loadDoctorExamination(params.id || AppState.doctor.activeExamId, params.kind || AppState.doctor.activeExamKind);
      break;
    case 'technician-dashboard':
      loadTechnicianQueue();
      break;
    case 'cashier-dashboard':
      loadCashierInvoices();
      break;
    case 'cashier-invoice':
      loadCashierInvoiceDetail(params.id || AppState.cashier.activeInvoiceId);
      break;
    case 'pharmacist-dashboard':
      loadPharmacyQueue();
      ensurePharmacySse();
      break;
    case 'admin-dashboard':
      loadAdminTabData();
      break;
  }
}

/* ============================================================
   BUSINESS ACTIONS (PATIENT, DOCTOR, TECH, RECEPTION, CASHIER, PHARMACY, ADMIN)
   ============================================================ */

async function confirmPatientBooking() {
  const b = AppState.booking;
  const reason = String(b.reason || '').trim();
  if (!b.doctorId || !b.scheduleId || !b.date || !b.time) {
    showToast('Vui lòng chọn đầy đủ bác sĩ, ngày và khung giờ khám.', 'warning');
    return;
  }
  if (reason.length < 5) {
    showToast('Vui lòng nhập triệu chứng / lý do khám ít nhất 5 ký tự.', 'warning');
    return;
  }
  AppState.loading.bookingSubmit = true;
  render();
  try {
    const created = await apiData('/appointments', {
      method: 'POST',
      body: {
        doctorId: b.doctorId,
        scheduleId: b.scheduleId,
        appointmentDate: b.date,
        appointmentTime: formatTime(b.time),
        chiefComplaint: reason,
        type: 'ONLINE',
      },
    });
    AppState.lastCreatedAppointment = created;
    AppState.booking.step = 5;
    showToast(`Đặt lịch thành công! Mã lịch hẹn: ${created.bookingCode}`, 'success');
  } catch (err) {
    showToast(err.message, 'error');
  } finally {
    AppState.loading.bookingSubmit = false;
    render();
  }
}

async function openRescheduleDialog(appointmentId) {
  const apt =
    AppState.patient.appointmentsList.items.find(a => a.id === appointmentId) ||
    AppState.patient.appointments.find(a => a.id === appointmentId);
  if (!apt) return;

  const today = getClinicToday();
  const initialDate = apt.appointmentDate >= today ? String(apt.appointmentDate).slice(0, 10) : today;
  const doctorId = apt.doctorId || apt.doctor?.id;

  const loadSlotsIntoSelect = async (dateStr, selectEl, errorEl) => {
    selectEl.innerHTML = '<option value="">Đang tải khung giờ trống...</option>';
    try {
      const slots = await apiData(`/doctors/${doctorId}/available-slots`, {
        query: { date: dateStr },
        auth: false,
      });
      const available = (slots || []).filter(s => Number(s.remainingSlots ?? 1) > 0);
      if (available.length === 0) {
        selectEl.innerHTML = '<option value="">Không có khung giờ trống ngày này</option>';
      } else {
        selectEl.innerHTML = available
          .map(
            s =>
              `<option value="${escapeHtml(s.id)}|${escapeHtml(formatTime(s.startTime))}">${escapeHtml(formatTime(s.startTime))} - ${escapeHtml(formatTime(s.endTime))} (Còn ${s.remainingSlots} chỗ)</option>`,
          )
          .join('');
      }
    } catch (err) {
      selectEl.innerHTML = '<option value="">Lỗi tải khung giờ</option>';
      if (errorEl) {
        errorEl.textContent = err.message;
        errorEl.hidden = false;
      }
    }
  };

  const result = await requestForm({
    title: 'Dời lịch hẹn khám',
    description: `Mã lịch hẹn: ${apt.bookingCode} · Bác sĩ ${apt.doctor?.fullName || ''}`,
    confirmLabel: 'Xác nhận dời lịch',
    fields: [
      { name: 'newDate', label: 'Ngày khám mới', type: 'date', value: initialDate, min: today, required: true },
      {
        name: 'slotChoice',
        label: 'Khung giờ trống mới',
        options: [{ value: '', label: 'Đang tải...' }],
        required: true,
      },
      { name: 'reason', label: 'Lý do dời lịch (tùy chọn)', type: 'textarea', maxlength: 500 },
    ],
    onMount: (_dialog, form, errorEl) => {
      const dateInput = form.querySelector('[name="newDate"]');
      const slotSelect = form.querySelector('[name="slotChoice"]');
      loadSlotsIntoSelect(dateInput.value, slotSelect, errorEl);
      dateInput.addEventListener('change', () => {
        if (dateInput.value) loadSlotsIntoSelect(dateInput.value, slotSelect, errorEl);
      });
    },
    onSubmit: async values => {
      if (!values.slotChoice || !values.slotChoice.includes('|')) {
        throw new Error('Vui lòng chọn khung giờ trống hợp lệ.');
      }
      const [newScheduleId, newTime] = values.slotChoice.split('|');
      await apiData(`/appointments/${appointmentId}/reschedule`, {
        method: 'PATCH',
        body: {
          newScheduleId,
          newDate: values.newDate,
          newTime,
          ...(values.reason?.trim() ? { reason: values.reason.trim() } : {}),
        },
      });
      return true;
    },
  });

  if (result) {
    showToast('Đã dời lịch hẹn thành công.', 'success');
    loadPatientAppointments();
  }
}

async function handleCancelAppointment(appointmentId) {
  const apt =
    AppState.patient.appointmentsList.items.find(a => a.id === appointmentId) ||
    AppState.patient.appointments.find(a => a.id === appointmentId);
  const res = await requestForm({
    title: 'Hủy lịch hẹn khám?',
    description: apt
      ? `Lịch hẹn ${apt.bookingCode} (${formatDate(apt.appointmentDate)} ${formatTime(apt.appointmentTime)}) sẽ bị hủy.`
      : 'Lịch hẹn sẽ bị hủy và giải phóng slot.',
    confirmLabel: 'Xác nhận hủy lịch',
    danger: true,
    fields: [
      {
        name: 'cancellationReason',
        label: 'Lý do hủy lịch (tối thiểu 3 ký tự)',
        type: 'textarea',
        minlength: 3,
        maxlength: 500,
        required: true,
        placeholder: 'VD: Bận công việc đột xuất, muốn đặt ngày khác',
      },
    ],
    onSubmit: async values => {
      await apiData(`/appointments/${appointmentId}/cancel`, {
        method: 'PATCH',
        body: { cancellationReason: values.cancellationReason.trim() },
      });
      return true;
    },
  });

  if (res) {
    showToast('Đã hủy lịch hẹn và giải phóng khung giờ.', 'warning');
    loadPatientAppointments();
  }
}

async function openAppointmentResultModal(appointmentId) {
  try {
    const exam = await apiData(`/examinations/appointment/${appointmentId}`);
    const [clsData, presData] = await Promise.all([
      apiData(`/service-orders/examination/${exam.id}/results`).catch(() => null),
      exam.prescription?.id
        ? apiData(`/prescriptions/examination/${exam.id}`).catch(() => exam.prescription || null)
        : Promise.resolve(exam.prescription || null),
    ]);

    const results = clsData?.results || [];
    const pres = presData || exam.prescription || null;
    const invoiceId =
      exam.appointment?.invoice?.id ||
      AppState.patient.appointments.find(a => a.id === appointmentId)?.invoice?.id ||
      AppState.patient.appointmentsList.items.find(a => a.id === appointmentId)?.invoice?.id ||
      null;

    const bodyHtml = /* HTML */ `
      <div class="stack">
        <div>
          <h3>Chẩn đoán &amp; Sinh hiệu</h3>
          <dl class="summary-list">
            ${summaryLine('Bác sĩ khám', exam.doctor?.fullName || exam.doctor?.user?.fullName || 'N/A')}
            ${summaryLine('Chẩn đoán xác định', exam.diagnosis || exam.preliminaryDiagnosis || 'Đang cập nhật')}
            ${exam.icd10Code ? summaryLine('Mã ICD-10', `${exam.icd10Code} ${exam.icd10Description || ''}`) : ''}
            ${summaryLine('Sinh hiệu', `Mạch: ${exam.heartRate || '--'} · HA: ${exam.bloodPressure || '--'} · Nhiệt: ${exam.temperature || '--'}°C · SpO2: ${exam.spo2 || '--'}% · BMI: ${exam.bmi || '--'}`)}
            ${exam.treatmentPlan ? summaryLine('Hướng xử trí', exam.treatmentPlan) : ''}
            ${exam.followUpDate ? summaryLine('Hẹn tái khám', formatDate(exam.followUpDate)) : ''}
            ${exam.followUpNotes ? summaryLine('Lời dặn bác sĩ', exam.followUpNotes) : ''}
          </dl>
        </div>

        <div>
          <h3>Kết quả Cận Lâm Sàng (${results.length})</h3>
          ${
            results.length
              ? results
                  .map(
                    r => `<div class="card-surface" style="margin-bottom:10px;padding:14px;">
                      <div class="section-heading wrap" style="margin-bottom:8px;">
                        <strong>${escapeHtml(r.serviceName)}</strong>
                        ${r.hasAbnormal ? badge('Có chỉ số bất thường', 'danger') : badge('Hoàn tất', 'success')}
                      </div>
                      ${r.conclusion ? `<p class="small"><strong>Kết luận:</strong> ${escapeHtml(r.conclusion)}</p>` : ''}
                      ${
                        (r.indicators || []).length
                          ? table(
                              ['Chỉ số', 'Kết quả', 'Đơn vị', 'Tham chiếu'],
                              r.indicators
                                .map(
                                  ind => `<tr class="${ind.isAbnormal ? 'abnormal-row' : ''}">
                                    <td>${escapeHtml(ind.name)}</td>
                                    <td><strong>${escapeHtml(ind.value)}</strong></td>
                                    <td>${escapeHtml(ind.unit || '-')}</td>
                                    <td>${escapeHtml(ind.normalRange || '-')}</td>
                                  </tr>`,
                                )
                                .join(''),
                            )
                          : ''
                      }
                    </div>`,
                  )
                  .join('')
              : `<p class="muted small">Không có chỉ định cận lâm sàng.</p>`
          }
        </div>

        <div>
          <h3>Đơn thuốc</h3>
          ${
            pres?.details?.length
              ? table(
                  ['Tên thuốc', 'SL', 'Liều 4 buổi (S-Tr-Ch-T)', 'Cách dùng'],
                  pres.details
                    .map(
                      d => `<tr>
                        <td><strong>${escapeHtml(d.medicineName)}</strong></td>
                        <td>${escapeHtml(d.quantity)} ${escapeHtml(d.unit || '')}</td>
                        <td>${d.morningDose ?? 0} - ${d.noonDose ?? 0} - ${d.afternoonDose ?? 0} - ${d.eveningDose ?? 0}</td>
                        <td>${escapeHtml(d.usageInstructions || '')}</td>
                      </tr>`,
                    )
                    .join(''),
                )
              : `<p class="muted small">Không có đơn thuốc.</p>`
          }
        </div>
      </div>
    `;

    const footerHtml = invoiceId
      ? `<button type="button" class="btn btn-primary" data-modal-pdf="${escapeHtml(invoiceId)}">Tải hóa đơn PDF</button>`
      : '';

    await openDetailDialog({
      title: 'Kết quả khám bệnh & Đơn thuốc',
      subtitle: `Mã lịch hẹn: ${exam.appointment?.bookingCode || ''}`,
      bodyHtml,
      footerHtml,
      onMount: dialog => {
        dialog.querySelector('[data-modal-pdf]')?.addEventListener('click', async () => {
          try {
            await downloadPdfBlob(`/invoices/${invoiceId}/print?format=pdf`, `hoa-don-${invoiceId}.pdf`);
          } catch (err) {
            showToast(err.message, 'error');
          }
        });
      },
    });
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function openChangePasswordModal() {
  const res = await requestForm({
    title: 'Đổi mật khẩu tài khoản',
    confirmLabel: 'Cập nhật mật khẩu',
    fields: [
      { name: 'currentPassword', label: 'Mật khẩu hiện tại', type: 'password', required: true },
      {
        name: 'newPassword',
        label: 'Mật khẩu mới',
        type: 'password',
        minlength: 6,
        maxlength: 50,
        required: true,
        hint: '6-50 ký tự, có chữ hoa, chữ thường và chữ số.',
      },
      { name: 'confirmPassword', label: 'Nhập lại mật khẩu mới', type: 'password', required: true },
    ],
    onSubmit: async values => {
      if (values.newPassword !== values.confirmPassword) {
        throw new Error('Mật khẩu xác nhận chưa khớp.');
      }
      const result = await apiData('/auth/change-password', {
        method: 'POST',
        body: {
          currentPassword: values.currentPassword,
          newPassword: values.newPassword,
          confirmPassword: values.confirmPassword,
        },
      });
      if (result?.tokens?.accessToken) {
        saveAuthTokens(result.tokens);
      }
      return true;
    },
  });
  if (res) showToast('Đổi mật khẩu thành công.', 'success');
}

/* ── Doctor Auto-Save & Clinical Actions ── */
let autoSaveTimer = null;

function collectExamDraftPayload() {
  const numOrUndef = id => {
    const raw = document.getElementById(id)?.value;
    if (raw === undefined || raw === '') return undefined;
    const n = Number(raw);
    return Number.isFinite(n) && n > 0 ? n : undefined;
  };
  const intOrUndef = (id, allowZero = false) => {
    const raw = document.getElementById(id)?.value;
    if (raw === undefined || raw === '') return undefined;
    const n = parseInt(raw, 10);
    return Number.isFinite(n) && (allowZero ? n >= 0 : n > 0) ? n : undefined;
  };
  const strOrUndef = id => {
    const val = document.getElementById(id)?.value?.trim();
    return val ? val : undefined;
  };

  const payload = {
    heartRate: intOrUndef('vitalPulse'),
    bloodPressure: strOrUndef('vitalBP'),
    temperature: numOrUndef('vitalTemp'),
    height: numOrUndef('vitalHeight'),
    weight: numOrUndef('vitalWeight'),
    spo2: intOrUndef('vitalSpo2', true),
    respiratoryRate: intOrUndef('vitalRespRate'),
    chiefComplaintDetail: strOrUndef('examReason'),
    medicalHistory: strOrUndef('examHistory'),
    clinicalNotes: strOrUndef('examSymptoms'),
    preliminaryDiagnosis: strOrUndef('examPrelimDiagnosis'),
    diagnosis: strOrUndef('examDiagnosis'),
    icd10Code: strOrUndef('examIcd10'),
    icd10Description: strOrUndef('examIcd10Desc'),
    treatmentPlan: strOrUndef('examTreatmentPlan'),
    followUpDate: strOrUndef('examFollowUp'),
    followUpNotes: strOrUndef('examFollowUpNotes'),
  };

  return Object.fromEntries(Object.entries(payload).filter(([, v]) => v !== undefined));
}

async function saveExamDraftNow(examId, { showSuccessToast = false, throwOnError = false } = {}) {
  if (!examId || AppState.isLoggingOut || !AppState.currentUser) return;
  const payload = collectExamDraftPayload();
  if (Object.keys(payload).length === 0) return;

  const statusText = document.getElementById('autoSaveText');
  if (statusText) statusText.textContent = 'Đang lưu nháp lên hệ thống...';

  try {
    const updated = await apiData(`/examinations/${examId}/draft`, {
      method: 'PATCH',
      body: payload,
    });
    if (updated) {
      AppState.doctor.activeExam = { ...AppState.doctor.activeExam, ...updated };
    }
    const timeLabel = new Date().toLocaleTimeString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' });
    AppState.doctor.autoSaveText = `Đã lưu nháp lúc ${timeLabel}`;
    if (statusText) statusText.textContent = AppState.doctor.autoSaveText;
    if (showSuccessToast) showToast('Đã lưu nháp hồ sơ khám bệnh.', 'success');
  } catch (err) {
    AppState.doctor.autoSaveText = `Lỗi lưu nháp: ${err.message}`;
    if (statusText) statusText.textContent = AppState.doctor.autoSaveText;
    if (showSuccessToast) showToast(err.message, 'error');
    if (throwOnError) throw err;
  }
}

function scheduleExamAutoSave(examId) {
  const h = document.getElementById('vitalHeight')?.value;
  const w = document.getElementById('vitalWeight')?.value;
  const bmiEl = document.getElementById('bmiBadge');
  if (bmiEl) {
    const info = computeBmiDisplay(h, w);
    bmiEl.className = `badge badge-${info.tone}`;
    bmiEl.textContent = info.text;
  }
  const icdInput = document.getElementById('examIcd10');
  const icdDescInput = document.getElementById('examIcd10Desc');
  if (icdInput && icdDescInput && document.activeElement === icdInput) {
    const matched = AppState.doctor.icd10.find(i => i.code === icdInput.value.trim().toUpperCase());
    if (matched) icdDescInput.value = matched.name;
  }

  const statusText = document.getElementById('autoSaveText');
  if (statusText) statusText.textContent = 'Đang chờ lưu nháp...';
  clearTimeout(autoSaveTimer);
  autoSaveTimer = setTimeout(() => saveExamDraftNow(examId), 1200);
}

async function openAddClsModal(examId) {
  try {
    const resp = await apiRequest('/service-orders/catalog', { query: { isActive: 'true', limit: 100 } });
    const services = normalizePaginated(resp).items;
    if (services.length === 0) {
      showToast('Danh mục dịch vụ CLS đang trống.', 'warning');
      return;
    }

    const res = await requestForm({
      title: 'Thêm chỉ định Cận Lâm Sàng',
      confirmLabel: 'Chỉ định dịch vụ',
      fields: [
        {
          name: 'serviceId',
          label: 'Chọn dịch vụ kỹ thuật',
          required: true,
          value: services[0].id,
          options: services.map(s => ({
            value: s.id,
            label: `${s.name} · ${money(s.price)} · ${s.department || s.serviceType}`,
          })),
        },
        { name: 'notes', label: 'Ghi chú lâm sàng cho KTV', type: 'textarea', maxlength: 500 },
      ],
      onSubmit: async values => {
        const svc = services.find(s => s.id === values.serviceId);
        if (!svc) throw new Error('Vui lòng chọn dịch vụ hợp lệ.');
        await apiData('/service-orders', {
          method: 'POST',
          body: {
            examinationId: examId,
            services: [
              {
                serviceId: svc.id,
                serviceCode: svc.code,
                serviceName: svc.name,
                serviceType: svc.serviceType,
                fee: Number(svc.price),
                ...(values.notes?.trim() ? { notes: values.notes.trim() } : {}),
              },
            ],
          },
        });
        return svc;
      },
    });

    if (res) {
      showToast(`Đã chỉ định ${res.name} (${money(res.price)}).`, 'success');
      await loadDoctorExamination(examId, 'exam');
    }
  } catch (err) {
    showToast(err.message, 'error');
  }
}

function mapPrescriptionDetailToDto(d) {
  return {
    ...(d.medicineId ? { medicineId: d.medicineId } : {}),
    ...(d.medicineCode ? { medicineCode: d.medicineCode } : {}),
    medicineName: d.medicineName,
    ...(d.activeIngredient ? { activeIngredient: d.activeIngredient } : {}),
    ...(d.dosage ? { dosage: d.dosage } : {}),
    routeOfAdministration: d.routeOfAdministration || 'Uống',
    morningDose: Number(d.morningDose || 0),
    noonDose: Number(d.noonDose || 0),
    afternoonDose: Number(d.afternoonDose || 0),
    eveningDose: Number(d.eveningDose || 0),
    quantity: Number(d.quantity || 1),
    unit: normalizeMedicineUnit(d.unit),
    unitPrice: Number(d.unitPrice || 0),
    usageInstructions: d.usageInstructions || 'Theo hướng dẫn bác sĩ',
  };
}

async function openAddMedicineModal(examId) {
  try {
    const resp = await apiRequest('/prescriptions/medicines', { query: { isActive: 'true', limit: 100 } });
    const medicines = normalizePaginated(resp).items;
    if (medicines.length === 0) {
      showToast('Danh mục thuốc đang trống.', 'warning');
      return;
    }

    const existingDetails = AppState.doctor.prescription?.details || [];
    const res = await requestForm({
      title: 'Thêm thuốc vào đơn',
      description: 'Nhập liều dùng 4 buổi và tổng số lượng cấp phát.',
      confirmLabel: 'Lưu vào đơn thuốc',
      fields: [
        {
          name: 'medicineId',
          label: 'Chọn thuốc từ danh mục',
          required: true,
          value: medicines[0].id,
          options: medicines.map(m => ({
            value: m.id,
            label: `${m.name} (${m.activeIngredient || ''}) · ${money(m.unitPrice)}/${m.unit}`,
          })),
          onChange: (val, form) => {
            const med = medicines.find(m => m.id === val);
            const usageEl = form.elements.usageInstructions;
            if (med && usageEl && !usageEl.dataset.edited) {
              usageEl.value = med.usageInstructions || 'Uống sau ăn theo chỉ dẫn bác sĩ';
            }
          },
        },
        { name: 'quantity', label: 'Tổng số lượng', type: 'number', value: '14', min: 1, required: true },
        { name: 'morningDose', label: 'Liều sáng', type: 'number', value: '1', min: 0, step: 'any', compact: true },
        { name: 'noonDose', label: 'Liều trưa', type: 'number', value: '0', min: 0, step: 'any', compact: true },
        { name: 'afternoonDose', label: 'Liều chiều', type: 'number', value: '0', min: 0, step: 'any', compact: true },
        { name: 'eveningDose', label: 'Liều tối', type: 'number', value: '1', min: 0, step: 'any', compact: true },
        { name: 'routeOfAdministration', label: 'Đường dùng', value: 'Uống', maxlength: 50 },
        {
          name: 'usageInstructions',
          label: 'Cách dùng chi tiết (tối thiểu 3 ký tự)',
          type: 'textarea',
          minlength: 3,
          required: true,
          value: medicines[0].usageInstructions || 'Uống sau bữa ăn no',
        },
      ],
      onSubmit: async values => {
        const med = medicines.find(m => m.id === values.medicineId);
        if (!med) throw new Error('Vui lòng chọn thuốc hợp lệ.');
        const mappedExisting = existingDetails.map(mapPrescriptionDetailToDto);

        const newItem = {
          medicineId: med.id,
          medicineCode: med.code,
          medicineName: med.name,
          ...(med.activeIngredient ? { activeIngredient: med.activeIngredient } : {}),
          ...(med.packaging ? { dosage: med.packaging } : {}),
          routeOfAdministration: values.routeOfAdministration?.trim() || 'Uống',
          morningDose: Number(values.morningDose || 0),
          noonDose: Number(values.noonDose || 0),
          afternoonDose: Number(values.afternoonDose || 0),
          eveningDose: Number(values.eveningDose || 0),
          quantity: parseInt(values.quantity, 10) || 1,
          unit: normalizeMedicineUnit(med.unit),
          unitPrice: Number(med.unitPrice || 0),
          usageInstructions: values.usageInstructions.trim(),
        };

        await apiData('/prescriptions', {
          method: 'POST',
          body: {
            examinationId: examId,
            diagnosisSummary: document.getElementById('examDiagnosis')?.value?.trim() || undefined,
            medicines: [...mappedExisting, newItem],
          },
        });
        return med;
      },
    });

    if (res) {
      showToast(`Đã thêm ${res.name} vào đơn thuốc.`, 'success');
      await loadDoctorExamination(examId, 'exam');
    }
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function handleRemoveDoctorMedicine(examId, indexStr, detailId) {
  const details = AppState.doctor.prescription?.details || [];
  if (details.length <= 1) {
    showToast('Đơn thuốc cần giữ tối thiểu 1 loại thuốc.', 'warning');
    return;
  }
  const idx = Number(indexStr);
  const target =
    (Number.isInteger(idx) && idx >= 0 && idx < details.length ? details[idx] : null) ||
    details.find(d => String(d.id || '') === String(detailId || ''));
  if (!target) return;

  const confirmed = await confirmAction(
    'Xóa thuốc khỏi đơn?',
    `Gỡ "${target.medicineName}" khỏi đơn thuốc và cập nhật lại tạm tính viện phí?`,
    'Xóa thuốc',
  );
  if (!confirmed) return;

  const remaining = details.filter(d => d !== target).map(mapPrescriptionDetailToDto);
  try {
    await apiData('/prescriptions', {
      method: 'POST',
      body: {
        examinationId: examId,
        diagnosisSummary: document.getElementById('examDiagnosis')?.value?.trim() || undefined,
        medicines: remaining,
      },
    });
    showToast(`Đã xóa ${target.medicineName} khỏi đơn thuốc.`, 'warning');
    await loadDoctorExamination(examId, 'exam');
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function handleCompleteAndLockExam(examId) {
  clearTimeout(autoSaveTimer);
  const diagnosis = document.getElementById('examDiagnosis')?.value?.trim() || '';
  if (diagnosis.length < 3) {
    showToast('Vui lòng nhập Chẩn đoán xác định (tối thiểu 3 ký tự) trước khi hoàn tất.', 'error');
    document.getElementById('examDiagnosis')?.focus();
    return;
  }

  const confirmed = await confirmAction(
    'Hoàn tất khám & Khóa bệnh án?',
    'Sau khi khóa, hồ sơ bệnh án không thể chỉnh sửa và bảng kê sẽ tự động chuyển sang quầy Thu ngân.',
    'Hoàn tất & Khóa',
  );
  if (!confirmed) return;

  try {
    await saveExamDraftNow(examId, { throwOnError: true });
    const body = {
      diagnosis,
      ...(document.getElementById('examIcd10')?.value?.trim()
        ? { icd10Code: document.getElementById('examIcd10').value.trim() }
        : {}),
      ...(document.getElementById('examIcd10Desc')?.value?.trim()
        ? { icd10Description: document.getElementById('examIcd10Desc').value.trim() }
        : {}),
      ...(document.getElementById('examSymptoms')?.value?.trim()
        ? { clinicalNotes: document.getElementById('examSymptoms').value.trim() }
        : {}),
      ...(document.getElementById('examTreatmentPlan')?.value?.trim()
        ? { treatmentPlan: document.getElementById('examTreatmentPlan').value.trim() }
        : {}),
      ...(document.getElementById('examFollowUp')?.value?.trim()
        ? { followUpDate: document.getElementById('examFollowUp').value.trim() }
        : {}),
      ...(document.getElementById('examFollowUpNotes')?.value?.trim()
        ? { followUpNotes: document.getElementById('examFollowUpNotes').value.trim() }
        : {}),
    };
    const res = await apiData(`/prescriptions/examination/${examId}/complete-and-lock`, {
      method: 'POST',
      body,
    });
    showToast(
      `Đã hoàn tất khám & khóa bệnh án! Hóa đơn ${res?.invoice?.invoiceNumber || ''} đã chuyển Thu ngân.`,
      'success',
    );
    await loadDoctorExamination(examId, 'exam');
  } catch (err) {
    showToast(err.message, 'error');
  }
}

/* ── Technician CLS Result Modal ── */
async function openTechEnterResultModal(orderId) {
  const order = AppState.technician.items.find(i => (i.orderId || i.id) === orderId);
  if (!order) return;

  const defaultIndicators =
    order.serviceType === 'LAB_TEST'
      ? [
          { name: 'Chỉ số xét nghiệm', value: '', unit: '', normalRange: '', isAbnormal: false },
        ]
      : [
          { name: 'Hình thái khảo sát', value: 'Bình thường', unit: '', normalRange: 'Bình thường', isAbnormal: false },
        ];

  const res = await requestForm({
    title: 'Nhập kết quả Cận Lâm Sàng',
    description: `${order.serviceName} · BN ${order.patient?.fullName || ''}`,
    confirmLabel: 'Lưu & Hoàn tất CLS',
    size: 'lg',
    dynamicIndicators: defaultIndicators,
    fields: [
      {
        name: 'conclusion',
        label: 'Kết luận chuyên môn (bắt buộc, tối thiểu 3 ký tự)',
        type: 'textarea',
        minlength: 3,
        maxlength: 2000,
        required: true,
        placeholder: 'Nhập kết luận CLS gửi bác sĩ điều trị...',
      },
      {
        name: 'result',
        label: 'Mô tả chi tiết kết quả',
        type: 'textarea',
        placeholder: 'Mô tả kỹ thuật, thông số ghi nhận...',
      },
      { name: 'resultFileUrl', label: 'Đường dẫn tệp kết quả (tùy chọn)', type: 'url', placeholder: 'https://...' },
      { name: 'notes', label: 'Ghi chú KTV', maxlength: 500 },
    ],
    onSubmit: async values => {
      const payload = {
        conclusion: values.conclusion.trim(),
        ...(values.result?.trim() ? { result: values.result.trim() } : {}),
        ...(values.resultFileUrl?.trim() ? { resultFileUrl: values.resultFileUrl.trim() } : {}),
        ...(values.notes?.trim() ? { notes: values.notes.trim() } : {}),
        ...(values.indicators?.length ? { indicators: values.indicators } : {}),
      };
      await apiData(`/service-orders/${orderId}/result`, { method: 'POST', body: payload });
      return true;
    },
  });

  if (res) {
    showToast('Đã lưu kết quả CLS và gửi về màn hình Bác sĩ.', 'success');
    loadTechnicianQueue();
  }
}

async function openTechViewResultModal(orderId) {
  const order = AppState.technician.items.find(i => (i.orderId || i.id) === orderId);
  if (!order) return;

  try {
    const data = order.examinationId
      ? await apiData(`/service-orders/examination/${order.examinationId}/results`).catch(() => null)
      : null;
    const detail = data?.results?.find(r => r.id === orderId) || order;
    const indicators = detail.indicators || [];
    const hasAbnormal = Boolean(detail.hasAbnormal) || indicators.some(i => i.isAbnormal);
    const resultHref = safeHref(detail.resultFileUrl);

    const bodyHtml = /* HTML */ `
      <div class="stack">
        <dl class="summary-list">
          ${summaryLine('Mã phiếu CLS', detail.orderNumber || order.orderNumber || 'N/A')}
          ${summaryLine('Dịch vụ', detail.serviceName || order.serviceName || 'Cận lâm sàng')}
          ${summaryLine('Bệnh nhân', `${order.patient?.fullName || 'Bệnh nhân'} (${order.patient?.patientCode || ''})`)}
          ${summaryLine('Bác sĩ chỉ định', order.doctor?.fullName || 'N/A')}
          ${detail.performedAt ? summaryLine('Thời gian hoàn tất', formatDateTime(detail.performedAt)) : ''}
        </dl>
        ${hasAbnormal ? badge('Có chỉ số bất thường', 'danger') : badge('Đã hoàn tất', 'success')}
        ${detail.conclusion ? `<p class="small"><strong>Kết luận:</strong> ${escapeHtml(detail.conclusion)}</p>` : ''}
        ${
          detail.resultSummary || detail.result
            ? `<p class="small"><strong>Mô tả:</strong> ${escapeHtml(detail.resultSummary || detail.result)}</p>`
            : ''
        }
        ${
          indicators.length
            ? table(
                ['Chỉ số', 'Kết quả', 'Đơn vị', 'Tham chiếu', 'Đánh giá'],
                indicators
                  .map(
                    ind => `<tr class="${ind.isAbnormal ? 'abnormal-row' : ''}">
                      <td>${escapeHtml(ind.name)}</td>
                      <td><strong>${escapeHtml(ind.value)}</strong></td>
                      <td>${escapeHtml(ind.unit || '-')}</td>
                      <td>${escapeHtml(ind.normalRange || '-')}</td>
                      <td>${badge(ind.isAbnormal ? 'Bất thường' : 'Bình thường', ind.isAbnormal ? 'danger' : 'success')}</td>
                    </tr>`,
                  )
                  .join(''),
              )
            : `<p class="muted small">Không có bảng chỉ số chi tiết.</p>`
        }
        ${
          detail.resultFileUrl && resultHref !== '#'
            ? `<p><a class="btn btn-ghost small" href="${resultHref}" target="_blank" rel="noopener noreferrer">Mở tệp kết quả đính kèm</a></p>`
            : ''
        }
      </div>
    `;

    await openDetailDialog({
      title: 'Kết quả Cận Lâm Sàng (Chỉ đọc)',
      subtitle: `${order.serviceName || ''} · ${order.orderNumber || ''}`,
      bodyHtml,
    });
  } catch (err) {
    showToast(err.message, 'error');
  }
}

/* ── Receptionist Walk-in & Patient CRUD Modals ── */
async function openWalkInModal() {
  const doctors = await ensurePublicDoctors();
  if (doctors.length === 0) {
    showToast('Chưa tải được danh sách bác sĩ.', 'error');
    return;
  }

  let matchedPatientId = null;
  const lookupHtml = /* HTML */ `<div class="field" style="padding:12px;background:var(--bg);border:1px solid var(--line);border-radius:8px;">
    <label for="walkInLookupInput">Tìm bệnh nhân cũ nhanh (SĐT / Mã BN- / CCCD)</label>
    <div class="row wrap">
      <input id="walkInLookupInput" class="form-input" placeholder="Nhập SĐT hoặc mã BN-..." style="flex:1;" />
      <button type="button" class="btn btn-secondary" data-walkin-lookup-btn>Tìm hồ sơ</button>
    </div>
    <p class="small muted" data-walkin-lookup-status style="margin:0;">Hoặc nhập thông tin bệnh nhân mới ở các ô bên dưới.</p>
  </div>`;

  const res = await requestForm({
    title: 'Tiếp nhận bệnh nhân vãng lai',
    confirmLabel: 'Tiếp nhận & Cấp STT',
    customHtml: lookupHtml,
    fields: [
      { name: 'fullName', label: 'Họ và tên bệnh nhân', required: true, minlength: 2, maxlength: 100 },
      { name: 'phone', label: 'Số điện thoại', type: 'tel', required: true, placeholder: '09xxxxxxxx' },
      {
        name: 'gender',
        label: 'Giới tính',
        value: 'MALE',
        options: [
          { value: 'MALE', label: 'Nam' },
          { value: 'FEMALE', label: 'Nữ' },
          { value: 'OTHER', label: 'Khác' },
        ],
        compact: true,
      },
      { name: 'dateOfBirth', label: 'Ngày sinh', type: 'date', compact: true },
      {
        name: 'doctorId',
        label: 'Chọn bác sĩ tiếp nhận',
        required: true,
        value: doctors[0].id,
        options: doctors.map(d => ({
          value: d.id,
          label: `${d.fullName || d.user?.fullName} · ${d.specialty} (${d.roomNumber || 'PK'})`,
        })),
      },
      {
        name: 'chiefComplaint',
        label: 'Triệu chứng / Lý do khám (tối thiểu 3 ký tự)',
        type: 'textarea',
        minlength: 3,
        maxlength: 500,
        required: true,
      },
    ],
    onMount: (dialog, form) => {
      const btn = dialog.querySelector('[data-walkin-lookup-btn]');
      const input = dialog.querySelector('#walkInLookupInput');
      const statusEl = dialog.querySelector('[data-walkin-lookup-status]');
      btn?.addEventListener('click', async () => {
        const q = input?.value?.trim();
        if (!q) return;
        statusEl.textContent = 'Đang tra cứu...';
        try {
          const query = /^BN-/i.test(q)
            ? { code: q }
            : /^\d{9}$|^\d{12}$/.test(q)
              ? { idCard: q }
              : { phone: q };
          const p = await apiData('/patients/lookup', { query });
          matchedPatientId = p.id;
          form.elements.fullName.value = p.fullName || '';
          form.elements.phone.value = p.phone || '';
          if (p.gender) form.elements.gender.value = p.gender;
          if (p.dateOfBirth) form.elements.dateOfBirth.value = String(p.dateOfBirth).slice(0, 10);
          statusEl.textContent = `Đã khớp hồ sơ: ${p.fullName} (${p.patientCode})`;
        } catch {
          matchedPatientId = null;
          statusEl.textContent = 'Không tìm thấy hồ sơ cũ; hệ thống sẽ tạo bệnh nhân mới.';
        }
      });
    },
    onSubmit: async values => {
      const body = matchedPatientId
        ? {
            patientId: matchedPatientId,
            doctorId: values.doctorId,
            chiefComplaint: values.chiefComplaint.trim(),
          }
        : {
            fullName: values.fullName.trim(),
            phone: values.phone.trim(),
            gender: values.gender || 'MALE',
            ...(values.dateOfBirth ? { dateOfBirth: values.dateOfBirth } : {}),
            doctorId: values.doctorId,
            chiefComplaint: values.chiefComplaint.trim(),
          };
      return apiData('/reception/walk-in', { method: 'POST', body });
    },
  });

  if (res) {
    showToast(
      `Đã tiếp nhận ${res.patient?.fullName || 'bệnh nhân'}! STT #${String(res.priorityNumber || 1).padStart(2, '0')} · ${res.doctor?.roomNumber || ''}`,
      'success',
    );
    loadReceptionistAppointments();
  }
}

async function openPatientCrudModal(patient = null) {
  const isEdit = Boolean(patient?.id);
  const res = await requestForm({
    title: isEdit ? `Cập nhật hồ sơ ${patient.patientCode}` : 'Tạo hồ sơ bệnh nhân mới',
    confirmLabel: isEdit ? 'Lưu thay đổi' : 'Tạo hồ sơ',
    fields: [
      { name: 'fullName', label: 'Họ và tên', value: patient?.fullName || '', required: true, minlength: 2 },
      { name: 'phone', label: 'Số điện thoại', type: 'tel', value: patient?.phone || '', required: true },
      { name: 'dateOfBirth', label: 'Ngày sinh', type: 'date', value: (patient?.dateOfBirth || '').slice(0, 10), compact: true },
      {
        name: 'gender',
        label: 'Giới tính',
        value: patient?.gender || 'MALE',
        options: [
          { value: 'MALE', label: 'Nam' },
          { value: 'FEMALE', label: 'Nữ' },
          { value: 'OTHER', label: 'Khác' },
        ],
        compact: true,
      },
      { name: 'idCardNumber', label: 'Số CCCD/CMND', value: patient?.idCardNumber || '' },
      { name: 'insuranceNumber', label: 'Số thẻ BHYT', value: patient?.insuranceNumber || '' },
      { name: 'address', label: 'Địa chỉ', value: patient?.address || '' },
      { name: 'allergies', label: 'Dị ứng', type: 'textarea', value: patient?.allergies || '' },
      { name: 'medicalHistory', label: 'Tiền sử bệnh', type: 'textarea', value: patient?.medicalHistory || '' },
    ],
    onSubmit: async values => {
      const body = {
        fullName: values.fullName.trim(),
        phone: values.phone.trim(),
        gender: values.gender,
        ...(values.dateOfBirth ? { dateOfBirth: values.dateOfBirth } : {}),
        ...(values.idCardNumber?.trim() ? { idCardNumber: values.idCardNumber.trim() } : {}),
        ...(values.insuranceNumber?.trim() ? { insuranceNumber: values.insuranceNumber.trim() } : {}),
        ...(values.address?.trim() ? { address: values.address.trim() } : {}),
        ...(values.allergies?.trim() ? { allergies: values.allergies.trim() } : {}),
        ...(values.medicalHistory?.trim() ? { medicalHistory: values.medicalHistory.trim() } : {}),
      };
      if (isEdit) {
        return apiData(`/patients/${patient.id}`, { method: 'PATCH', body });
      }
      return apiData('/patients', { method: 'POST', body });
    },
  });
  if (res) {
    showToast(isEdit ? 'Đã cập nhật hồ sơ bệnh nhân.' : 'Đã tạo hồ sơ bệnh nhân mới.', 'success');
    loadReceptionistPatients();
  }
}

/* ── Thermal 42-col Preview Modal ── */
async function openThermalPreviewModal(invoiceId, invoiceCode) {
  try {
    const text = await fetchThermalText(`/invoices/${invoiceId}/print?format=thermal`);
    await openDetailDialog({
      title: `Bản in nhiệt 42 cột · ${invoiceCode || ''}`,
      subtitle: 'Khổ giấy K80 / 42 ký tự chuẩn máy in hóa đơn nhiệt',
      bodyHtml: `<pre class="thermal-receipt">${escapeHtml(text)}</pre>`,
      footerHtml: `<button type="button" class="btn btn-primary" data-print-thermal>In hóa đơn nhiệt</button>`,
      size: 'sm',
      onMount: dialog => {
        dialog.querySelector('[data-print-thermal]')?.addEventListener('click', () => {
          printThermalContent(text);
        });
      },
    });
  } catch (err) {
    showToast(err.message, 'error');
  }
}

/* ── Admin CRUD Modals ── */
async function openAdminDoctorModal(doctor = null) {
  const isEdit = Boolean(doctor?.id);
  const fields = isEdit
    ? [
        { name: 'specialty', label: 'Chuyên khoa', value: doctor.specialty || 'Đa khoa', options: SPECIALTY_OPTIONS },
        { name: 'roomNumber', label: 'Phòng khám', value: doctor.roomNumber || '' },
        { name: 'consultationFee', label: 'Giá khám (VNĐ)', type: 'number', value: doctor.consultationFee || 200000, min: 1000, required: true },
        { name: 'qualification', label: 'Học vị / Chức danh', value: doctor.qualification || '' },
        { name: 'experienceYears', label: 'Số năm kinh nghiệm', type: 'number', value: doctor.experienceYears || 0, min: 0 },
        {
          name: 'isAvailable',
          label: 'Trạng thái tiếp nhận',
          value: String(doctor.isAvailable !== false),
          options: [
            { value: 'true', label: 'Đang tiếp nhận lịch khám' },
            { value: 'false', label: 'Tạm ngưng tiếp nhận' },
          ],
        },
        { name: 'bio', label: 'Giới thiệu', type: 'textarea', value: doctor.bio || '' },
      ]
    : [
        { name: 'fullName', label: 'Họ tên bác sĩ', required: true, minlength: 2 },
        { name: 'email', label: 'Email đăng nhập', type: 'email', required: true },
        { name: 'password', label: 'Mật khẩu tài khoản', type: 'password', required: true, minlength: 6, hint: 'Gồm chữ hoa, chữ thường và số.' },
        { name: 'specialty', label: 'Chuyên khoa', value: 'Đa khoa', options: SPECIALTY_OPTIONS },
        { name: 'roomNumber', label: 'Phòng khám', placeholder: 'VD: Phòng 205' },
        { name: 'consultationFee', label: 'Giá khám (VNĐ)', type: 'number', value: '200000', min: 1000, required: true },
        { name: 'qualification', label: 'Học vị / Chức danh', placeholder: 'VD: ThS.BS' },
        { name: 'experienceYears', label: 'Số năm kinh nghiệm', type: 'number', value: '5', min: 0 },
      ];

  const res = await requestForm({
    title: isEdit ? `Cập nhật bác sĩ: ${doctor.fullName || doctor.user?.fullName}` : 'Thêm bác sĩ mới',
    confirmLabel: isEdit ? 'Lưu cập nhật' : 'Tạo bác sĩ',
    fields,
    onSubmit: async values => {
      if (isEdit) {
        return apiData(`/doctors/${doctor.id}`, {
          method: 'PATCH',
          body: {
            specialty: values.specialty,
            ...(values.roomNumber?.trim() ? { roomNumber: values.roomNumber.trim() } : {}),
            consultationFee: Number(values.consultationFee),
            ...(values.qualification?.trim() ? { qualification: values.qualification.trim() } : {}),
            experienceYears: Number(values.experienceYears || 0),
            isAvailable: values.isAvailable === 'true',
            ...(values.bio?.trim() ? { bio: values.bio.trim() } : {}),
          },
        });
      }
      return apiData('/doctors', {
        method: 'POST',
        body: {
          fullName: values.fullName.trim(),
          email: values.email.trim(),
          password: values.password,
          specialty: values.specialty,
          ...(values.roomNumber?.trim() ? { roomNumber: values.roomNumber.trim() } : {}),
          consultationFee: Number(values.consultationFee),
          ...(values.qualification?.trim() ? { qualification: values.qualification.trim() } : {}),
          experienceYears: Number(values.experienceYears || 0),
        },
      });
    },
  });

  if (res) {
    showToast(isEdit ? 'Đã cập nhật thông tin bác sĩ.' : 'Đã thêm bác sĩ mới.', 'success');
    loadAdminDoctors();
    ensurePublicDoctors(true);
  }
}

async function openAdminServiceModal(service = null) {
  const isEdit = Boolean(service?.id);
  const res = await requestForm({
    title: isEdit ? `Cập nhật dịch vụ: ${service.code}` : 'Thêm dịch vụ CLS mới',
    confirmLabel: isEdit ? 'Lưu dịch vụ' : 'Tạo dịch vụ',
    fields: [
      { name: 'code', label: 'Mã dịch vụ', value: service?.code || '', required: true, readonly: isEdit, placeholder: 'VD: XN_MOMO' },
      { name: 'name', label: 'Tên dịch vụ', value: service?.name || '', required: true, minlength: 3 },
      { name: 'serviceType', label: 'Nhóm dịch vụ', value: service?.serviceType || 'LAB_TEST', options: SERVICE_TYPE_OPTIONS },
      { name: 'price', label: 'Đơn giá (VNĐ)', type: 'number', value: service?.price ?? 150000, min: 0, required: true },
      { name: 'unit', label: 'Đơn vị tính', value: service?.unit || 'Lần', required: true },
      { name: 'department', label: 'Phòng / Bộ phận thực hiện', value: service?.department || '' },
      { name: 'description', label: 'Mô tả', type: 'textarea', value: service?.description || '' },
    ],
    onSubmit: async values => {
      const body = {
        code: values.code.trim().toUpperCase(),
        name: values.name.trim(),
        serviceType: values.serviceType,
        price: Number(values.price),
        unit: values.unit.trim() || 'Lần',
        ...(values.department?.trim() ? { department: values.department.trim() } : {}),
        ...(values.description?.trim() ? { description: values.description.trim() } : {}),
      };
      if (isEdit) {
        delete body.code;
        return apiData(`/service-orders/catalog/${service.id}`, { method: 'PATCH', body });
      }
      return apiData('/service-orders/catalog', { method: 'POST', body });
    },
  });

  if (res) {
    showToast(isEdit ? 'Đã cập nhật dịch vụ CLS.' : 'Đã thêm dịch vụ CLS mới.', 'success');
    loadAdminServices();
  }
}

async function openAdminMedicineModal(med = null) {
  const isEdit = Boolean(med?.id);
  const rawUnit = String(med?.unit || '').trim();
  const matchedUnitOption = MEDICINE_UNIT_OPTIONS.find(u => u.value === rawUnit.toLowerCase());
  const unitOptions =
    rawUnit && !matchedUnitOption
      ? [...MEDICINE_UNIT_OPTIONS, { value: rawUnit, label: rawUnit }]
      : MEDICINE_UNIT_OPTIONS;
  const initialUnit = matchedUnitOption ? matchedUnitOption.value : rawUnit || 'viên';

  const res = await requestForm({
    title: isEdit ? `Cập nhật thuốc: ${med.code}` : 'Thêm thuốc mới vào kho',
    confirmLabel: isEdit ? 'Lưu thuốc' : 'Thêm thuốc',
    fields: [
      { name: 'code', label: 'Mã thuốc', value: med?.code || '', required: true, readonly: isEdit, placeholder: 'VD: TH_PARA_500' },
      { name: 'name', label: 'Tên thuốc', value: med?.name || '', required: true, minlength: 2 },
      { name: 'activeIngredient', label: 'Hoạt chất', value: med?.activeIngredient || '', required: true, minlength: 2 },
      { name: 'unit', label: 'Đơn vị tính', value: initialUnit, options: unitOptions },
      { name: 'unitPrice', label: 'Đơn giá bán lẻ (VNĐ)', type: 'number', value: med?.unitPrice ?? 2000, min: 0, required: true },
      { name: 'dosageForm', label: 'Dạng bào chế', value: med?.dosageForm || '' },
      { name: 'packaging', label: 'Quy cách đóng gói', value: med?.packaging || '' },
      { name: 'usageInstructions', label: 'Hướng dẫn sử dụng mặc định', type: 'textarea', value: med?.usageInstructions || '' },
    ],
    onSubmit: async values => {
      const body = {
        code: values.code.trim().toUpperCase(),
        name: values.name.trim(),
        unit: values.unit,
        unitPrice: Number(values.unitPrice),
        ...(values.activeIngredient?.trim() ? { activeIngredient: values.activeIngredient.trim() } : {}),
        ...(values.dosageForm?.trim() ? { dosageForm: values.dosageForm.trim() } : {}),
        ...(values.packaging?.trim() ? { packaging: values.packaging.trim() } : {}),
        ...(values.usageInstructions?.trim() ? { usageInstructions: values.usageInstructions.trim() } : {}),
      };
      if (isEdit) {
        delete body.code;
        return apiData(`/prescriptions/medicines/${med.id}`, { method: 'PATCH', body });
      }
      return apiData('/prescriptions/medicines', { method: 'POST', body });
    },
  });

  if (res) {
    showToast(isEdit ? 'Đã cập nhật thông tin thuốc.' : 'Đã thêm thuốc mới.', 'success');
    loadAdminMedicines();
  }
}

/* ============================================================
   EVENT DELEGATION (CLICK, SUBMIT, CHANGE, INPUT)
   ============================================================ */

function setupEventDelegation() {
  const root = document.getElementById('app');
  if (!root) return;

  root.addEventListener('click', async event => {
    const el = event.target.closest('[data-action]');
    if (!el) return;
    const action = el.dataset.action;

    switch (action) {
      case 'navigate':
        closeNavigation();
        navigate(el.dataset.view, el.dataset.role || null, { id: el.dataset.id });
        break;
      case 'close-nav':
        closeNavigation();
        break;
      case 'close-nav-focus-toggle':
        closeNavigation();
        document.getElementById('sidebarToggle')?.focus();
        break;
      case 'toggle-public-menu':
        togglePublicMenu();
        break;
      case 'toggle-workspace-nav':
        toggleWorkspaceNavigation();
        break;
      case 'set-auth-mode':
        setAuthMode(el.dataset.mode);
        break;
      case 'toggle-password-visibility': {
        const input = document.getElementById(el.dataset.target || '');
        if (input) {
          const showing = input.type === 'text';
          input.type = showing ? 'password' : 'text';
          el.setAttribute('aria-pressed', showing ? 'false' : 'true');
          el.setAttribute('aria-label', showing ? 'Hiện mật khẩu' : 'Ẩn mật khẩu');
          el.innerHTML = `<i data-lucide="${showing ? 'eye' : 'eye-off'}" aria-hidden="true"></i><span>${showing ? 'Hiện' : 'Ẩn'}</span>`;
          if (typeof window !== 'undefined' && window.lucide) {
            window.lucide.createIcons({ root: el });
          }
          input.focus();
        }
        break;
      }
      case 'fill-demo-account': {
        const emailInput = document.getElementById('loginEmail');
        const passInput = document.getElementById('loginPass');
        const errEl = document.getElementById('authError');
        if (emailInput) emailInput.value = el.dataset.email || '';
        if (passInput) passInput.value = el.dataset.pass || '';
        if (errEl) errEl.textContent = '';
        showToast(`Đã điền tài khoản ${el.querySelector('strong')?.textContent || 'mẫu'}. Bấm Đăng nhập để tiếp tục.`, 'info');
        document.querySelector('#authForm button[type="submit"]')?.focus();
        break;
      }
      case 'logout':
        handleLogout();
        break;
      case 'open-change-password':
        openChangePasswordModal();
        break;
      case 'print-page':
        window.print();
        break;

      case 'open-workspace-or-appointments': {
        if (AppState.currentUser && AppState.currentRole) {
          navigate(DEFAULT_VIEW_BY_ROLE[AppState.currentRole] || 'landing', AppState.currentRole);
        } else {
          navigate('patient-appointments', 'patient');
        }
        break;
      }

      /* ── Patient Booking & Appointments ── */
      case 'quick-start-booking': {
        AppState.booking = {
          step: 1,
          specialty: null,
          doctorId: null,
          date: getClinicToday(),
          scheduleId: null,
          time: null,
          reason: '',
          slots: [],
        };
        navigate('patient-booking', 'patient');
        break;
      }
      case 'quick-book-specialty': {
        AppState.booking = {
          step: 2,
          specialty: el.dataset.specialty,
          doctorId: null,
          date: getClinicToday(),
          scheduleId: null,
          time: null,
          reason: '',
          slots: [],
        };
        navigate('patient-booking', 'patient');
        showToast(`Đã chọn chuyên khoa ${el.dataset.specialty}. Mời chọn bác sĩ.`, 'info');
        break;
      }
      case 'quick-book-doctor': {
        const doc = AppState.publicDoctors.find(d => d.id === el.dataset.id);
        AppState.booking = {
          step: 3,
          specialty: doc?.specialty || null,
          doctorId: el.dataset.id,
          date: getClinicToday(),
          scheduleId: null,
          time: null,
          reason: '',
          slots: [],
        };
        navigate('patient-booking', 'patient');
        break;
      }
      case 'select-booking-specialty':
        AppState.booking.specialty = el.dataset.specialty;
        AppState.booking.doctorId = null;
        AppState.booking.scheduleId = null;
        AppState.booking.time = null;
        render();
        break;
      case 'select-booking-doctor':
        AppState.booking.doctorId = el.dataset.id;
        AppState.booking.scheduleId = null;
        AppState.booking.time = null;
        AppState.booking.slots = [];
        render();
        break;
      case 'select-booking-slot':
        AppState.booking.scheduleId = el.dataset.id;
        AppState.booking.time = el.dataset.time;
        render();
        break;
      case 'booking-prev':
        if (AppState.booking.step > 1) {
          AppState.booking.step -= 1;
          render();
        }
        break;
      case 'booking-next': {
        const step = AppState.booking.step;
        if (step === 1 && !AppState.booking.specialty) return;
        if (step === 2 && !AppState.booking.doctorId) return;
        if (step === 2) {
          AppState.booking.step = 3;
          render();
          loadBookingSlots();
          return;
        }
        if (step === 3) {
          if (!AppState.booking.scheduleId) {
            showToast('Vui lòng chọn khung giờ trống.', 'warning');
            return;
          }
          if (String(AppState.booking.reason || '').trim().length < 5) {
            showToast('Vui lòng nhập triệu chứng / lý do khám ít nhất 5 ký tự.', 'warning');
            return;
          }
        }
        AppState.booking.step = Math.min(4, step + 1);
        render();
        break;
      }
      case 'confirm-booking':
        confirmPatientBooking();
        break;
      case 'refresh-patient-appointments':
        loadPatientAppointments();
        break;
      case 'page-patient-appointments':
        AppState.patient.appointmentsList.page = Number(el.dataset.page || 1);
        loadPatientAppointments();
        break;
      case 'view-appointment-slip': {
        const apt =
          AppState.patient.appointmentsList.items.find(a => a.id === el.dataset.id) ||
          AppState.patient.appointments.find(a => a.id === el.dataset.id);
        if (apt) {
          AppState.lastCreatedAppointment = apt;
          AppState.booking.step = 5;
          navigate('patient-booking', 'patient');
        }
        break;
      }
      case 'reschedule-appointment':
        openRescheduleDialog(el.dataset.id);
        break;
      case 'cancel-appointment':
        handleCancelAppointment(el.dataset.id);
        break;
      case 'view-appointment-result':
        openAppointmentResultModal(el.dataset.id);
        break;
      case 'download-invoice-pdf':
        try {
          await downloadPdfBlob(
            `/invoices/${el.dataset.id}/print?format=pdf`,
            `hoa-don-${el.dataset.code || el.dataset.id}.pdf`,
          );
          showToast('Đang tải hóa đơn PDF...', 'success');
        } catch (err) {
          showToast(err.message, 'error');
        }
        break;

      /* ── Receptionist ── */
      case 'refresh-receptionist-apts':
        loadReceptionistAppointments();
        break;
      case 'page-receptionist-apts':
        AppState.receptionist.filters.page = Number(el.dataset.page || 1);
        loadReceptionistAppointments();
        break;
      case 'checkin-appointment':
        try {
          const data = await apiData('/reception/check-in', {
            method: 'POST',
            body: { appointmentId: el.dataset.id },
          });
          showToast(
            `Check-in thành công! Số thứ tự: #${String(data.priorityNumber || 1).padStart(2, '0')}`,
            'success',
          );
          loadReceptionistAppointments();
        } catch (err) {
          showToast(err.message, 'error');
        }
        break;
      case 'open-walk-in-modal':
        openWalkInModal();
        break;
      case 'refresh-receptionist-patients':
        loadReceptionistPatients();
        break;
      case 'page-receptionist-patients':
        AppState.receptionist.patientPage = Number(el.dataset.page || 1);
        loadReceptionistPatients();
        break;
      case 'open-create-patient-modal':
        openPatientCrudModal(null);
        break;
      case 'open-edit-patient-modal': {
        const pt = AppState.receptionist.patients.find(p => p.id === el.dataset.id);
        if (pt) openPatientCrudModal(pt);
        break;
      }

      /* ── Doctor ── */
      case 'refresh-doctor-queue':
        loadDoctorQueue();
        break;
      case 'doctor-call-next': {
        const queue = AppState.doctor.queueData?.queue || [];
        const target =
          queue.find(q => q.examinationStatus === 'IN_PROGRESS') ||
          queue.find(q => q.examinationStatus === 'WAITING' || q.status === 'CHECKED_IN');
        if (!target) {
          showToast('Hàng đợi khám hiện đang trống.', 'info');
          return;
        }
        const id = target.examinationId || target.appointmentId;
        const kind = target.examinationId ? 'exam' : 'appointment';
        navigate('doctor-examination', 'doctor', { id, kind });
        break;
      }
      case 'open-examination':
        navigate('doctor-examination', 'doctor', { id: el.dataset.id, kind: el.dataset.kind || 'exam' });
        break;
      case 'refresh-doctor-schedules':
        loadDoctorSchedules();
        break;
      case 'delete-doctor-schedule': {
        const ok = await confirmAction('Xóa khung giờ trống?', 'Khung giờ này sẽ bị xóa khỏi lịch trực của bạn.', 'Xóa slot');
        if (!ok) return;
        try {
          await apiData(`/doctors/schedules/${el.dataset.id}`, { method: 'DELETE' });
          showToast('Đã xóa khung giờ làm việc.', 'success');
          loadDoctorSchedules();
        } catch (err) {
          showToast(err.message, 'error');
        }
        break;
      }
      case 'start-examination':
        try {
          await apiData(`/examinations/${el.dataset.id}/start`, { method: 'POST' });
          showToast('Đã bắt đầu phiên khám bệnh.', 'success');
          await loadDoctorExamination(el.dataset.id, 'exam');
        } catch (err) {
          showToast(err.message, 'error');
        }
        break;
      case 'manual-save-draft':
        clearTimeout(autoSaveTimer);
        saveExamDraftNow(el.dataset.id, { showSuccessToast: true });
        break;
      case 'open-add-cls':
        openAddClsModal(el.dataset.id);
        break;
      case 'refresh-exam-cls':
        loadDoctorExamination(el.dataset.id, 'exam');
        break;
      case 'cancel-cls-order': {
        const ok = await confirmAction('Hủy chỉ định CLS?', 'Chỉ định chưa thu tiền sẽ bị hủy khỏi phiếu khám.', 'Hủy chỉ định');
        if (!ok) return;
        try {
          await apiData(`/service-orders/${el.dataset.id}`, { method: 'DELETE' });
          showToast('Đã hủy chỉ định CLS.', 'warning');
          await loadDoctorExamination(el.dataset.examid || AppState.doctor.activeExamId, 'exam');
        } catch (err) {
          showToast(err.message, 'error');
        }
        break;
      }
      case 'open-add-medicine':
        openAddMedicineModal(el.dataset.id);
        break;
      case 'doctor-remove-medicine':
        handleRemoveDoctorMedicine(
          el.dataset.examid || AppState.doctor.activeExamId,
          el.dataset.index,
          el.dataset.id,
        );
        break;
      case 'complete-and-lock-exam':
        handleCompleteAndLockExam(el.dataset.id);
        break;

      /* ── Technician ── */
      case 'refresh-tech-queue':
        loadTechnicianQueue();
        break;
      case 'page-tech-queue':
        AppState.technician.filters.page = Number(el.dataset.page || 1);
        loadTechnicianQueue();
        break;
      case 'tech-start-order':
        try {
          await apiData(`/service-orders/${el.dataset.id}/status`, {
            method: 'PATCH',
            body: { status: 'IN_PROGRESS' },
          });
          showToast('Đã nhận thực hiện chỉ định CLS.', 'success');
          loadTechnicianQueue();
        } catch (err) {
          showToast(err.message, 'error');
        }
        break;
      case 'tech-enter-result':
        openTechEnterResultModal(el.dataset.id);
        break;
      case 'tech-view-result':
        openTechViewResultModal(el.dataset.id);
        break;

      /* ── Cashier ── */
      case 'refresh-cashier-invoices':
        loadCashierInvoices();
        break;
      case 'page-cashier-invoices':
        AppState.cashier.filters.page = Number(el.dataset.page || 1);
        loadCashierInvoices();
        break;
      case 'open-cashier-invoice':
        navigate('cashier-invoice', 'cashier', { id: el.dataset.id });
        break;
      case 'open-thermal-preview':
        openThermalPreviewModal(el.dataset.id, el.dataset.code);
        break;
      case 'select-cashier-method':
        AppState.cashier.paymentMethod = el.dataset.method;
        render();
        break;
      case 'cashier-pay-cls': {
        const examId = el.dataset.examid;
        const invoiceId = el.dataset.invoiceid;
        try {
          await apiData(`/service-orders/examination/${examId}/pay`, {
            method: 'POST',
            body: {
              examinationId: examId,
              paymentMethod: 'CASH',
            },
          });
          showToast('Đã thu trước tiền CLS và cập nhật vào hóa đơn!', 'success');
          await loadCashierInvoiceDetail(invoiceId);
        } catch (err) {
          showToast(err.message, 'error');
        }
        break;
      }
      case 'cashier-confirm-pay': {
        const invoiceId = el.dataset.id;
        const method = AppState.cashier.paymentMethod || 'CASH';
        const ref = AppState.cashier.paymentReference?.trim();
        try {
          const payRes = await apiData(`/invoices/${invoiceId}/pay`, {
            method: 'PATCH',
            body: {
              paymentMethod: method,
              ...(method === 'POS_CARD' && ref ? { paymentReference: ref } : {}),
            },
          });
          showToast(
            `Quyết toán thành công! Mã giao dịch: ${payRes?.transaction?.transactionCode || ''}`,
            'success',
          );
          await loadCashierInvoiceDetail(invoiceId);
        } catch (err) {
          showToast(err.message, 'error');
        }
        break;
      }
      case 'discharge-invoice':
        try {
          await apiData(`/invoices/${el.dataset.id}/discharge`, { method: 'PATCH' });
          showToast('Đã xác nhận xuất viện thành công!', 'success');
          if (AppState.currentView === 'cashier-invoice') loadCashierInvoiceDetail(el.dataset.id);
          else if (AppState.currentView === 'pharmacist-dashboard') loadPharmacyQueue();
        } catch (err) {
          showToast(err.message, 'error');
        }
        break;

      /* ── Pharmacist ── */
      case 'refresh-pharmacy-queue':
        loadPharmacyQueue();
        break;
      case 'page-pharmacy-queue':
        AppState.pharmacist.filters.page = Number(el.dataset.page || 1);
        loadPharmacyQueue();
        break;
      case 'pharmacy-advance-status':
        try {
          await apiData(`/invoices/pharmacy/prescriptions/${el.dataset.id}/status`, {
            method: 'PATCH',
            body: { status: el.dataset.status },
          });
          showToast('Đã cập nhật trạng thái cấp phát thuốc.', 'success');
          loadPharmacyQueue();
        } catch (err) {
          showToast(err.message, 'error');
        }
        break;

      /* ── Admin / Manager ── */
      case 'switch-admin-tab':
        AppState.admin.tab = el.dataset.tab;
        render();
        loadAdminTabData();
        break;
      case 'refresh-admin-overview':
        loadAdminOverview();
        break;
      case 'refresh-admin-doctors':
        loadAdminDoctors();
        break;
      case 'page-admin-doctors':
        AppState.admin.doctorsPage = Number(el.dataset.page || 1);
        loadAdminDoctors();
        break;
      case 'open-add-doctor-modal':
        openAdminDoctorModal(null);
        break;
      case 'open-edit-doctor-modal': {
        const d = AppState.admin.doctors.find(doc => doc.id === el.dataset.id);
        if (d) openAdminDoctorModal(d);
        break;
      }
      case 'refresh-admin-schedules':
        loadAdminSchedules();
        break;
      case 'admin-delete-schedule': {
        const ok = await confirmAction('Xóa khung giờ trực?', 'Khung giờ chưa có người đặt sẽ bị xóa.', 'Xóa slot');
        if (!ok) return;
        try {
          await apiData(`/doctors/schedules/${el.dataset.id}`, { method: 'DELETE' });
          showToast('Đã xóa slot lịch trực.', 'success');
          loadAdminSchedules();
        } catch (err) {
          showToast(err.message, 'error');
        }
        break;
      }
      case 'refresh-admin-services':
        loadAdminServices();
        break;
      case 'page-admin-services':
        AppState.admin.servicesPage = Number(el.dataset.page || 1);
        loadAdminServices();
        break;
      case 'open-add-service-modal':
        openAdminServiceModal(null);
        break;
      case 'open-edit-service-modal': {
        const svc = AppState.admin.services.find(s => s.id === el.dataset.id);
        if (svc) openAdminServiceModal(svc);
        break;
      }
      case 'delete-admin-service': {
        const ok = await confirmAction('Ngừng áp dụng dịch vụ CLS?', 'Dịch vụ này sẽ chuyển trạng thái ngừng phục vụ.', 'Ngừng dịch vụ');
        if (!ok) return;
        try {
          await apiData(`/service-orders/catalog/${el.dataset.id}`, { method: 'DELETE' });
          showToast('Đã ngừng dịch vụ CLS.', 'warning');
          loadAdminServices();
        } catch (err) {
          showToast(err.message, 'error');
        }
        break;
      }
      case 'refresh-admin-medicines':
        loadAdminMedicines();
        break;
      case 'page-admin-medicines':
        AppState.admin.medicinesPage = Number(el.dataset.page || 1);
        loadAdminMedicines();
        break;
      case 'open-add-medicine-catalog-modal':
        openAdminMedicineModal(null);
        break;
      case 'open-edit-medicine-catalog-modal': {
        const med = AppState.admin.medicines.find(m => m.id === el.dataset.id);
        if (med) openAdminMedicineModal(med);
        break;
      }
    }
  });

  root.addEventListener('submit', async event => {
    const form = event.target.closest('[data-submit-action]');
    if (!form) return;
    event.preventDefault();
    const action = form.dataset.submitAction;

    switch (action) {
      case 'auth-submit':
        handleLogin();
        break;

      case 'save-patient-profile': {
        const id = form.dataset.id;
        const fd = new FormData(form);
        const body = {
          fullName: String(fd.get('fullName') || '').trim(),
          phone: String(fd.get('phone') || '').trim(),
          gender: String(fd.get('gender') || 'MALE'),
        };
        for (const opt of [
          'dateOfBirth',
          'idCardNumber',
          'insuranceNumber',
          'bloodType',
          'address',
          'emergencyContactName',
          'emergencyContactPhone',
          'allergies',
          'chronicDiseases',
          'medicalHistory',
        ]) {
          const val = String(fd.get(opt) || '').trim();
          if (val) body[opt] = val;
        }
        try {
          const updated = await apiData(`/patients/${id}`, { method: 'PATCH', body });
          AppState.patient.profile = updated;
          if (AppState.currentUser) AppState.currentUser.fullName = updated.fullName;
          showToast('Đã lưu hồ sơ sức khỏe thành công.', 'success');
          render();
        } catch (err) {
          showToast(err.message, 'error');
        }
        break;
      }

      case 'quick-checkin': {
        const bookingCode = String(new FormData(form).get('bookingCode') || '').trim();
        if (!bookingCode) return;
        try {
          const data = await apiData('/reception/check-in', {
            method: 'POST',
            body: { bookingCode },
          });
          showToast(
            `Check-in thành công cho ${data.appointment?.patient?.fullName || bookingCode}! STT #${String(data.priorityNumber || 1).padStart(2, '0')}`,
            'success',
          );
          form.reset();
          loadReceptionistAppointments();
        } catch (err) {
          showToast(err.message, 'error');
        }
        break;
      }

      case 'doctor-bulk-schedule': {
        const doc = await resolveCurrentDoctorProfile();
        if (!doc?.id) {
          showToast('Không xác định được hồ sơ bác sĩ.', 'error');
          return;
        }
        const fd = new FormData(form);
        try {
          const created = await apiData('/doctors/schedules/bulk', {
            method: 'POST',
            body: {
              doctorId: doc.id,
              workDate: String(fd.get('workDate')),
              shiftStartTime: String(fd.get('shiftStartTime')),
              shiftEndTime: String(fd.get('shiftEndTime')),
              slotDurationMinutes: Number(fd.get('slotDurationMinutes') || 30),
              maxPatientsPerSlot: Number(fd.get('maxPatientsPerSlot') || 3),
              ...(String(fd.get('roomNumber') || '').trim()
                ? { roomNumber: String(fd.get('roomNumber')).trim() }
                : {}),
            },
          });
          AppState.doctor.scheduleDate = String(fd.get('workDate'));
          showToast(`Đã tạo ${(created || []).length} khung giờ khám mới.`, 'success');
          loadDoctorSchedules();
        } catch (err) {
          showToast(err.message, 'error');
        }
        break;
      }

      case 'admin-bulk-schedule': {
        const doctorId = form.dataset.doctorId;
        const fd = new FormData(form);
        try {
          const created = await apiData('/doctors/schedules/bulk', {
            method: 'POST',
            body: {
              doctorId,
              workDate: String(fd.get('workDate')),
              shiftStartTime: String(fd.get('shiftStartTime')),
              shiftEndTime: String(fd.get('shiftEndTime')),
              slotDurationMinutes: Number(fd.get('slotDurationMinutes') || 30),
              maxPatientsPerSlot: Number(fd.get('maxPatientsPerSlot') || 3),
              ...(String(fd.get('roomNumber') || '').trim()
                ? { roomNumber: String(fd.get('roomNumber')).trim() }
                : {}),
            },
          });
          AppState.admin.scheduleDate = String(fd.get('workDate'));
          showToast(`Đã mở ${(created || []).length} slot khám cho bác sĩ.`, 'success');
          loadAdminSchedules();
        } catch (err) {
          showToast(err.message, 'error');
        }
        break;
      }

      case 'cashier-apply-discount': {
        const examId = form.dataset.examId;
        const invoiceId = form.dataset.invoiceId;
        const fd = new FormData(form);
        try {
          await apiData(`/invoices/generate-from-examination/${examId}`, {
            method: 'POST',
            body: {
              insuranceCovered: Number(fd.get('insuranceCovered') || 0),
              discountAmount: Number(fd.get('discountAmount') || 0),
            },
          });
          showToast('Đã cập nhật khấu trừ BHYT / giảm giá trên hóa đơn.', 'success');
          loadCashierInvoiceDetail(invoiceId);
        } catch (err) {
          showToast(err.message, 'error');
        }
        break;
      }
    }
  });

  root.addEventListener('change', event => {
    const el = event.target.closest('[data-change-action]');
    if (!el) return;
    const action = el.dataset.changeAction;

    switch (action) {
      case 'select-booking-date':
        AppState.booking.date = el.value;
        AppState.booking.scheduleId = null;
        AppState.booking.time = null;
        loadBookingSlots();
        break;
      case 'filter-patient-appointments':
        AppState.patient.appointmentsList.statusFilter = el.value;
        AppState.patient.appointmentsList.page = 1;
        loadPatientAppointments();
        break;
      case 'rec-filter-change':
        AppState.receptionist.filters[el.dataset.filter] = el.value;
        AppState.receptionist.filters.page = 1;
        loadReceptionistAppointments();
        break;
      case 'rec-patient-search':
        AppState.receptionist.patientSearch = el.value;
        AppState.receptionist.patientPage = 1;
        loadReceptionistPatients();
        break;
      case 'doctor-queue-date':
        AppState.doctor.queueDate = el.value;
        loadDoctorQueue();
        break;
      case 'doctor-schedule-filter-date':
        AppState.doctor.scheduleDate = el.value;
        loadDoctorSchedules();
        break;
      case 'tech-filter-change':
        AppState.technician.filters[el.dataset.filter] = el.value;
        AppState.technician.filters.page = 1;
        loadTechnicianQueue();
        break;
      case 'cashier-filter-change':
        AppState.cashier.filters[el.dataset.filter] = el.value;
        AppState.cashier.filters.page = 1;
        loadCashierInvoices();
        break;
      case 'pharmacy-filter-change':
        AppState.pharmacist.filters[el.dataset.filter] = el.value;
        AppState.pharmacist.filters.page = 1;
        loadPharmacyQueue();
        break;
      case 'admin-overview-filter':
        AppState.admin.overviewFilters[el.dataset.filter] = el.value;
        loadAdminOverview();
        break;
      case 'admin-sched-doctor':
        AppState.admin.scheduleDoctorId = el.value;
        loadAdminSchedules();
        break;
      case 'admin-sched-date':
        AppState.admin.scheduleDate = el.value;
        loadAdminSchedules();
        break;
    }
  });

  root.addEventListener('input', event => {
    const el = event.target.closest('[data-input-action]');
    if (!el) return;
    const action = el.dataset.inputAction;

    switch (action) {
      case 'update-booking-reason': {
        AppState.booking.reason = el.value;
        const nextBtn = document.querySelector('.wizard-actions .btn-primary');
        if (nextBtn) {
          nextBtn.disabled = !AppState.booking.scheduleId || el.value.trim().length < 5;
        }
        break;
      }
      case 'exam-auto-save':
        scheduleExamAutoSave(el.dataset.id);
        break;
      case 'cashier-cash-input': {
        AppState.cashier.cashReceived = el.value;
        const received = Number(el.value || 0);
        const due = Number(el.dataset.due || 0);
        const change = received - due;
        const changeEl = document.getElementById('changeAmount');
        if (changeEl) {
          changeEl.textContent =
            change >= 0
              ? `${change.toLocaleString('vi-VN')} VNĐ`
              : `Còn thiếu: ${Math.abs(change).toLocaleString('vi-VN')} VNĐ`;
          changeEl.style.color = change >= 0 ? 'var(--success)' : 'var(--danger)';
        }
        break;
      }
      case 'cashier-pos-ref':
        AppState.cashier.paymentReference = el.value;
        break;
    }
  });
}

/* ============================================================
   COMPATIBILITY BRIDGE & BOOTSTRAP
   ============================================================ */

bindAuthApp({
  state: AppState,
  navigate,
  render,
  showToast,
  resetSessionState,
  prepareLogout,
});

if (typeof window !== 'undefined') {
  window.AppState = AppState;
  window.AUTH_ROLES = AUTH_ROLES;
  window.AUTH_STORAGE_KEY = AUTH_STORAGE_KEY;
  window.navigate = navigate;
  window.render = render;
  window.handleLogout = handleLogout;
  window.handleLogin = handleLogin;
  window.setAuthMode = setAuthMode;
  window.authRequest = authRequest;
  window.saveAuthTokens = saveAuthTokens;
  window.showToast = showToast;
  window.formatDate = formatDate;
  window.money = money;
  Object.defineProperty(window, 'authTokens', {
    configurable: true,
    get: () => getAuthTokens(),
  });
}

window.addEventListener('hashchange', () => {
  const { view, params } = parseHash();
  if (view && view !== AppState.currentView) {
    navigate(view, null, params, { updateHash: false });
  }
});

document.addEventListener('DOMContentLoaded', async () => {
  bindGlobalUiEvents();
  setupEventDelegation();
  if (getAuthTokens()?.accessToken) {
    await restoreAuth();
  }
  const { view, params } = parseHash();
  if (view === 'login' && AppState.currentUser && AppState.currentRole) {
    navigate(DEFAULT_VIEW_BY_ROLE[AppState.currentRole] || 'landing', AppState.currentRole);
    return;
  }
  if (
    AppState.currentUser &&
    AppState.currentRole &&
    view !== 'landing' &&
    view.split('-')[0] !== AppState.currentRole
  ) {
    showToast('Tài khoản không có quyền truy cập mục này.', 'warning');
    navigate(DEFAULT_VIEW_BY_ROLE[AppState.currentRole] || 'landing', AppState.currentRole);
    return;
  }
  navigate(view, null, params, { updateHash: false });
});
