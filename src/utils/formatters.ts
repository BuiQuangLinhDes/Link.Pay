import { Currency, Debt, DebtMood, DebtStatus } from '../types';

export function formatCurrency(amount: number, currency: Currency): string {
  if (isNaN(amount)) amount = 0;

  switch (currency) {
    case 'VND':
      // Vietnamese dong usually formatted as 500.000 ₫
      return new Intl.NumberFormat('vi-VN', {
        style: 'currency',
        currency: 'VND',
        maximumFractionDigits: 0,
      }).format(amount);
    case 'USD':
      return new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: 'USD',
        minimumFractionDigits: 0,
        maximumFractionDigits: 2,
      }).format(amount);
    case 'EUR':
      return new Intl.NumberFormat('de-DE', {
        style: 'currency',
        currency: 'EUR',
        minimumFractionDigits: 0,
        maximumFractionDigits: 2,
      }).format(amount);
    case 'JPY':
      return new Intl.NumberFormat('ja-JP', {
        style: 'currency',
        currency: 'JPY',
        maximumFractionDigits: 0,
      }).format(amount);
    case 'GBP':
      return new Intl.NumberFormat('en-GB', {
        style: 'currency',
        currency: 'GBP',
        minimumFractionDigits: 0,
        maximumFractionDigits: 2,
      }).format(amount);
    default:
      return `${amount}`;
  }
}

export function formatDate(dateString?: string, language: 'vi' | 'en' = 'vi'): string {
  if (!dateString) return '';
  const date = new Date(dateString);
  if (isNaN(date.getTime())) return dateString;

  if (language === 'vi') {
    return date.toLocaleDateString('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
  }

  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function getDaysRemaining(dueDateStr?: string): { days: number; isOverdue: boolean; isToday: boolean } {
  if (!dueDateStr) return { days: 999, isOverdue: false, isToday: false };
  
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  
  const due = new Date(dueDateStr);
  due.setHours(0, 0, 0, 0);
  
  const diffTime = due.getTime() - now.getTime();
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  
  return {
    days: diffDays,
    isOverdue: diffDays < 0,
    isToday: diffDays === 0,
  };
}

export function getDueLabel(dueDateStr?: string, language: 'vi' | 'en' = 'vi'): string {
  if (!dueDateStr) return language === 'vi' ? 'Không có hạn' : 'No due date';
  
  const { days, isOverdue, isToday } = getDaysRemaining(dueDateStr);
  
  if (isToday) {
    return language === 'vi' ? 'Hạn hôm nay! ⚠️' : 'Due today! ⚠️';
  }
  
  if (isOverdue) {
    const absDays = Math.abs(days);
    return language === 'vi' ? `Quá hạn ${absDays} ngày` : `Overdue by ${absDays}d`;
  }
  
  if (days === 1) {
    return language === 'vi' ? 'Hạn ngày mai' : 'Due tomorrow';
  }
  
  return language === 'vi' ? `Còn ${days} ngày` : `Due in ${days} days`;
}

export function getDueStatus(dueDateStr?: string): 'OVERDUE' | 'DUE_TODAY' | 'DUE_SOON' | 'NORMAL' | 'NO_DATE' {
  if (!dueDateStr) return 'NO_DATE';
  const { days, isOverdue, isToday } = getDaysRemaining(dueDateStr);
  if (isOverdue) return 'OVERDUE';
  if (isToday) return 'DUE_TODAY';
  if (days <= 3) return 'DUE_SOON';
  return 'NORMAL';
}

export function calculateDebtStatus(debt: Debt): DebtStatus {
  if (debt.paidAmount >= debt.amount) return 'PAID';
  
  if (debt.dueDate) {
    const { isOverdue } = getDaysRemaining(debt.dueDate);
    if (isOverdue) return 'OVERDUE';
  }
  
  if (debt.paidAmount > 0) return 'PARTIAL';
  
  return 'UNPAID';
}

export function calculateDebtMood(debt: Debt): DebtMood {
  if (debt.paidAmount >= debt.amount) return 'PAID';
  
  if (!debt.dueDate) {
    return debt.priority === 'HIGH' ? 'ATTENTION' : 'NORMAL';
  }
  
  const { days, isOverdue } = getDaysRemaining(debt.dueDate);
  
  if (isOverdue) return 'OVERDUE';
  if (days <= 3) return 'DUE_SOON';
  if (days <= 7 || debt.priority === 'HIGH') return 'ATTENTION';
  
  return 'NORMAL';
}

export const PASTEL_AVATAR_BG = [
  'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300',
  'bg-sky-100 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300',
  'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
  'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300',
  'bg-purple-100 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300',
  'bg-teal-100 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300',
  'bg-indigo-100 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300',
  'bg-pink-100 text-pink-700 dark:bg-pink-950/60 dark:text-pink-300',
  'bg-orange-100 text-orange-700 dark:bg-orange-950/60 dark:text-orange-300',
];

export const FUN_EMOJIS = ['🦊', '🐱', '🐼', '🐨', '🦁', '🐯', '🐰', '🐸', '🦄', '🐙', '🥑', '🍕', '☕', '🚀', '⭐', '🎈'];
