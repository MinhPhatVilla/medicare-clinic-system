/* Unified API client, token refresh rotation, pagination normalization, PDF/thermal print & SSE fetch stream. */

export const API_BASE =
  (typeof window !== 'undefined' && window.ANTAM_API_BASE) || 'http://localhost:3000/api/v1';

export const AUTH_STORAGE_KEY = 'antam.auth.tokens';

let cachedTokens = null;
let refreshInFlight = null;
let sessionExpiredHandler = null;

export class ApiError extends Error {
  constructor(message, { status = 0, errors = null, payload = null } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.errors = errors;
    this.payload = payload;
  }
}

export function getClinicToday() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

export function addDaysClinicDate(baseDateStr, days) {
  const base = baseDateStr ? new Date(`${baseDateStr}T12:00:00+07:00`) : new Date();
  base.setUTCDate(base.getUTCDate() + Number(days || 0));
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(base);
}

export function registerSessionExpiredHandler(fn) {
  sessionExpiredHandler = fn;
}

export function getAuthTokens() {
  if (cachedTokens) return cachedTokens;
  try {
    const raw = sessionStorage.getItem(AUTH_STORAGE_KEY);
    cachedTokens = raw ? JSON.parse(raw) : null;
  } catch {
    cachedTokens = null;
  }
  return cachedTokens;
}

export function saveAuthTokens(tokens) {
  cachedTokens = tokens || null;
  try {
    if (tokens) sessionStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(tokens));
    else sessionStorage.removeItem(AUTH_STORAGE_KEY);
  } catch {
    /* Session continues in memory when storage is restricted. */
  }
  return cachedTokens;
}

function buildUrl(path, query) {
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  const url = new URL(`${API_BASE}${cleanPath}`);
  if (query && typeof query === 'object') {
    for (const [key, value] of Object.entries(query)) {
      if (value === undefined || value === null || value === '') continue;
      url.searchParams.set(key, String(value));
    }
  }
  return url.toString();
}

function formatErrorMessage(payload, fallback = 'Yêu cầu chưa thành công. Vui lòng thử lại.') {
  if (!payload) return fallback;
  if (Array.isArray(payload.errors) && payload.errors.length > 0) {
    const first = payload.errors[0];
    if (first?.message) {
      return first.field ? `${first.field}: ${first.message}` : first.message;
    }
  }
  return payload.message || fallback;
}

export async function refreshAccessToken() {
  const current = getAuthTokens();
  if (!current?.refreshToken) {
    throw new ApiError('Phiên đăng nhập đã hết hạn.', { status: 401 });
  }
  if (!refreshInFlight) {
    refreshInFlight = (async () => {
      let response;
      try {
        response = await fetch(buildUrl('/auth/refresh'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ refreshToken: current.refreshToken }),
          signal: AbortSignal.timeout(15000),
        });
      } catch {
        throw new ApiError('Không kết nối được máy chủ. Vui lòng kiểm tra backend và thử lại.', {
          status: 0,
        });
      }
      const result = await response.json().catch(() => null);
      if (!response.ok || !result?.success || !result?.data?.accessToken) {
        saveAuthTokens(null);
        sessionExpiredHandler?.();
        throw new ApiError(formatErrorMessage(result, 'Phiên đăng nhập đã hết hạn.'), {
          status: response.status,
          payload: result,
        });
      }
      saveAuthTokens({
        accessToken: result.data.accessToken,
        refreshToken: result.data.refreshToken || current.refreshToken,
      });
      return getAuthTokens();
    })().finally(() => {
      refreshInFlight = null;
    });
  }
  return refreshInFlight;
}

export async function apiRequest(
  path,
  { method = 'GET', query, body, auth = true, retry = true, timeoutMs = 15000 } = {},
) {
  const url = buildUrl(path, query);
  const tokens = getAuthTokens();
  let response;
  try {
    response = await fetch(url, {
      method,
      headers: {
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(auth ? { Authorization: `Bearer ${tokens?.accessToken || ''}` } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (err) {
    if (err?.name === 'AbortError' || err?.name === 'TimeoutError') {
      throw new ApiError('Không kết nối được máy chủ (hết thời gian chờ). Vui lòng thử lại.', {
        status: 0,
      });
    }
    throw new ApiError('Không kết nối được máy chủ. Vui lòng kiểm tra backend và thử lại.', {
      status: 0,
    });
  }

  if (response.status === 401 && auth && retry && getAuthTokens()?.refreshToken) {
    await refreshAccessToken();
    return apiRequest(path, { method, query, body, auth: true, retry: false, timeoutMs });
  }

  const result = await response.json().catch(() => null);
  if (!response.ok || result?.success === false) {
    throw new ApiError(formatErrorMessage(result), {
      status: response.status,
      errors: result?.errors || null,
      payload: result,
    });
  }
  return result;
}

export async function apiData(path, options = {}) {
  const result = await apiRequest(path, options);
  return result?.data;
}

export function normalizePaginated(resp) {
  const fallback = { page: 1, limit: 10, total: 0, totalPages: 1 };
  if (!resp) return { items: [], pagination: fallback };

  if (Array.isArray(resp.data)) {
    const meta = resp.meta || {};
    return {
      items: resp.data,
      pagination: {
        page: Number(meta.page || 1),
        limit: Number(meta.limit || resp.data.length || 10),
        total: Number(meta.total ?? resp.data.length),
        totalPages: Math.max(1, Number(meta.totalPages || 1)),
      },
    };
  }

  if (Array.isArray(resp.data?.items)) {
    const p = resp.data.pagination || {};
    return {
      items: resp.data.items,
      pagination: {
        page: Number(p.page || 1),
        limit: Number(p.limit || 10),
        total: Number(p.total ?? resp.data.items.length),
        totalPages: Math.max(1, Number(p.totalPages || 1)),
      },
    };
  }

  if (Array.isArray(resp.data?.queue)) {
    const p = resp.data.pagination || {};
    return {
      items: resp.data.queue,
      pagination: {
        page: Number(p.page || 1),
        limit: Number(p.limit || 10),
        total: Number(p.total ?? resp.data.queue.length),
        totalPages: Math.max(1, Number(p.totalPages || 1)),
      },
    };
  }

  if (Array.isArray(resp.items)) {
    return { items: resp.items, pagination: resp.pagination || fallback };
  }

  return { items: [], pagination: fallback };
}

async function fetchAuthorizedRaw(path, { accept, retry = true } = {}) {
  const tokens = getAuthTokens();
  let response;
  try {
    response = await fetch(buildUrl(path), {
      method: 'GET',
      headers: {
        ...(accept ? { Accept: accept } : {}),
        Authorization: `Bearer ${tokens?.accessToken || ''}`,
      },
      signal: AbortSignal.timeout(25000),
    });
  } catch {
    throw new ApiError('Không kết nối được máy chủ khi tải tài liệu.', { status: 0 });
  }

  if (response.status === 401 && retry && getAuthTokens()?.refreshToken) {
    await refreshAccessToken();
    return fetchAuthorizedRaw(path, { accept, retry: false });
  }

  if (!response.ok) {
    const errJson = await response.json().catch(() => null);
    throw new ApiError(formatErrorMessage(errJson, 'Không thể tải tệp từ máy chủ.'), {
      status: response.status,
      payload: errJson,
    });
  }
  return response;
}

export async function downloadPdfBlob(path, filename = 'hoa-don-antam.pdf') {
  const response = await fetchAuthorizedRaw(path, { accept: 'application/pdf' });
  const blob = await response.blob();
  const pdfBlob =
    blob.type === 'application/pdf' ? blob : new Blob([blob], { type: 'application/pdf' });
  const objectUrl = URL.createObjectURL(pdfBlob);

  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = filename;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  link.remove();

  setTimeout(() => URL.revokeObjectURL(objectUrl), 60000);
  return pdfBlob;
}

export async function fetchThermalText(path) {
  const response = await fetchAuthorizedRaw(path, { accept: 'text/plain' });
  return response.text();
}

export function subscribeSseWithAuth(path, { onEvent, onStatus, signal } = {}) {
  let reconnectAttempts = 0;
  let hasConnectedOnce = false;

  const parseSseBlock = block => {
    const lines = block.split('\n');
    let eventName = 'message';
    const dataLines = [];
    for (const line of lines) {
      if (!line || line.startsWith(':')) continue;
      if (line.startsWith('event:')) {
        eventName = line.slice(6).trim();
      } else if (line.startsWith('data:')) {
        dataLines.push(line.slice(5).trimStart());
      }
    }
    if (dataLines.length === 0) return;
    const rawData = dataLines.join('\n');
    let parsed = rawData;
    try {
      parsed = JSON.parse(rawData);
    } catch {
      /* Keep plain text payload if not JSON. */
    }
    onEvent?.(eventName, parsed);
  };

  (async () => {
    while (!signal?.aborted) {
      onStatus?.(hasConnectedOnce || reconnectAttempts > 0 ? 'reconnecting' : 'connecting');
      try {
        const tokens = getAuthTokens();
        if (!tokens?.accessToken) {
          onStatus?.('error', 'Chưa đăng nhập');
          return;
        }
        const response = await fetch(buildUrl(path), {
          method: 'GET',
          headers: {
            Accept: 'text/event-stream',
            Authorization: `Bearer ${tokens.accessToken}`,
          },
          signal,
        });

        if (response.status === 401 && tokens.refreshToken) {
          await refreshAccessToken();
          continue;
        }
        if (response.status === 401 || response.status === 403) {
          onStatus?.(
            'error',
            response.status === 403
              ? 'Không có quyền truy cập kênh Nhà thuốc.'
              : 'Phiên đăng nhập đã hết hạn.',
          );
          return;
        }
        if (!response.ok || !response.body) {
          throw new ApiError(`SSE HTTP ${response.status}`, { status: response.status });
        }

        reconnectAttempts = 0;
        hasConnectedOnce = true;
        onStatus?.('connected');

        const reader = response.body.getReader();
        const decoder = new TextDecoder('utf-8');
        let buffer = '';

        while (!signal?.aborted) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true }).replace(/\r\n/g, '\n');
          let boundary = buffer.indexOf('\n\n');
          while (boundary !== -1) {
            const block = buffer.slice(0, boundary);
            buffer = buffer.slice(boundary + 2);
            if (block.trim()) parseSseBlock(block);
            boundary = buffer.indexOf('\n\n');
          }
        }
      } catch (err) {
        if (signal?.aborted || err?.name === 'AbortError') return;
        if (err?.status === 401 || err?.status === 403) {
          onStatus?.('error', err.message || 'Phiên đăng nhập không hợp lệ.');
          return;
        }
        reconnectAttempts += 1;
        onStatus?.('reconnecting', err?.message || 'Mất kết nối tạm thời');
      }

      if (signal?.aborted) return;
      const delayMs = Math.min(5000, 800 + reconnectAttempts * 700);
      await new Promise(resolve => setTimeout(resolve, delayMs));
    }
  })();
}
