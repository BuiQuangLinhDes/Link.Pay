import React, { useState, useEffect } from 'react';
import { Currency, Debt } from '../types';
import { formatCurrency } from '../utils/formatters';
import confetti from 'canvas-confetti';
import { CheckCircle2, CreditCard, Sparkles, X } from 'lucide-react';

interface RecordPaymentModalProps {
  isOpen: boolean;
  onClose: () => void;
  debt: Debt | null;
  currency: Currency;
  onPaymentRecorded: (
    debtId: string,
    payload: { amount: number; date: string; note?: string },
    isFullClear: boolean
  ) => Promise<void>;
}

export const RecordPaymentModal: React.FC<RecordPaymentModalProps> = ({
  isOpen,
  onClose,
  debt,
  currency,
  onPaymentRecorded,
}) => {
  const [payAmount, setPayAmount] = useState<string>('');
  const [payNote, setPayNote] = useState<string>('Chuyển khoản');
  const [payDate, setPayDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [showCelebration, setShowCelebration] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen && debt) {
      const rem = Math.max(0, debt.amount - debt.paidAmount);
      setPayAmount(rem > 0 ? rem.toString() : '');
      setPayNote('Chuyển khoản');
      setPayDate(new Date().toISOString().split('T')[0]);
      setShowCelebration(false);
      setError(null);
      setSubmitting(false);
    }
  }, [isOpen, debt]);

  if (!isOpen || !debt) return null;

  const remaining = Math.max(0, debt.amount - debt.paidAmount);

  const handleQuickPreset = (ratio: number) => {
    const val = Math.round(remaining * ratio);
    setPayAmount(val.toString());
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const amountVal = parseFloat(payAmount);

    if (isNaN(amountVal) || amountVal <= 0) {
      setError('Vui lòng nhập số tiền thanh toán hợp lệ.');
      return;
    }

    const isFullClear = debt.paidAmount + amountVal >= debt.amount;
    setSubmitting(true);

    try {
      await onPaymentRecorded(
        debt.id,
        {
          amount: amountVal,
          date: payDate,
          note: payNote.trim() || undefined,
        },
        isFullClear
      );

      if (isFullClear) {
        try {
          confetti({
            particleCount: 70,
            spread: 65,
            origin: { y: 0.6 },
            colors: ['#059669', '#0071E3', '#FDE68A'],
          });
        } catch {
          // ignore
        }
        setShowCelebration(true);
        setTimeout(() => {
          setShowCelebration(false);
          onClose();
        }, 850);
      } else {
        onClose();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể ghi nhận thanh toán.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/30 backdrop-blur-sm">
      <div
        id="modal-record-payment"
        className="animate-apple-modal relative w-full sm:max-w-md rounded-t-[28px] sm:rounded-[28px] bg-white p-5 sm:p-7 border border-black/[0.06] shadow-[0_24px_60px_rgba(0,0,0,0.14)] max-h-[92dvh] overflow-y-auto pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:pb-7"
      >
        {showCelebration && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center rounded-[28px] bg-[#059669] text-white p-6 text-center">
            <Sparkles className="w-12 h-12 text-yellow-200 mb-2" />
            <h3 className="text-xl font-bold">Đã thanh toán đủ</h3>
            <p className="text-xs text-emerald-100 mt-1">
              {debt.personName} đã hoàn tất khoản này.
            </p>
          </div>
        )}

        <div className="flex items-center justify-between pb-4 border-b border-black/[0.06]">
          <div className="flex items-center gap-3">
            <div className="flex items-center justify-center w-10 h-10 rounded-2xl bg-[#ECFDF5] text-[#059669]">
              <CreditCard className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold tracking-[-0.015em] text-[#1D1D1F]">
                Ghi nhận thanh toán
              </h2>
              <p className="text-xs text-[#86868B]">{debt.personName}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-[#F5F5F7] text-[#86868B] hover:text-[#1D1D1F] flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="mt-4 p-4 rounded-2xl bg-[#F5F5F7] space-y-1.5 text-xs">
          <div className="flex items-center justify-between text-[#86868B]">
            <span>Tổng khoản vay</span>
            <span className="font-semibold text-[#1D1D1F] tabular-nums">
              {formatCurrency(debt.amount, currency)}
            </span>
          </div>
          <div className="flex items-center justify-between text-[#86868B]">
            <span>Đã trả</span>
            <span className="font-semibold text-[#059669] tabular-nums">
              {formatCurrency(debt.paidAmount, currency)}
            </span>
          </div>
          <div className="flex items-center justify-between pt-2 border-t border-black/[0.06] font-semibold">
            <span className="text-[#1D1D1F]">Còn lại</span>
            <span className="text-sm text-[#1D1D1F] tabular-nums">
              {formatCurrency(remaining, currency)}
            </span>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#1D1D1F]">
              Số tiền đã trả ({currency}) *
            </label>
            <input
              type="number"
              required
              min="1"
              max={remaining > 0 ? remaining : undefined}
              step="any"
              value={payAmount}
              onChange={(e) => setPayAmount(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-2xl bg-[#F5F5F7] text-[#1D1D1F] font-bold text-base tabular-nums focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#0071E3]"
            />

            {remaining > 0 && (
              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => handleQuickPreset(1)}
                  className="flex-1 py-1.5 rounded-full text-xs font-medium bg-[#F5F5F7] text-[#1D1D1F] hover:bg-gray-200/70 transition-colors cursor-pointer tabular-nums"
                >
                  Trả hết ({formatCurrency(remaining, currency)})
                </button>
                <button
                  type="button"
                  onClick={() => handleQuickPreset(0.5)}
                  className="flex-1 py-1.5 rounded-full text-xs font-medium bg-[#F5F5F7] text-[#6E6E73] hover:bg-gray-200/70 transition-colors cursor-pointer tabular-nums"
                >
                  50% ({formatCurrency(Math.round(remaining * 0.5), currency)})
                </button>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#1D1D1F]">
                Hình thức / Ghi chú
              </label>
              <input
                type="text"
                value={payNote}
                onChange={(e) => setPayNote(e.target.value)}
                placeholder="Chuyển khoản, tiền mặt..."
                className="w-full px-3.5 py-2 rounded-2xl bg-[#F5F5F7] text-xs sm:text-sm text-[#1D1D1F]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#1D1D1F]">
                Ngày thanh toán
              </label>
              <input
                type="date"
                value={payDate}
                onChange={(e) => setPayDate(e.target.value)}
                className="w-full px-3.5 py-2 rounded-2xl bg-[#F5F5F7] text-xs sm:text-sm text-[#1D1D1F]"
              />
            </div>
          </div>

          {error && (
            <p className="text-xs font-medium text-[#DC2626] bg-[#FEF2F2] px-3 py-2 rounded-xl">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-4 border-t border-black/[0.06]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-full text-xs font-medium text-[#86868B] hover:text-[#1D1D1F] transition-colors cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full text-xs font-semibold text-white bg-[#1D1D1F] hover:bg-black disabled:opacity-50 transition-colors cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{submitting ? 'Đang lưu...' : 'Xác nhận'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
