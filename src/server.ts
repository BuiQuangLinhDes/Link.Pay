import 'dotenv/config';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import type {
  Currency,
  Debt,
  LedgerSettings,
  PaymentProfile,
  PaymentRecord,
  PersonProfile,
} from './src/types';

interface CardAccess { shareId: string; pinHash: string; lookup?: string }
interface StoredData {
  cardAccess?: Record<string, CardAccess>;
  people: PersonProfile[];
  debts: Debt[];
  settings: LedgerSettings;
  adminPinHash: string | null;
  sessionSecret: string;
}

const PORT = Number(process.env.PORT) || 3000;
const DATA_DIR = path.join(process.cwd(), 'data');
const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');
const DATA_FILE = path.join(DATA_DIR, 'ledger.json');

const SEED_PEOPLE: PersonProfile[] = [
  { id: 'person-1', name: 'Sáng', avatarEmoji: '🐱', createdAt: '2026-11-20' },
  { id: 'person-2', name: 'Dương', avatarEmoji: '☕', createdAt: '2026-11-18' },
  { id: 'person-3', name: 'Tuấn', avatarEmoji: '🦁', createdAt: '2026-11-15' },
];

const SEED_DEBTS: Debt[] = [
  {
    id: 'debt-1',
    personName: 'Sáng',
    avatarBg: 'bg-sky-100 text-sky-700',
    avatarEmoji: '🐱',
    amount: 1200000,
    paidAmount: 0,
    type: 'THEY_OWE_ME',
    createdAt: '2026-11-20',
    dueDate: '2026-12-08',
    note: 'Mua hộ vé concert ca sĩ Hà Anh Tuấn',
    category: 'Giải trí',
    priority: 'HIGH',
    payments: [],
    updatedAt: '2026-11-20',
  },
  {
    id: 'debt-2',
    personName: 'Dương',
    avatarBg: 'bg-amber-100 text-amber-700',
    avatarEmoji: '☕',
    amount: 500000,
    paidAmount: 200000,
    type: 'THEY_OWE_ME',
    createdAt: '2026-11-18',
    dueDate: '2026-12-05',
    note: 'Ăn BBQ lẩu nướng hôm thứ 7 với nhóm',
    category: 'Ăn trưa',
    priority: 'MEDIUM',
    payments: [
      {
        id: 'p-1',
        amount: 200000,
        date: '2026-11-25',
        note: 'Chuyển khoản VietQR',
      },
    ],
    updatedAt: '2026-11-25',
  },
  {
    id: 'debt-3',
    personName: 'Tuấn',
    avatarBg: 'bg-emerald-100 text-emerald-700',
    avatarEmoji: '🦁',
    amount: 450000,
    paidAmount: 150000,
    type: 'THEY_OWE_ME',
    createdAt: '2026-11-15',
    dueDate: '2026-11-28',
    note: 'Chia tiền xăng và vé cầu đường cao tốc',
    category: 'Đi lại',
    priority: 'HIGH',
    payments: [
      {
        id: 'p-2',
        amount: 150000,
        date: '2026-11-22',
        note: 'Gửi trước một phần',
      },
    ],
    updatedAt: '2026-11-22',
  },
  {
    id: 'debt-4',
    personName: 'Dương',
    avatarBg: 'bg-rose-100 text-rose-700',
    avatarEmoji: '🍕',
    amount: 150000,
    paidAmount: 150000,
    type: 'THEY_OWE_ME',
    createdAt: '2026-11-10',
    dueDate: '2026-11-15',
    note: 'Tiền cơm trưa văn phòng GrabFood',
    category: 'Ăn trưa',
    priority: 'LOW',
    payments: [
      {
        id: 'p-3',
        amount: 150000,
        date: '2026-11-14',
        note: 'Đã thanh toán đủ',
      },
    ],
    updatedAt: '2026-11-14',
  },
];

const DEFAULT_SETTINGS: LedgerSettings = {
  currency: 'VND',
  ownerName: 'Linh',
  paymentInfo: '',
  defaultPayment: {
    qrImageUrl: '',
    bankName: '',
    accountNumber: '',
    accountHolder: '',
  },
};

function sanitizePaymentProfile(input: unknown): PaymentProfile {
  const obj = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>;
  const qrImageUrl = typeof obj.qrImageUrl === 'string' ? obj.qrImageUrl.trim().slice(0, 500) : '';
  const bankName = typeof obj.bankName === 'string' ? obj.bankName.trim().slice(0, 80) : '';
  const accountNumber = typeof obj.accountNumber === 'string' ? obj.accountNumber.trim().slice(0, 60) : '';
  const accountHolder = typeof obj.accountHolder === 'string' ? obj.accountHolder.trim().slice(0, 80) : '';

  const safeQr =
    qrImageUrl === '' || qrImageUrl.startsWith('/api/uploads/qr-')
      ? qrImageUrl
      : '';

  return {
    qrImageUrl: safeQr,
    bankName,
    accountNumber,
    accountHolder,
  };
}

function syncPeopleWithDebts(people: PersonProfile[], debts: Debt[]): PersonProfile[] {
  const result = [...people];
  const seen = new Set(result.map((p) => p.name.trim().toLowerCase()));

  for (const d of debts) {
    const cleanName = d.personName.trim();
    if (!cleanName) continue;
    const key = cleanName.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      result.push({
        id: `legacy-${crypto.createHash('sha256').update(key).digest('hex')}`,
        name: cleanName,
        avatarEmoji: d.avatarEmoji || '👤',
        createdAt: d.createdAt || new Date().toISOString().split('T')[0],
      });
    }
  }
  return result;
}

function ensureStore(): StoredData {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  }

  if (!fs.existsSync(DATA_FILE)) {
    const initial: StoredData = {
      people: SEED_PEOPLE,
      debts: SEED_DEBTS,
      settings: DEFAULT_SETTINGS,
      adminPinHash: null,
      sessionSecret: crypto.randomBytes(32).toString('hex'),
    };
    fs.writeFileSync(DATA_FILE, JSON.stringify(initial, null, 2), 'utf-8');
    return initial;
  }

  try {
    const raw = fs.readFileSync(DATA_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<StoredData>;
    const debts = Array.isArray(parsed.debts) ? parsed.debts : SEED_DEBTS;
    const rawPeople = Array.isArray(parsed.people) ? parsed.people : [];
    const people = syncPeopleWithDebts(rawPeople, debts);

    return {
      cardAccess: parsed.cardAccess || {},
      people,
      debts,
      settings: {
        currency: (parsed.settings?.currency as Currency) || 'VND',
        ownerName:
          typeof parsed.settings?.ownerName === 'string' && parsed.settings.ownerName.trim()
            ? parsed.settings.ownerName
            : 'Linh',
        paymentInfo: typeof parsed.settings?.paymentInfo === 'string' ? parsed.settings.paymentInfo : '',
        defaultPayment: sanitizePaymentProfile(parsed.settings?.defaultPayment),
      },
      adminPinHash: typeof parsed.adminPinHash === 'string' ? parsed.adminPinHash : null,
      sessionSecret:
        typeof parsed.sessionSecret === 'string' && parsed.sessionSecret.length >= 32
          ? parsed.sessionSecret
          : crypto.randomBytes(32).toString('hex'),
    };
  } catch {
    const fallback: StoredData = {
      people: SEED_PEOPLE,
      debts: SEED_DEBTS,
      settings: DEFAULT_SETTINGS,
      adminPinHash: null,
      sessionSecret: crypto.randomBytes(32).toString('hex'),
    };
    fs.writeFileSync(DATA_FILE, JSON.stringify(fallback, null, 2), 'utf-8');
    return fallback;
  }
}

function saveStore(data: StoredData): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const ids = new Set(data.people.map(person => person.id));
  data.cardAccess = Object.fromEntries(Object.entries(data.cardAccess || {}).filter(([id]) => ids.has(id)));
  const tmpFile = `${DATA_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(data, null, 2), 'utf-8');
  fs.renameSync(tmpFile, DATA_FILE);
}

function hashPin(pin: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(pin, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPin(pin: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const derived = crypto.scryptSync(pin, salt, 64);
  const storedBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

function getSigningSecret(store: StoredData): string {
  return process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16
    ? process.env.SESSION_SECRET
    : store.sessionSecret;
}

function createAdminToken(store: StoredData): string {
  const payload = JSON.stringify({
    role: 'admin',
    exp: Date.now() + 30 * 24 * 60 * 60 * 1000,
  });
  const encoded = Buffer.from(payload).toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSigningSecret(store))
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyAdminToken(token: string | undefined, store: StoredData): boolean {
  if (!token) return false;
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [encoded, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', getSigningSecret(store))
    .update(encoded)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length) return false;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return false;

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf-8')) as {
      role?: string;
      exp?: number;
    };
    return parsed.role === 'admin' && typeof parsed.exp === 'number' && parsed.exp > Date.now();
  } catch {
    return false;
  }
}

function extractToken(req: Request): string | undefined {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  return undefined;
}

function isPinConfigured(store: StoredData): boolean {
  return Boolean((process.env.ADMIN_PIN && process.env.ADMIN_PIN.trim()) || store.adminPinHash);
}

function checkPinAgainstStore(pin: string, store: StoredData): boolean {
  const envPin = process.env.ADMIN_PIN?.trim();
  if (envPin) {
    const a = Buffer.from(pin);
    const b = Buffer.from(envPin);
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  }
  if (store.adminPinHash) {
    return verifyPin(pin, store.adminPinHash);
  }
  return false;
}

function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  const store = ensureStore();
  const token = extractToken(req);
  if (!verifyAdminToken(token, store)) {
    res.status(403).json({ error: 'Chỉ quản trị viên mới có quyền thực hiện thao tác này.' });
    return;
  }
  next();
}

// Viewer sessions live only in memory. Rotating a link also invalidates its sessions.
const sessions = new Map<string, {id: string; shareId: string; until: number}>();
const failures = new Map<string, {count: number; until: number}>();
setInterval(() => {
  for (const [key, session] of sessions) if (session.until <= Date.now()) sessions.delete(key);
  for (const [key, attempt] of failures) if (attempt.until <= Date.now()) failures.delete(key);
}, 60_000).unref();

function publicCardId(store: StoredData, id: string) {
  return crypto.createHmac('sha256', store.sessionSecret).update('directory:' + id).digest('hex');
}
function pinLookup(store: StoredData, pin: string): string {
  return crypto.createHmac('sha256', store.sessionSecret).update('card-pin:' + pin).digest('hex');
}
function pinInUse(store: StoredData, pin: string, exceptId?: string): boolean {
  const lookup = pinLookup(store, pin);
  return Object.entries(store.cardAccess || {}).some(([id, access]) =>
    id !== exceptId && (access.lookup ? access.lookup === lookup : verifyPin(pin, access.pinHash)));
}
function viewerPerson(store: StoredData, token?: string) {
  const session = token && sessions.get(token);
  if (!session || session.until <= Date.now() || store.cardAccess?.[session.id]?.shareId !== session.shareId) return;
  return store.people.find(p => p.id === session.id);
}
function rateLimited(key: string) {
  const a = failures.get(key);
  return a && a.until > Date.now() && a.count >= 8;
}
function failed(key: string) {
  const a = failures.get(key);
  if (a && a.until > Date.now()) a.count++;
  else failures.set(key, {count: 1, until: Date.now() + 15 * 60_000});
}
async function startServer() {
  const app = express();
  app.use(express.json({ limit: '4mb' }));

  ensureStore();

  app.use('/api', (_req, res, next) => {
    res.setHeader('Cache-Control', 'private, no-store');
    next();
  });
  app.get('/api/uploads/:filename', (req, res) => {
    const safeName = path.basename(req.params.filename || '');
    if (!/^qr-[a-zA-Z0-9_-]+\.(png|jpg|jpeg|webp)$/.test(safeName)) {
      res.status(404).end();
      return;
    }
    const store = ensureStore();
    const token = extractToken(req);
    if (!verifyAdminToken(token, store)) {
      const person = viewerPerson(store, token);
      const allowed = person?.payment?.qrImageUrl || store.settings.defaultPayment?.qrImageUrl;
      if (!person || allowed !== '/api/uploads/' + safeName) {
        res.status(403).end(); return;
      }
    }
    const filePath = path.join(UPLOADS_DIR, safeName);
    if (!fs.existsSync(filePath)) {
      res.status(404).end();
      return;
    }
    const ext = path.extname(safeName).slice(1);
    const mime = ext === 'jpg' || ext === 'jpeg' ? 'image/jpeg' : `image/${ext}`;
    res.setHeader('Content-Type', mime);

    fs.createReadStream(filePath).pipe(res);
  });

  // Upload QR image (Admin only)
  app.post('/api/admin/upload-qr', requireAdmin, (req, res) => {
    ensureStore();
    const dataUrl = typeof req.body?.dataUrl === 'string' ? req.body.dataUrl : '';
    const match = dataUrl.match(/^data:image\/(png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=]+)$/);
    if (!match) {
      res.status(400).json({ error: 'Định dạng ảnh QR không hợp lệ.' });
      return;
    }

    const rawExt = match[1] === 'jpeg' ? 'jpg' : match[1];
    const buffer = Buffer.from(match[2], 'base64');
    if (buffer.length === 0 || buffer.length > 2 * 1024 * 1024) {
      res.status(400).json({ error: 'Ảnh QR quá lớn (tối đa 2MB).' });
      return;
    }

    const filename = `qr-${Date.now()}-${crypto.randomBytes(4).toString('hex')}.${rawExt}`;
    fs.writeFileSync(path.join(UPLOADS_DIR, filename), buffer);
    res.json({ url: `/api/uploads/${filename}` });
  });

  // Public: Get shared ledger
  app.get('/api/ledger', (req, res) => {
    const store = ensureStore();
    const token = extractToken(req);
    const isAdmin = verifyAdminToken(token, store);
    if (isAdmin) {
      res.json({people: store.people, debts: store.debts, settings: store.settings, isAdmin, isPinConfigured: true});
      return;
    }
    const person = viewerPerson(store, token);
    if (token?.startsWith('viewer-') && !person) {
      res.status(401).json({error: 'Phiên xem thẻ đã kết thúc. Vui lòng nhập lại PIN.'}); return;
    }
    const settings: LedgerSettings = {
      ownerName: store.settings.ownerName, currency: store.settings.currency, paymentInfo: '',
    };
    if (person) {
      const common = store.settings.defaultPayment || {};
      const custom = person.payment || {};
      settings.paymentInfo = store.settings.paymentInfo;
      settings.defaultPayment = {
        bankName: custom.bankName || common.bankName, accountHolder: custom.accountHolder || common.accountHolder,
        accountNumber: custom.accountNumber || common.accountNumber, qrImageUrl: custom.qrImageUrl || common.qrImageUrl,
      };
    }
    res.json({
      cardLabels: person ? {} : Object.fromEntries(store.people.filter(p => p.publicLabel)
        .map(p => [publicCardId(store, p.id), p.publicLabel])),
      lockedCards: person ? [] : store.people.map(p => publicCardId(store, p.id)),
      people: person ? [person] : [],
      debts: person ? store.debts.filter(d => d.personName.trim().toLowerCase() === person.name.trim().toLowerCase()) : [],
      settings, isAdmin: false, isPinConfigured: isPinConfigured(store),
    });
  });

  app.put('/api/people/:id/public-label', requireAdmin, (req, res) => {
    const store = ensureStore();
    const person = store.people.find(p => p.id === req.params.id);
    if (!person) { res.status(404).json({error: 'Thẻ không còn tồn tại.'}); return; }
    const label = req.body?.label;
    if (typeof label !== 'string' || label.trim().length > 50) {
      res.status(400).json({error: 'Tên thẻ tối đa 50 ký tự.'}); return;
    }
    person.publicLabel = label.trim();
    saveStore(store);
    res.json({label: person.publicLabel});
  });
  app.get('/api/people/:id/access', requireAdmin, (req, res) => {
    const store = ensureStore();
    const access = store.cardAccess?.[req.params.id];
    res.json({label: store.people.find(p => p.id === req.params.id)?.publicLabel || '', shareId: access?.shareId || null, cardId: publicCardId(store, req.params.id), sharedReady: Boolean(access)});
  });
  app.put('/api/people/:id/access', requireAdmin, (req, res) => {
    const store = ensureStore();
    const person = store.people.find(p => p.id === req.params.id);
    if (!person) { res.status(404).json({error: 'Thẻ không còn tồn tại.'}); return; }
    const pin = req.body?.pin;
    if (typeof pin !== 'string' || !/^[0-9]{6,12}$/.test(pin)) {
      res.status(400).json({error: 'PIN cần có từ 6 đến 12 chữ số.'}); return;
    }
    if (checkPinAgainstStore(pin, store) || pinInUse(store, pin, person.id)) {
      res.status(409).json({error: 'PIN này đã được sử dụng. Hãy chọn một PIN khác.'}); return;
    }
    const shareId = crypto.randomBytes(24).toString('hex');
    store.cardAccess ||= {};
    store.cardAccess[person.id] = {shareId, pinHash: hashPin(pin), lookup: pinLookup(store, pin)};
    saveStore(store);
    res.json({shareId});
  });
  app.post('/api/card/unlock', (req, res) => {
    const {shareId, cardId, pin} = req.body || {};
    const client = 'viewer-ip:' + req.socket.remoteAddress;
    if (rateLimited(client)) {
      res.status(429).json({error: 'Đã nhập sai nhiều lần. Vui lòng thử lại sau 15 phút.'}); return;
    }
    if (typeof pin !== 'string' || !/^[0-9]{6,12}$/.test(pin)) {
      failed(client); res.status(401).json({error: 'PIN chưa đúng.'}); return;
    }
    const store = ensureStore();
    const entry = Object.entries(store.cardAccess || {}).find(([id, access]) =>
      cardId !== undefined ? publicCardId(store, id) === cardId : access.shareId === shareId);
    if (entry && rateLimited(entry[1].shareId)) {
      res.status(429).json({error: 'Đã nhập sai nhiều lần. Vui lòng thử lại sau 15 phút.'}); return;
    }
    if (!entry || !verifyPin(pin, entry[1].pinHash)) {
      failed(client);
      if (entry) failed(entry[1].shareId);
      res.status(401).json({error: 'PIN chưa đúng hoặc đã được đổi.'}); return;
    }
    failures.delete(entry[1].shareId);
    const token = 'viewer-' + crypto.randomBytes(32).toString('hex');
    sessions.set(token, {id: entry[0], shareId: entry[1].shareId, until: Date.now() + 30 * 60_000});
    res.json({token});
  });
  app.post('/api/card/lock', (req, res) => {
    sessions.delete(extractToken(req) || '');
    res.json({ok: true});
  });

  // First-time Admin PIN setup
  app.post('/api/admin/setup', (req, res) => {
    const local = ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress || '') &&
      ['localhost', '127.0.0.1', '[::1]'].includes(req.hostname) && !req.headers['x-forwarded-for'];
    if (process.env.NODE_ENV === 'production' || !local) {
      res.status(403).json({error: 'Chủ sổ cần đặt ADMIN_PIN trên máy chủ trước.'}); return;
    }
    const store = ensureStore();
    if (isPinConfigured(store)) {
      res.status(400).json({ error: 'Mã PIN quản trị đã được thiết lập trước đó.' });
      return;
    }

    const pin = typeof req.body?.pin === 'string' ? req.body.pin.trim() : '';
    if (pin.length < 4 || pin.length > 64) {
      res.status(400).json({ error: 'Mã PIN phải có từ 4 đến 64 ký tự.' });
      return;
    }

    store.adminPinHash = hashPin(pin);
    saveStore(store);

    const token = createAdminToken(store);
    res.json({ token, isAdmin: true, isPinConfigured: true });
  });

  // Unlock Admin mode
  app.post('/api/admin/unlock', (req, res) => {
    const store = ensureStore();
    if (!isPinConfigured(store)) {
      res.status(400).json({ error: 'Chưa thiết lập mã PIN quản trị.' });
      return;
    }

    const pin = typeof req.body?.pin === 'string' ? req.body.pin.trim() : '';
    if (rateLimited('admin')) {
      res.status(429).json({error: 'Vui lòng thử lại sau 15 phút.'}); return;
    }
    if (!pin || !checkPinAgainstStore(pin, store)) {
      failed('admin');
      res.status(401).json({ error: 'Mã PIN quản trị không đúng.' });
      return;
    }

    const token = createAdminToken(store);
    failures.delete('admin');
    res.json({ token, isAdmin: true });
  });

  // Change Admin PIN
  app.post('/api/admin/change-pin', requireAdmin, (req, res) => {
    const store = ensureStore();
    if (process.env.ADMIN_PIN?.trim()) {
      res.status(400).json({ error: 'Mã PIN đang được cấu hình qua biến môi trường ADMIN_PIN.' });
      return;
    }

    const currentPin = typeof req.body?.currentPin === 'string' ? req.body.currentPin.trim() : '';
    const newPin = typeof req.body?.newPin === 'string' ? req.body.newPin.trim() : '';

    if (!checkPinAgainstStore(currentPin, store)) {
      res.status(401).json({ error: 'Mã PIN hiện tại không đúng.' });
      return;
    }
    if (newPin.length < 4 || newPin.length > 64) {
      res.status(400).json({ error: 'Mã PIN mới phải có từ 4 đến 64 ký tự.' });
      return;
    }

    if (pinInUse(store, newPin)) {
      res.status(409).json({error: 'Mã này đã được sử dụng cho thẻ.'}); return;
    }
    store.adminPinHash = hashPin(newPin);
    saveStore(store);

    const token = createAdminToken(store);
    res.json({ token, ok: true });
  });

  // Create a Person Card (with optional initial loan & optional payment info) - Admin only
  app.post('/api/people', requireAdmin, (req, res) => {
    const store = ensureStore();
    const body = req.body || {};
    const name = typeof body.name === 'string' ? body.name.trim().slice(0, 80) : '';
    const avatarEmoji =
      typeof body.avatarEmoji === 'string' && body.avatarEmoji.trim()
        ? body.avatarEmoji.trim().slice(0, 8)
        : '👤';

    if (!name) {
      res.status(400).json({ error: 'Vui lòng nhập tên người.' });
      return;
    }

    const exists = store.people.some((p) => p.name.trim().toLowerCase() === name.toLowerCase());
    if (exists) {
      res.status(409).json({ error: `Đã có thẻ của "${name}".` });
      return;
    }

    const today = new Date().toISOString().split('T')[0];
    const newPerson: PersonProfile = {
      id: `person-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
      name,
      avatarEmoji,
      createdAt: today,
      payment: body.payment ? sanitizePaymentProfile(body.payment) : undefined,
    };

    store.people = [newPerson, ...store.people];

    const initAmount =
      body.initialAmount !== undefined && body.initialAmount !== ''
        ? Number(body.initialAmount)
        : 0;
    if (Number.isFinite(initAmount) && initAmount > 0) {
      const nowIso = new Date().toISOString();
      const newDebt: Debt = {
        id: `debt-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
        personName: name,
        avatarBg: 'bg-gray-100 text-gray-800',
        avatarEmoji,
        amount: Math.round(initAmount * 100) / 100,
        paidAmount: 0,
        type: 'THEY_OWE_ME',
        createdAt: today,
        dueDate: typeof body.dueDate === 'string' && body.dueDate ? body.dueDate : undefined,
        note:
          typeof body.note === 'string' && body.note.trim()
            ? body.note.trim().slice(0, 300)
            : undefined,
        category:
          typeof body.category === 'string' && body.category.trim()
            ? body.category.trim().slice(0, 40)
            : 'Khác',
        priority: 'MEDIUM',
        payments: [],
        updatedAt: nowIso,
      };
      store.debts = [newDebt, ...store.debts];
    }

    saveStore(store);
    res.status(201).json({ person: newPerson, people: store.people, debts: store.debts });
  });

  // Update per-card Payment Profile ("Trả nợ") - Admin only
  app.put('/api/people/:name/payment', requireAdmin, (req, res) => {
    const store = ensureStore();
    const targetName = decodeURIComponent(req.params.name).trim().toLowerCase();
    const idx = store.people.findIndex((p) => p.name.trim().toLowerCase() === targetName);
    if (idx === -1) {
      res.status(404).json({ error: 'Không tìm thấy thẻ cá nhân.' });
      return;
    }

    const sanitized = sanitizePaymentProfile(req.body);
    const hasAny = Boolean(
      sanitized.qrImageUrl ||
        sanitized.bankName ||
        sanitized.accountNumber ||
        sanitized.accountHolder
    );

    store.people[idx] = {
      ...store.people[idx],
      payment: hasAny ? sanitized : undefined,
    };

    saveStore(store);
    res.json({ person: store.people[idx], people: store.people });
  });

  // Delete Person Card & their debts - Admin only
  app.delete('/api/people/:name', requireAdmin, (req, res) => {
    const store = ensureStore();
    const targetName = decodeURIComponent(req.params.name).trim().toLowerCase();
    store.people = store.people.filter((p) => p.name.trim().toLowerCase() !== targetName);
    store.debts = store.debts.filter((d) => d.personName.trim().toLowerCase() !== targetName);
    saveStore(store);
    res.json({ people: store.people, debts: store.debts });
  });

  // Settle all unpaid debts for a person in one click (Admin only)
  app.post('/api/people/:name/settle', requireAdmin, (req, res) => {
    const store = ensureStore();
    const targetName = decodeURIComponent(req.params.name).trim().toLowerCase();
    const personExists =
      store.people.some((p) => p.name.trim().toLowerCase() === targetName) ||
      store.debts.some((d) => d.personName.trim().toLowerCase() === targetName);

    if (!personExists) {
      res.status(404).json({ error: 'Không tìm thấy thẻ cá nhân.' });
      return;
    }

    const nowIso = new Date().toISOString();
    const today = nowIso.split('T')[0];
    let settledCount = 0;

    store.debts = store.debts.map((debt) => {
      if (debt.personName.trim().toLowerCase() !== targetName) return debt;
      const remaining = Math.round((debt.amount - debt.paidAmount) * 100) / 100;
      if (remaining <= 0) return debt;

      settledCount += 1;
      const payment: PaymentRecord = {
        id: `pay-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
        amount: remaining,
        date: today,
        note: 'Đã thanh toán hết',
      };
      return {
        ...debt,
        paidAmount: debt.amount,
        payments: [...debt.payments, payment],
        updatedAt: nowIso,
      };
    });

    saveStore(store);
    res.json({ settledCount, debts: store.debts, people: store.people });
  });

  // Settle all unpaid debts across the entire ledger (Admin only)
  app.post('/api/debts/settle-all', requireAdmin, (_req, res) => {
    const store = ensureStore();
    const nowIso = new Date().toISOString();
    const today = nowIso.split('T')[0];
    let settledCount = 0;

    store.debts = store.debts.map((debt) => {
      const remaining = Math.round((debt.amount - debt.paidAmount) * 100) / 100;
      if (remaining <= 0) return debt;

      settledCount += 1;
      const payment: PaymentRecord = {
        id: `pay-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
        amount: remaining,
        date: today,
        note: 'Đã thanh toán hết',
      };
      return {
        ...debt,
        paidAmount: debt.amount,
        payments: [...debt.payments, payment],
        updatedAt: nowIso,
      };
    });

    saveStore(store);
    res.json({ settledCount, debts: store.debts, people: store.people });
  });

  // Create new debt (Admin only)
  app.post('/api/debts', requireAdmin, (req, res) => {
    const store = ensureStore();
    const body = req.body || {};

    const personName = typeof body.personName === 'string' ? body.personName.trim().slice(0, 80) : '';
    const amount = Number(body.amount);

    if (!personName || !Number.isFinite(amount) || amount <= 0) {
      res.status(400).json({ error: 'Vui lòng nhập tên và số tiền hợp lệ.' });
      return;
    }

    const nowIso = new Date().toISOString();
    const emoji =
      typeof body.avatarEmoji === 'string' && body.avatarEmoji.trim()
        ? body.avatarEmoji.trim().slice(0, 8)
        : '💸';

    const newDebt: Debt = {
      id: `debt-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
      personName,
      avatarBg: typeof body.avatarBg === 'string' ? body.avatarBg : 'bg-gray-100 text-gray-800',
      avatarEmoji: emoji,
      amount: Math.round(amount * 100) / 100,
      paidAmount: 0,
      type: 'THEY_OWE_ME',
      createdAt:
        typeof body.createdAt === 'string' && body.createdAt
          ? body.createdAt
          : nowIso.split('T')[0],
      dueDate: typeof body.dueDate === 'string' && body.dueDate ? body.dueDate : undefined,
      note: typeof body.note === 'string' ? body.note.trim().slice(0, 300) : undefined,
      category: typeof body.category === 'string' ? body.category.trim().slice(0, 40) : 'Khác',
      priority: body.priority === 'HIGH' || body.priority === 'LOW' ? body.priority : 'MEDIUM',
      payments: [],
      updatedAt: nowIso,
    };

    store.debts = [newDebt, ...store.debts];
    store.people = syncPeopleWithDebts(store.people, store.debts);
    saveStore(store);
    res.status(201).json({ debt: newDebt, debts: store.debts, people: store.people });
  });

  // Update debt (Admin only)
  app.put('/api/debts/:id', requireAdmin, (req, res) => {
    const store = ensureStore();
    const debtId = req.params.id;
    const index = store.debts.findIndex((d) => d.id === debtId);
    if (index === -1) {
      res.status(404).json({ error: 'Không tìm thấy khoản nợ.' });
      return;
    }

    const body = req.body || {};
    const existing = store.debts[index];
    const personName =
      typeof body.personName === 'string' ? body.personName.trim().slice(0, 80) : existing.personName;
    const amount = body.amount !== undefined ? Number(body.amount) : existing.amount;

    if (!personName || !Number.isFinite(amount) || amount <= 0) {
      res.status(400).json({ error: 'Dữ liệu cập nhật không hợp lệ.' });
      return;
    }

    const updated: Debt = {
      ...existing,
      personName,
      amount: Math.round(amount * 100) / 100,
      dueDate:
        body.dueDate === ''
          ? undefined
          : typeof body.dueDate === 'string'
          ? body.dueDate
          : existing.dueDate,
      createdAt:
        typeof body.createdAt === 'string' && body.createdAt ? body.createdAt : existing.createdAt,
      note: typeof body.note === 'string' ? body.note.trim().slice(0, 300) : existing.note,
      category:
        typeof body.category === 'string' ? body.category.trim().slice(0, 40) : existing.category,
      avatarEmoji:
        typeof body.avatarEmoji === 'string' ? body.avatarEmoji.slice(0, 8) : existing.avatarEmoji,
      avatarBg: typeof body.avatarBg === 'string' ? body.avatarBg : existing.avatarBg,
      type: 'THEY_OWE_ME',
      updatedAt: new Date().toISOString(),
    };

    store.debts[index] = updated;
    store.people = syncPeopleWithDebts(store.people, store.debts);
    saveStore(store);
    res.json({ debt: updated, debts: store.debts, people: store.people });
  });

  // Record a payment (Admin only)
  app.post('/api/debts/:id/payments', requireAdmin, (req, res) => {
    const store = ensureStore();
    const debtId = req.params.id;
    const index = store.debts.findIndex((d) => d.id === debtId);
    if (index === -1) {
      res.status(404).json({ error: 'Không tìm thấy khoản nợ.' });
      return;
    }

    const body = req.body || {};
    const amount = Number(body.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      res.status(400).json({ error: 'Số tiền thanh toán không hợp lệ.' });
      return;
    }

    const existing = store.debts[index];
    const payment: PaymentRecord = {
      id: `pay-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
      amount: Math.round(amount * 100) / 100,
      date:
        typeof body.date === 'string' && body.date
          ? body.date
          : new Date().toISOString().split('T')[0],
      note: typeof body.note === 'string' ? body.note.trim().slice(0, 200) : undefined,
    };

    const updated: Debt = {
      ...existing,
      paidAmount: Math.min(existing.amount, existing.paidAmount + payment.amount),
      payments: [...existing.payments, payment],
      updatedAt: new Date().toISOString(),
    };

    store.debts[index] = updated;
    saveStore(store);
    res.json({ debt: updated, debts: store.debts, people: store.people });
  });

  // Delete single debt (Admin only)
  app.delete('/api/debts/:id', requireAdmin, (req, res) => {
    const store = ensureStore();
    const debtId = req.params.id;
    store.debts = store.debts.filter((d) => d.id !== debtId);
    saveStore(store);
    res.json({ debts: store.debts, people: store.people });
  });

  // Clear all data (Admin only)
  app.delete('/api/debts', requireAdmin, (_req, res) => {
    const store = ensureStore();
    store.debts = [];
    store.people = [];
    saveStore(store);
    res.json({ debts: [], people: [] });
  });

  // Update settings (Admin only)
  app.put('/api/settings', requireAdmin, (req, res) => {
    const store = ensureStore();
    const body = req.body || {};
    const allowedCurrencies: Currency[] = ['VND', 'USD', 'EUR', 'JPY', 'GBP'];

    if (body.currency && allowedCurrencies.includes(body.currency)) {
      store.settings.currency = body.currency;
    }
    if (typeof body.ownerName === 'string' && body.ownerName.trim()) {
      store.settings.ownerName = body.ownerName.trim().slice(0, 60);
    }
    if (typeof body.paymentInfo === 'string') {
      store.settings.paymentInfo = body.paymentInfo.trim().slice(0, 300);
    }
    if (body.defaultPayment !== undefined) {
      store.settings.defaultPayment = sanitizePaymentProfile(body.defaultPayment);
    }

    saveStore(store);
    res.json({ settings: store.settings });
  });

  // Import JSON debts (Admin only)
  app.post('/api/admin/import', requireAdmin, (req, res) => {
    const store = ensureStore();
    const incomingDebts = req.body?.debts;
    if (!Array.isArray(incomingDebts)) {
      res.status(400).json({ error: 'Dữ liệu import không hợp lệ.' });
      return;
    }

    const sanitized: Debt[] = incomingDebts
      .filter((d) => d && typeof d.personName === 'string' && Number(d.amount) > 0)
      .map((d, i) => ({
        id: typeof d.id === 'string' && d.id ? d.id : `debt-${Date.now()}-${i}`,
        personName: String(d.personName).trim().slice(0, 80),
        avatarBg: typeof d.avatarBg === 'string' ? d.avatarBg : 'bg-gray-100 text-gray-800',
        avatarEmoji: typeof d.avatarEmoji === 'string' ? d.avatarEmoji.slice(0, 8) : '💸',
        amount: Number(d.amount),
        paidAmount: Math.max(0, Number(d.paidAmount) || 0),
        type: 'THEY_OWE_ME',
        createdAt:
          typeof d.createdAt === 'string' ? d.createdAt : new Date().toISOString().split('T')[0],
        dueDate: typeof d.dueDate === 'string' ? d.dueDate : undefined,
        note: typeof d.note === 'string' ? d.note.slice(0, 300) : undefined,
        category: typeof d.category === 'string' ? d.category.slice(0, 40) : 'Khác',
        priority: d.priority === 'HIGH' || d.priority === 'LOW' ? d.priority : 'MEDIUM',
        payments: Array.isArray(d.payments) ? d.payments : [],
        updatedAt: typeof d.updatedAt === 'string' ? d.updatedAt : new Date().toISOString(),
      }));

    store.debts = sanitized;
    store.people = syncPeopleWithDebts([], sanitized);
    saveStore(store);
    res.json({ debts: store.debts, people: store.people });
  });

  // Reset demo data (Admin only)
  app.post('/api/admin/reset-demo', requireAdmin, (_req, res) => {
    const store = ensureStore();
    store.cardAccess = {};
    store.people = SEED_PEOPLE;
    store.debts = SEED_DEBTS;
    saveStore(store);
    res.json({ debts: store.debts, people: store.people });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Link.Pay server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
