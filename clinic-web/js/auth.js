/* Authentication state, 8 backend roles -> 7 workspaces mapping & session restoration. */
import {
  AUTH_STORAGE_KEY,
  apiRequest,
  getAuthTokens,
  saveAuthTokens,
  registerSessionExpiredHandler,
} from './api.js';

export { AUTH_STORAGE_KEY, getAuthTokens, saveAuthTokens };

export const AUTH_ROLES = {
  PATIENT: 'patient',
  RECEPTIONIST: 'receptionist',
  DOCTOR: 'doctor',
  TECHNICIAN: 'technician',
  CASHIER: 'cashier',
  PHARMACIST: 'pharmacist',
  ADMIN: 'admin',
  MANAGER: 'admin',
};

export const DEFAULT_VIEW_BY_ROLE = {
  patient: 'patient-dashboard',
  receptionist: 'receptionist-dashboard',
  doctor: 'doctor-dashboard',
  technician: 'technician-dashboard',
  cashier: 'cashier-dashboard',
  pharmacist: 'pharmacist-dashboard',
  admin: 'admin-dashboard',
};

export const ROLE_LABELS = {
  PATIENT: 'Bệnh nhân',
  RECEPTIONIST: 'Lễ tân',
  DOCTOR: 'Bác sĩ',
  TECHNICIAN: 'Kỹ thuật viên CLS',
  CASHIER: 'Thu ngân',
  PHARMACIST: 'Dược sĩ Nhà thuốc',
  ADMIN: 'Quản trị viên',
  MANAGER: 'Quản lý',
};

let authBusy = false;
let appBridge = null;

export function bindAuthApp(bridge) {
  appBridge = bridge;
  registerSessionExpiredHandler(() => {
    if (!appBridge) return;
    appBridge.resetSessionState();
    appBridge.navigate('login');
  });
}

export async function authRequest(path, body, authenticated = false, retry = true) {
  const clean = path.startsWith('/') ? path.slice(1) : path;
  const result = await apiRequest(`/auth/${clean}`, {
    method: body === undefined ? 'GET' : 'POST',
    body,
    auth: authenticated,
    retry,
  });
  return result.data;
}

export function setAuthMode(mode) {
  if (authBusy || !appBridge) return;
  appBridge.state.authMode = mode;
  appBridge.render();
}

export function enterAccount(user, redirect = true) {
  if (!appBridge) return;
  const workspaceRole = AUTH_ROLES[user?.role];
  if (!workspaceRole) {
    throw new Error('Vai trò này chưa có màn hình làm việc. Vui lòng liên hệ quản trị viên.');
  }
  const state = appBridge.state;
  state.currentUser = user;
  state.currentRole = workspaceRole;
  if (redirect) {
    const next = state.afterLogin;
    state.afterLogin = null;
    const defaultView = DEFAULT_VIEW_BY_ROLE[workspaceRole] || 'landing';
    appBridge.navigate(next?.startsWith(`${workspaceRole}-`) ? next : defaultView, workspaceRole);
  } else {
    appBridge.render();
  }
}

export async function handleLogin() {
  if (!appBridge) return;
  const state = appBridge.state;
  const form = document.getElementById('authForm');
  if (authBusy || !form?.reportValidity()) return;

  const registering = state.authMode === 'register';
  const fields = new FormData(form);
  const body = {
    email: String(fields.get('email') || '').trim(),
    password: String(fields.get('password') || ''),
  };
  const error = document.getElementById('authError');
  if (error) error.textContent = '';

  if (registering) {
    body.fullName = String(fields.get('fullName') || '').trim();
    if (body.fullName.length < 2 || !/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).+$/.test(body.password)) {
      if (error) {
        error.textContent = 'Họ tên cần ít nhất 2 ký tự. Mật khẩu cần chữ hoa, chữ thường và chữ số.';
      }
      return;
    }
    if (body.password !== String(fields.get('confirmation') || '')) {
      if (error) error.textContent = 'Mật khẩu xác nhận chưa khớp.';
      return;
    }
  }

  authBusy = true;
  const submit = form.querySelector('[type="submit"]');
  if (submit) submit.disabled = true;
  form.setAttribute('aria-busy', 'true');

  try {
    const session = await authRequest(registering ? 'register' : 'login', body, false);
    state.isLoggingOut = false;
    saveAuthTokens(session.tokens);
    enterAccount(session.user, true);
    appBridge.showToast(
      registering ? 'Đăng ký tài khoản thành công.' : 'Đăng nhập thành công.',
      'success',
    );
  } catch (failure) {
    saveAuthTokens(null);
    if (error) error.textContent = failure.message;
  } finally {
    authBusy = false;
    if (submit) submit.disabled = false;
    form.removeAttribute('aria-busy');
  }
}

export async function restoreAuth() {
  if (!appBridge) return;
  const state = appBridge.state;
  try {
    const tokens = getAuthTokens();
    if (!tokens?.accessToken) return;
    authBusy = true;
    state.isLoggingOut = false;
    const user = await authRequest('profile', undefined, true);
    const shouldRedirect =
      state.currentView === 'login' ||
      (state.currentView !== 'landing' &&
        state.currentView.split('-')[0] !== AUTH_ROLES[user.role]);
    enterAccount(user, shouldRedirect);
  } catch {
    saveAuthTokens(null);
    appBridge.showToast('Không thể khôi phục phiên. Vui lòng đăng nhập lại.', 'warning');
  } finally {
    authBusy = false;
  }
}

export async function handleLogout() {
  if (!appBridge || authBusy) return;
  authBusy = true;
  let failed = false;
  try {
    await appBridge.prepareLogout?.();
    const tokens = getAuthTokens();
    if (tokens?.accessToken) {
      await authRequest('logout', {}, true, false);
    }
  } catch {
    failed = true;
  } finally {
    saveAuthTokens(null);
    appBridge.resetSessionState();
    authBusy = false;
    appBridge.navigate('login');
  }
  if (failed) {
    appBridge.showToast(
      'Đã thoát trên trình duyệt; chưa xác nhận thu hồi phiên trên máy chủ.',
      'warning',
    );
  }
}
