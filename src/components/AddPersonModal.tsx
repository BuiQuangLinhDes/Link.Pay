import React, { useState, useEffect } from 'react';
import { Currency } from '../types';
import { FUN_EMOJIS } from '../utils/formatters';
import { X } from 'lucide-react';

interface AddPersonModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreatePerson: (payload: {
    name: string;
    avatarEmoji: string;
    initialAmount?: number;
    note?: string;
    dueDate?: string;
  }) => Promise<void>;
  currency: Currency;
}

export const AddPersonModal: React.FC<AddPersonModalProps> = ({
  isOpen,
  onClose,
  onCreatePerson,
  currency,
}) => {
  const [name, setName] = useState('');
  const [avatarEmoji, setAvatarEmoji] = useState(FUN_EMOJIS[0]);
  const [initialAmount, setInitialAmount] = useState('');
  const [note, setNote] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setName('');
      setAvatarEmoji(FUN_EMOJIS[Math.floor(Math.random() * 8)]);
      setInitialAmount('');
      setNote('');
      setDueDate('');
      setError(null);
      setSubmitting(false);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedName = name.trim();
    if (!trimmedName) {
      setError('Vui lòng nhập tên.');
      return;
    }

    const parsedAmount = initialAmount.trim() ? Number(initialAmount) : undefined;
    if (parsedAmount !== undefined && (!Number.isFinite(parsedAmount) || parsedAmount <= 0)) {
      setError('Số tiền ban đầu không hợp lệ.');
      return;
    }

    setSubmitting(true);
    try {
      await onCreatePerson({
        name: trimmedName,
        avatarEmoji,
        initialAmount: parsedAmount,
        note: note.trim() || undefined,
        dueDate: dueDate || undefined,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tạo thẻ.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/30 backdrop-blur-sm overflow-y-auto">
      <div className="animate-apple-modal relative w-full sm:max-w-md rounded-t-[28px] sm:rounded-[28px] bg-white p-5 sm:p-7 border border-black/[0.06] shadow-[0_24px_60px_rgba(0,0,0,0.12)] max-h-[92dvh] overflow-y-auto pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:pb-7">
        <div className="flex items-center justify-between pb-4 border-b border-black/[0.06]">
          <div>
            <h2 className="text-lg font-semibold tracking-[-0.015em] text-[#1D1D1F]">
              Thêm con nợ
            </h2>
            <p className="text-xs text-[#86868B] mt-0.5">
              Tạo thẻ riêng cho người này trên Link.Pay
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-[#F5F5F7] text-[#86868B] hover:text-[#1D1D1F] flex items-center justify-center transition-colors cursor-pointer"
            aria-label="Đóng"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#1D1D1F]">
              Tên *
            </label>
            <input
              type="text"
              autoFocus
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ví dụ: Minh, Sáng, Dương..."
              className="w-full px-4 py-2.5 rounded-2xl bg-[#F5F5F7] border border-transparent text-sm text-[#1D1D1F] placeholder-[#86868B] focus:bg-white focus:border-[#0071E3] focus:outline-none transition-colors"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#1D1D1F]">
              Biểu tượng
            </label>
            <div className="flex flex-wrap gap-2">
              {FUN_EMOJIS.slice(0, 8).map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => setAvatarEmoji(emoji)}
                  className={`w-9 h-9 rounded-xl flex items-center justify-center text-base transition-all cursor-pointer ${
                    avatarEmoji === emoji
                      ? 'bg-[#1D1D1F] scale-105 shadow-xs'
                      : 'bg-[#F5F5F7] hover:bg-gray-200/70'
                  }`}
                >
                  {emoji}
                </button>
              ))}
            </div>
          </div>

          {/* Optional initial loan */}
          <div className="pt-3 border-t border-black/[0.06] space-y-3">
            <p className="text-xs font-medium text-[#86868B]">
              Khoản vay đầu tiên (có thể bỏ trống và thêm sau)
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              <input
                type="number"
                min="1"
                step="any"
                value={initialAmount}
                onChange={(e) => setInitialAmount(e.target.value)}
                placeholder={`Số tiền (${currency})`}
                className="w-full px-3.5 py-2 rounded-2xl bg-[#F5F5F7] text-xs sm:text-sm text-[#1D1D1F] placeholder-[#86868B] tabular-nums focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#0071E3]"
              />
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full px-3.5 py-2 rounded-2xl bg-[#F5F5F7] text-xs sm:text-sm text-[#1D1D1F] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#0071E3]"
              />
            </div>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Lý do vay (ví dụ: Ăn trưa, Cà phê...)"
              className="w-full px-3.5 py-2 rounded-2xl bg-[#F5F5F7] text-xs sm:text-sm text-[#1D1D1F] placeholder-[#86868B] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#0071E3]"
            />
          </div>

          {error && (
            <p className="text-xs font-medium text-[#DC2626] bg-[#FEF2F2] px-3.5 py-2 rounded-xl">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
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
              className="px-5 py-2.5 rounded-full text-xs font-semibold text-white bg-[#1D1D1F] hover:bg-black disabled:opacity-50 transition-colors cursor-pointer"
            >
              {submitting ? 'Đang tạo...' : 'Tạo card'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
