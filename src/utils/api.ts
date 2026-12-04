import {
  Currency,
  Debt,
  LedgerResponse,
  LedgerSettings,
  PaymentProfile,
  PersonProfile,
} from '../types';

const ADMIN_TOKEN_KEY = 'linkpay_admin_token';

export function getStoredAdminToken(): string | null {
  try {
    return localStorage.getItem(ADMIN_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setStoredAdminToken(token: string | null): void {
  try {
    if (token) {
      localStorage.setItem(ADMIN_TOKEN_KEY, token);
    } else {
      localStorage.removeItem(ADMIN_TOKEN_KEY);
    }
  } catch {
    // ignore
  }
}

async function apiRequest<T>(url: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredAdminToken();
  const headers = new Headers(options.headers);
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const res = await fetch(url, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || 'Đã xảy ra lỗi kết nối máy chủ.');
  }
  return data as T;
}

export async function fetchLedger(): Promise<LedgerResponse> {
  return apiRequest<LedgerResponse>('/api/ledger');
}

export async function setupAdminPin(pin: string): Promise<{ token: string; isAdmin: boolean }> {
  const data = await apiRequest<{ token: string; isAdmin: boolean }>('/api/admin/setup', {
    method: 'POST',
    body: JSON.stringify({ pin }),
  });
  setStoredAdminToken(data.token);
  return data;
}

export async function unlockAdmin(pin: string): Promise<{ token: string; isAdmin: boolean }> {
  const data = await apiRequest<{ token: string; isAdmin: boolean }>('/api/admin/unlock', {
    method: 'POST',
    body: JSON.stringify({ pin }),
  });
  setStoredAdminToken(data.token);
  return data;
}

export async function changeAdminPin(currentPin: string, newPin: string): Promise<void> {
  const data = await apiRequest<{ token: string }>('/api/admin/change-pin', {
    method: 'POST',
    body: JSON.stringify({ currentPin, newPin }),
  });
  if (data.token) {
    setStoredAdminToken(data.token);
  }
}

export async function uploadQrImageApi(dataUrl: string): Promise<{ url: string }> {
  return apiRequest('/api/admin/upload-qr', {
    method: 'POST',
    body: JSON.stringify({ dataUrl }),
  });
}

export async function createPersonApi(payload: {
  name: string;
  avatarEmoji?: string;
  initialAmount?: number;
  note?: string;
  dueDate?: string;
}): Promise<{ person: PersonProfile; people: PersonProfile[]; debts: Debt[] }> {
  return apiRequest('/api/people', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updatePersonPaymentApi(
  personName: string,
  payment: PaymentProfile
): Promise<{ person: PersonProfile; people: PersonProfile[] }> {
  return apiRequest(`/api/people/${encodeURIComponent(personName)}/payment`, {
    method: 'PUT',
    body: JSON.stringify(payment),
  });
}

export async function deletePersonApi(
  name: string
): Promise<{ people: PersonProfile[]; debts: Debt[] }> {
  return apiRequest(`/api/people/${encodeURIComponent(name)}`, {
    method: 'DELETE',
  });
}

export async function settlePersonDebtsApi(
  name: string
): Promise<{ settledCount: number; debts: Debt[]; people: PersonProfile[] }> {
  return apiRequest(`/api/people/${encodeURIComponent(name)}/settle`, {
    method: 'POST',
  });
}

export async function settleAllDebtsApi(): Promise<{
  settledCount: number;
  debts: Debt[];
  people: PersonProfile[];
}> {
  return apiRequest('/api/debts/settle-all', {
    method: 'POST',
  });
}

export async function createDebtApi(
  debt: Omit<Debt, 'id' | 'payments' | 'paidAmount' | 'updatedAt'>
): Promise<{ debt: Debt; debts: Debt[]; people: PersonProfile[] }> {
  return apiRequest('/api/debts', {
    method: 'POST',
    body: JSON.stringify(debt),
  });
}

export async function updateDebtApi(
  id: string,
  debt: Partial<Debt>
): Promise<{ debt: Debt; debts: Debt[]; people: PersonProfile[] }> {
  return apiRequest(`/api/debts/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: JSON.stringify(debt),
  });
}

export async function deleteDebtApi(
  id: string
): Promise<{ debts: Debt[]; people: PersonProfile[] }> {
  return apiRequest(`/api/debts/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export async function clearAllDebtsApi(): Promise<{ debts: Debt[]; people: PersonProfile[] }> {
  return apiRequest('/api/debts', {
    method: 'DELETE',
  });
}

export async function recordPaymentApi(
  debtId: string,
  payload: { amount: number; date: string; note?: string }
): Promise<{ debt: Debt; debts: Debt[]; people: PersonProfile[] }> {
  return apiRequest(`/api/debts/${encodeURIComponent(debtId)}/payments`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateSettingsApi(
  settings: Partial<LedgerSettings & { currency: Currency }>
): Promise<{ settings: LedgerSettings }> {
  return apiRequest('/api/settings', {
    method: 'PUT',
    body: JSON.stringify(settings),
  });
}

export async function importDebtsApi(
  debts: Debt[]
): Promise<{ debts: Debt[]; people: PersonProfile[] }> {
  return apiRequest('/api/admin/import', {
    method: 'POST',
    body: JSON.stringify({ debts }),
  });
}

export async function resetDemoDebtsApi(): Promise<{ debts: Debt[]; people: PersonProfile[] }> {
  return apiRequest('/api/admin/reset-demo', {
    method: 'POST',
  });
}

export function setPublicLabel(id: string, label: string) {
  return apiRequest<{label: string}>(`/api/people/${encodeURIComponent(id)}/public-label`, {
    method: 'PUT', body: JSON.stringify({label}),
  });
}
export function getCardAccess(id: string) {
  return apiRequest<{shareId: string | null; sharedReady: boolean; cardId: string; label: string}>(`/api/people/${encodeURIComponent(id)}/access`);
}
export function setCardPin(id: string, pin: string) {
  return apiRequest<{shareId: string}>(`/api/people/${encodeURIComponent(id)}/access`, {
    method: 'PUT', body: JSON.stringify({pin}),
  });
}
