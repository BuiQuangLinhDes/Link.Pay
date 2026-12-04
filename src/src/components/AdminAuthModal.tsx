import React, { useState, useEffect } from 'react';
import { Lock, ShieldCheck, X } from 'lucide-react';
import { setupAdminPin, unlockAdmin } from '../utils/api';

interface AdminAuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  isPinConfigured: boolean;
  onSuccess: () => void;
}

export const AdminAuthModal: React.FC<AdminAuthModalProps> = ({
  isOpen,
  onClose,
  isPinConfigured,
  onSuccess,
}) => {
  const [pin, setPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setPin('');
      setConfirmPin('');
      setError(null);
      setSubmitting(false);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmed = pin.trim();
    if (trimmed.length < 4) {
      setError('Mã PIN phải có ít nhất 4 ký tự.');
      return;
    }

    if (!isPinConfigured && trimmed !== confirmPin.trim()) {
      setError('Mã PIN xác nhận không khớp.');
      return;
    }

    setSubmitting(true);
    try {
      if (isPinConfigured) {
        await unlockAdmin(trimmed);
      } else {
        await setupAdminPin(trimmed);
      }
      onSuccess();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể xác thực.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/30 backdrop-blur-sm">
      <div className="animate-apple-modal relative w-full sm:max-w-sm rounded-t-[28px] sm:rounded-[28px] bg-white p-5 sm:p-7 border border-black/[0.06] shadow-[0_24px_60px_rgba(0,0,0,0.14)] pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:pb-7">
        <div className="flex items-center justify-between pb-4 border-b border-black/[0.06]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#F5F5F7] text-[#1D1D1F] flex items-center justify-center">
              {isPinConfigured ? <Lock className="w-4 h-4" /> : <ShieldCheck className="w-4 h-4" />}
            </div>
            <div>
              <h2 className="text-base font-semibold tracking-[-0.015em] text-[#1D1D1F]">
                {isPinConfigured ? 'Mở khóa quản trị' : 'Thiết lập mã PIN'}
              </h2>
              <p className="text-xs text-[#86868B]">
                {isPinConfigured
                  ? 'Chỉ chủ sổ có quyền thêm hoặc sửa'
                  : 'Tạo mã PIN cho lần đầu sử dụng'}
              </p>
            </div>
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
              {isPinConfigured ? 'Mã PIN quản trị' : 'Mã PIN mới (tối thiểu 4 ký tự)'}
            </label>
            <input
              type="password"
              autoFocus
              required
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              placeholder="••••"
              className="w-full px-4 py-2.5 rounded-2xl bg-[#F5F5F7] text-[#1D1D1F] text-sm font-medium focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#0071E3]"
            />
          </div>

          {!isPinConfigured && (
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#1D1D1F]">
                Nhập lại mã PIN
              </label>
              <input
                type="password"
                required
                value={confirmPin}
                onChange={(e) => setConfirmPin(e.target.value)}
                placeholder="••••"
                className="w-full px-4 py-2.5 rounded-2xl bg-[#F5F5F7] text-[#1D1D1F] text-sm font-medium focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#0071E3]"
              />
            </div>
          )}

          {error && (
            <p className="text-xs font-medium text-[#DC2626] bg-[#FEF2F2] px-3 py-2 rounded-xl">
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
              className="px-5 py-2 rounded-full text-xs font-semibold text-white bg-[#1D1D1F] hover:bg-black disabled:opacity-50 transition-colors cursor-pointer"
            >
              {submitting ? 'Đang xử lý...' : isPinConfigured ? 'Mở khóa' : 'Lưu & Mở khóa'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
