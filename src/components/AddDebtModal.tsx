import React, { useState, useEffect } from 'react';
import { Currency, Debt } from '../types';
import { parseNaturalLanguageDebt } from '../utils/naturalLanguageParser';
import { FUN_EMOJIS, PASTEL_AVATAR_BG } from '../utils/formatters';
import { X, Zap } from 'lucide-react';

interface AddDebtModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (
    debtData: Omit<Debt, 'id' | 'payments' | 'paidAmount' | 'updatedAt'>,
    editingId?: string
  ) => Promise<void> | void;
  editingDebt?: Debt | null;
  presetPersonName?: string;
  currency: Currency;
}

const CATEGORIES = [
  'Ăn trưa',
  'Cà Phê',
  'Đi lại',
  'Du lịch',
  'Giải trí',
  'Học tập',
  'Nhà cửa',
  'Khác',
];

export const AddDebtModal: React.FC<AddDebtModalProps> = ({
  isOpen,
  onClose,
  onSave,
  editingDebt,
  presetPersonName,
  currency,
}) => {
  const [nlInput, setNlInput] = useState('');
  const [personName, setPersonName] = useState('');
  const [amount, setAmount] = useState('');
  const [createdAt, setCreatedAt] = useState(new Date().toISOString().split('T')[0]);
  const [dueDate, setDueDate] = useState('');
  const [note, setNote] = useState('');
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [selectedEmoji, setSelectedEmoji] = useState(FUN_EMOJIS[0]);
  const [selectedBg, setSelectedBg] = useState(PASTEL_AVATAR_BG[0]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (editingDebt) {
      setPersonName(editingDebt.personName);
      setAmount(editingDebt.amount.toString());
      setCreatedAt(editingDebt.createdAt);
      setDueDate(editingDebt.dueDate || '');
      setNote(editingDebt.note || '');
      setCategory(editingDebt.category || CATEGORIES[0]);
      setSelectedEmoji(editingDebt.avatarEmoji || FUN_EMOJIS[0]);
      setSelectedBg(editingDebt.avatarBg || PASTEL_AVATAR_BG[0]);
      setError(null);
    } else if (isOpen) {
      setNlInput('');
      setPersonName(presetPersonName || '');
      setAmount('');
      setCreatedAt(new Date().toISOString().split('T')[0]);
      setDueDate('');
      setNote('');
      setCategory(CATEGORIES[0]);
      setSelectedEmoji(FUN_EMOJIS[Math.floor(Math.random() * 8)]);
      setSelectedBg(PASTEL_AVATAR_BG[Math.floor(Math.random() * PASTEL_AVATAR_BG.length)]);
      setError(null);
    }
  }, [editingDebt, presetPersonName, isOpen]);

  if (!isOpen) return null;

  const handleSmartParse = () => {
    if (!nlInput.trim()) return;
    const parsed = parseNaturalLanguageDebt(nlInput, currency);
    if (parsed) {
      if (!presetPersonName && parsed.personName) setPersonName(parsed.personName);
      if (parsed.amount > 0) setAmount(parsed.amount.toString());
      if (parsed.dueDate) setDueDate(parsed.dueDate);
      if (parsed.note) setNote(parsed.note);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const numAmount = parseFloat(amount);
    if (!personName.trim() || isNaN(numAmount) || numAmount <= 0) {
      setError('Vui lòng nhập tên và số tiền hợp lệ.');
      return;
    }

    setSaving(true);
    try {
      await onSave(
        {
          personName: personName.trim(),
          amount: numAmount,
          type: 'THEY_OWE_ME',
          createdAt,
          dueDate: dueDate || undefined,
          note: note.trim() || undefined,
          category,
          priority: 'MEDIUM',
          avatarEmoji: selectedEmoji,
          avatarBg: selectedBg,
        },
        editingDebt?.id
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể lưu khoản vay.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/30 backdrop-blur-sm overflow-y-auto">
      <div
        id="modal-add-debt"
        className="animate-apple-modal relative w-full sm:max-w-lg rounded-t-[28px] sm:rounded-[28px] bg-white p-5 sm:p-7 border border-black/[0.06] shadow-[0_24px_60px_rgba(0,0,0,0.14)] sm:my-8 max-h-[92dvh] overflow-y-auto pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:pb-7"
      >
        <div className="flex items-center justify-between pb-4 border-b border-black/[0.06]">
          <div>
            <h2 className="text-lg font-semibold tracking-[-0.015em] text-[#1D1D1F]">
              {editingDebt
                ? 'Chỉnh sửa khoản vay'
                : presetPersonName
                ? `Thêm khoản vay cho ${presetPersonName}`
                : 'Thêm khoản vay mới'}
            </h2>
            <p className="text-xs text-[#86868B] mt-0.5">
              Ghi nhận số tiền cần thanh toán trên Link.Pay
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-[#F5F5F7] text-[#86868B] hover:text-[#1D1D1F] flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {!editingDebt && (
          <div className="mt-4 p-2.5 rounded-2xl bg-[#F5F5F7] flex gap-2">
            <input
              type="text"
              value={nlInput}
              onChange={(e) => setNlInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleSmartParse();
                }
              }}
              placeholder='Nhập nhanh: "500k ăn trưa hạn 25/12"'
              className="flex-1 bg-transparent px-2 text-xs text-[#1D1D1F] placeholder-[#86868B] focus:outline-none"
            />
            <button
              type="button"
              onClick={handleSmartParse}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#1D1D1F] text-white text-xs font-medium hover:bg-black transition-colors cursor-pointer shrink-0"
            >
              <Zap className="w-3 h-3" />
              <span>Điền nhanh</span>
            </button>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#1D1D1F]">
                Người vay *
              </label>
              <input
                type="text"
                required
                value={personName}
                onChange={(e) => setPersonName(e.target.value)}
                readOnly={Boolean(presetPersonName && !editingDebt)}
                placeholder="Tên (Sáng, Dương, Tuấn...)"
                className="w-full px-3.5 py-2.5 rounded-2xl bg-[#F5F5F7] text-sm text-[#1D1D1F] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#0071E3] read-only:opacity-70"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#1D1D1F]">
                Số tiền ({currency}) *
              </label>
              <input
                type="number"
                required
                min="1"
                step="any"
                autoFocus={Boolean(presetPersonName)}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="500000"
                className="w-full px-3.5 py-2.5 rounded-2xl bg-[#F5F5F7] text-sm font-bold tabular-nums text-[#1D1D1F] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#0071E3]"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#1D1D1F]">
              Lý do / Ghi chú
            </label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Ví dụ: Ăn trưa văn phòng, mua hộ vé..."
              className="w-full px-3.5 py-2.5 rounded-2xl bg-[#F5F5F7] text-sm text-[#1D1D1F] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#0071E3]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#1D1D1F]">
                Danh mục
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3 py-2.5 rounded-2xl bg-[#F5F5F7] text-xs sm:text-sm text-[#1D1D1F] focus:bg-white focus:outline-none cursor-pointer"
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#1D1D1F]">
                Ngày vay
              </label>
              <input
                type="date"
                value={createdAt}
                onChange={(e) => setCreatedAt(e.target.value)}
                className="w-full px-3 py-2.5 rounded-2xl bg-[#F5F5F7] text-xs sm:text-sm text-[#1D1D1F]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#1D1D1F]">
                Hạn trả
              </label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full px-3 py-2.5 rounded-2xl bg-[#F5F5F7] text-xs sm:text-sm text-[#1D1D1F]"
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
              disabled={saving}
              className="px-5 py-2.5 rounded-full text-xs font-semibold text-white bg-[#1D1D1F] hover:bg-black disabled:opacity-50 transition-colors cursor-pointer"
            >
              {saving ? 'Đang lưu...' : editingDebt ? 'Cập nhật' : 'Lưu khoản vay'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
