export type DebtType = 'THEY_OWE_ME' | 'I_OWE_THEM';

export type DebtStatus = 'UNPAID' | 'PARTIAL' | 'PAID' | 'OVERDUE';

export type DebtMood = 'NORMAL' | 'DUE_SOON' | 'ATTENTION' | 'OVERDUE' | 'PAID';

export type Priority = 'LOW' | 'MEDIUM' | 'HIGH';

export interface PaymentRecord {
  id: string;
  amount: number;
  date: string;
  note?: string;
}

export interface PaymentProfile {
  qrImageUrl?: string;
  bankName?: string;
  accountNumber?: string;
  accountHolder?: string;
}

export interface PersonProfile {
  publicLabel?: string;
  id: string;
  name: string;
  avatarEmoji: string;
  createdAt: string;
  payment?: PaymentProfile;
}

export interface Debt {
  id: string;
  personName: string;
  avatarBg: string;
  avatarEmoji: string;
  amount: number;
  paidAmount: number;
  type: DebtType;
  createdAt: string;
  dueDate?: string;
  note?: string;
  category?: string;
  priority: Priority;
  payments: PaymentRecord[];
  reminderDays?: number;
  tags?: string[];
  updatedAt: string;
}

export type DebtFilter = 'ALL' | 'UNPAID' | 'DUE_SOON' | 'OVERDUE' | 'PAID';

export type DebtSort = 'LATEST' | 'AMOUNT_DESC' | 'AMOUNT_ASC' | 'DUE_SOON' | 'NAME';

export type Currency = 'VND' | 'USD' | 'EUR' | 'JPY' | 'GBP';

export interface LedgerSettings {
  currency: Currency;
  ownerName: string;
  paymentInfo: string;
  defaultPayment?: PaymentProfile;
}

export interface LedgerResponse {
  cardLabels?: Record<string, string>;
  lockedCards?: string[];
  people: PersonProfile[];
  debts: Debt[];
  settings: LedgerSettings;
  isAdmin: boolean;
  isPinConfigured: boolean;
}
