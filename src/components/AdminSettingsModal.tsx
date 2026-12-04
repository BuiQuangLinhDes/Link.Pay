import {PrivateQr} from './PrivateQr';
import React, { useState, useEffect, useRef } from 'react';
import { Currency, Debt, LedgerSettings } from '../types';
import { exportDebtsToCSV, exportDebtsToJSON } from '../utils/storage';
import { changeAdminPin, uploadQrImageApi } from '../utils/api';
import { prepareQrImageForUpload } from '../utils/imageUpload';
import { Check, CheckCheck, Download, KeyRound, QrCode, Trash2, Upload, X } from 'lucide-react';

interface AdminSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: LedgerSettings;
  debts: Debt[];
  onSaveSettings: (next: Partial<LedgerSettings>) => Promise<void>;
  onImportDebts: (debts: Debt[]) => Promise<void>;
  onClearAll: () => Promise<void>;
  onResetDemo: () => Promise<void>;
  onSettleAllDebts: () => Promise<void>;
}

export const AdminSettingsModal: React.FC<AdminSettingsModalProps> = ({
  isOpen,
  onClose,
  settings,
  debts,
  onSaveSettings,
  onImportDebts,
  onClearAll,
  onResetDemo,
  onSettleAllDebts,
}) => {
  const [ownerName, setOwnerName] = useState(settings.ownerName);
  const [currency, setCurrency] = useState<Currency>(settings.currency);
  const [qrImageUrl, setQrImageUrl] = useState(settings.defaultPayment?.qrImageUrl || '');
  const [bankName, setBankName] = useState(settings.defaultPayment?.bankName || '');
  const [accountNumber, setAccountNumber] = useState(settings.defaultPayment?.accountNumber || '');
  const [accountHolder, setAccountHolder] = useState(settings.defaultPayment?.accountHolder || '');
  const [uploadingQr, setUploadingQr] = useState(false);

  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [pinMsg, setPinMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [confirmSettleAll, setConfirmSettleAll] = useState(false);
  const [saving, setSaving] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const qrInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setOwnerName(settings.ownerName);
      setCurrency(settings.currency);
      setQrImageUrl(settings.defaultPayment?.qrImageUrl || '');
      setBankName(settings.defaultPayment?.bankName || '');
      setAccountNumber(settings.defaultPayment?.accountNumber || '');
      setAccountHolder(settings.defaultPayment?.accountHolder || '');
      setCurrentPin('');
      setNewPin('');
      setPinMsg(null);
      setConfirmClear(false);
      setConfirmSettleAll(false);
    }
  }, [isOpen, settings]);

  if (!isOpen) return null;

  const handleQrUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingQr(true);
    setPinMsg(null);
    try {
      const dataUrl = await prepareQrImageForUpload(file);
      const res = await uploadQrImageApi(dataUrl);
      setQrImageUrl(res.url);
    } catch (err) {
      setPinMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Không thể tải ảnh QR.',
      });
    } finally {
      setUploadingQr(false);
      e.target.value = '';
    }
  };

  const handleSaveGeneral = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const summaryParts = [bankName.trim(), accountNumber.trim(), accountHolder.trim()].filter(
        Boolean
      );
      await onSaveSettings({
        ownerName: ownerName.trim() || 'Linh',
        currency,
        paymentInfo: summaryParts.join(' · '),
        defaultPayment: {
          qrImageUrl: qrImageUrl.trim(),
          bankName: bankName.trim(),
          accountNumber: accountNumber.trim(),
          accountHolder: accountHolder.trim(),
        },
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const handleChangePin = async (e: React.FormEvent) => {
    e.preventDefault();
    setPinMsg(null);
    if (newPin.trim().length < 4) {
      setPinMsg({ type: 'err', text: 'Mã PIN mới phải có ít nhất 4 ký tự.' });
      return;
    }
    try {
      await changeAdminPin(currentPin.trim(), newPin.trim());
      setCurrentPin('');
      setNewPin('');
      setPinMsg({ type: 'ok', text: 'Đã đổi mã PIN thành công.' });
    } catch (err) {
      setPinMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Không thể đổi mã PIN.',
      });
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (evt) => {
      try {
        const parsed = JSON.parse(String(evt.target?.result || ''));
        if (Array.isArray(parsed)) {
          await onImportDebts(parsed);
          onClose();
        }
      } catch {
        setPinMsg({ type: 'err', text: 'File JSON không hợp lệ.' });
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/30 backdrop-blur-sm overflow-y-auto"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-apple-modal relative w-full sm:max-w-lg rounded-t-[28px] sm:rounded-[28px] bg-white p-5 sm:p-7 border border-black/[0.06] shadow-[0_24px_60px_rgba(0,0,0,0.14)] max-h-[92dvh] flex flex-col"
      >
        <div className="flex items-center justify-between pb-4 border-b border-black/[0.06] shrink-0">
          <div>
            <h2 className="text-lg font-semibold tracking-[-0.015em] text-[#1D1D1F]">
              Cài đặt quản trị
            </h2>
            <p className="text-xs text-[#86868B] mt-0.5">
              Cấu hình thông tin nhận tiền mặc định cho tất cả thẻ
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-[#F5F5F7] text-[#86868B] hover:text-[#1D1D1F] flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="overflow-y-auto pr-0.5 flex-1 space-y-5 mt-4 pb-[env(safe-area-inset-bottom)]">
          <form onSubmit={handleSaveGeneral} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#1D1D1F]">
                  Tên chủ sổ
                </label>
                <input
                  type="text"
                  value={ownerName}
                  onChange={(e) => setOwnerName(e.target.value)}
                  placeholder="Linh"
                  className="w-full px-3.5 py-2.5 rounded-2xl bg-[#F5F5F7] text-sm text-[#1D1D1F] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#0071E3]"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#1D1D1F]">
                  Đơn vị tiền tệ
                </label>
                <select
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value as Currency)}
                  className="w-full px-3.5 py-2.5 rounded-2xl bg-[#F5F5F7] text-sm text-[#1D1D1F] focus:bg-white focus:outline-none cursor-pointer"
                >
                  <option value="VND">VND (₫)</option>
                  <option value="USD">USD ($)</option>
                  <option value="EUR">EUR (€)</option>
                  <option value="JPY">JPY (¥)</option>
                  <option value="GBP">GBP (£)</option>
                </select>
              </div>
            </div>

            {/* Default Payment / QR section */}
            <div className="p-4 rounded-2xl bg-[#F5F5F7] space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#1D1D1F]">
                  Thông tin “Trả nợ” mặc định (QR & Ngân hàng)
                </span>
                {qrImageUrl && (
                  <button
                    type="button"
                    onClick={() => setQrImageUrl('')}
                    className="text-xs font-medium text-[#DC2626] hover:underline cursor-pointer"
                  >
                    Xóa QR
                  </button>
                )}
              </div>

              <input
                ref={qrInputRef}
                type="file"
                accept="image/*"
                onChange={handleQrUpload}
                className="hidden"
              />

              <div className="flex items-center gap-3">
                {qrImageUrl ? (
                  <PrivateQr
                    src={qrImageUrl}
                    alt="QR mặc định"
                    className="w-16 h-16 rounded-xl object-contain bg-white border border-black/[0.06] p-1 shrink-0"
                  />
                ) : (
                  <div className="w-16 h-16 rounded-xl bg-white border border-dashed border-black/15 flex items-center justify-center text-[#86868B] shrink-0">
                    <QrCode className="w-5 h-5" />
                  </div>
                )}

                <button
                  type="button"
                  disabled={uploadingQr}
                  onClick={() => qrInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white border border-black/[0.08] text-xs font-semibold text-[#1D1D1F] hover:bg-gray-50 disabled:opacity-50 transition-colors cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>{uploadingQr ? 'Đang tải...' : 'Tải ảnh mã QR'}</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="text"
                  value={bankName}
                  onChange={(e) => setBankName(e.target.value)}
                  placeholder="Ngân hàng (MB, VCB...)"
                  className="w-full px-3.5 py-2 rounded-xl bg-white text-xs sm:text-sm text-[#1D1D1F] placeholder-[#86868B] focus:outline-none focus:ring-1 focus:ring-[#0071E3]"
                />
                <input
                  type="text"
                  value={accountNumber}
                  onChange={(e) => setAccountNumber(e.target.value)}
                  placeholder="Số tài khoản"
                  className="w-full px-3.5 py-2 rounded-xl bg-white text-xs sm:text-sm font-mono text-[#1D1D1F] placeholder-[#86868B] focus:outline-none focus:ring-1 focus:ring-[#0071E3]"
                />
              </div>
              <input
                type="text"
                value={accountHolder}
                onChange={(e) => setAccountHolder(e.target.value)}
                placeholder="Tên người nhận (Ví dụ: BUI QUANG LINH)"
                className="w-full px-3.5 py-2 rounded-xl bg-white text-xs sm:text-sm uppercase text-[#1D1D1F] placeholder-[#86868B] focus:outline-none focus:ring-1 focus:ring-[#0071E3]"
              />
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={saving || uploadingQr}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full text-xs font-semibold text-white bg-[#1D1D1F] hover:bg-black disabled:opacity-50 transition-colors cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                <span>{saving ? 'Đang lưu...' : 'Lưu cài đặt'}</span>
              </button>
            </div>
          </form>

          <form onSubmit={handleChangePin} className="pt-5 border-t border-black/[0.06] space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#1D1D1F]">
              <KeyRound className="w-4 h-4 text-[#86868B]" />
              <span>Đổi mã PIN quản trị</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                type="password"
                value={currentPin}
                onChange={(e) => setCurrentPin(e.target.value)}
                placeholder="PIN hiện tại"
                className="px-3.5 py-2.5 rounded-2xl bg-[#F5F5F7] text-xs text-[#1D1D1F] focus:bg-white focus:outline-none"
              />
              <input
                type="password"
                value={newPin}
                onChange={(e) => setNewPin(e.target.value)}
                placeholder="PIN mới (≥4 ký tự)"
                className="px-3.5 py-2.5 rounded-2xl bg-[#F5F5F7] text-xs text-[#1D1D1F] focus:bg-white focus:outline-none"
              />
              <button
                type="submit"
                className="px-4 py-2.5 rounded-full bg-[#F5F5F7] hover:bg-gray-200/70 text-xs font-semibold text-[#1D1D1F] transition-colors cursor-pointer"
              >
                Cập nhật PIN
              </button>
            </div>
            {pinMsg && (
              <p
                className={`text-xs font-medium ${
                  pinMsg.type === 'ok' ? 'text-[#059669]' : 'text-[#DC2626]'
                }`}
              >
                {pinMsg.text}
              </p>
            )}
          </form>

          <div className="pt-5 border-t border-black/[0.06] space-y-3">
            <p className="text-xs font-semibold text-[#1D1D1F]">
              Sao lưu & Dữ liệu ({debts.length} khoản)
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => exportDebtsToJSON(debts)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#F5F5F7] hover:bg-gray-200/70 text-xs font-medium text-[#1D1D1F] cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Xuất JSON</span>
              </button>

              <button
                type="button"
                onClick={() => exportDebtsToCSV(debts)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#F5F5F7] hover:bg-gray-200/70 text-xs font-medium text-[#1D1D1F] cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Xuất CSV</span>
              </button>

              <input
                ref={fileInputRef}
                type="file"
                accept=".json"
                onChange={handleFileChange}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#F5F5F7] hover:bg-gray-200/70 text-xs font-medium text-[#1D1D1F] cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Khôi phục JSON</span>
              </button>
            </div>

            <div className="pt-2 flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={async () => {
                  await onResetDemo();
                  onClose();
                }}
                className="text-xs font-medium text-[#86868B] hover:text-[#1D1D1F] underline cursor-pointer"
              >
                Nạp lại dữ liệu mẫu
              </button>

              <div className="flex flex-wrap items-center gap-2">
                {debts.some((d) => d.paidAmount < d.amount) &&
                  (!confirmSettleAll ? (
                    <button
                      type="button"
                      onClick={() => setConfirmSettleAll(true)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-medium text-[#059669] bg-[#ECFDF5] hover:bg-[#D1FAE5] cursor-pointer"
                    >
                      <CheckCheck className="w-3.5 h-3.5" />
                      <span>Đã thanh toán hết</span>
                    </button>
                  ) : (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={async () => {
                          await onSettleAllDebts();
                          onClose();
                        }}
                        className="px-3 py-1.5 rounded-full bg-[#059669] text-white text-xs font-semibold cursor-pointer"
                      >
                        Xác nhận trả hết
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmSettleAll(false)}
                        className="px-2.5 py-1.5 rounded-full bg-[#F5F5F7] text-[#6E6E73] text-xs font-medium cursor-pointer"
                      >
                        Hủy
                      </button>
                    </div>
                  ))}

                {!confirmClear ? (
                  <button
                    type="button"
                    onClick={() => setConfirmClear(true)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-medium text-[#DC2626] bg-[#FEF2F2] hover:bg-[#FEE2E2] cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Xóa toàn bộ</span>
                  </button>
                ) : (
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-[#DC2626] font-medium">Chắc chắn?</span>
                    <button
                      type="button"
                      onClick={async () => {
                        await onClearAll();
                        onClose();
                      }}
                      className="px-3 py-1.5 rounded-full bg-[#DC2626] text-white text-xs font-semibold cursor-pointer"
                    >
                      Xóa hết
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmClear(false)}
                      className="px-2.5 py-1.5 rounded-full bg-[#F5F5F7] text-[#6E6E73] text-xs font-medium cursor-pointer"
                    >
                      Hủy
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
