import {CardAccess} from './CardAccess';
import {PrivateQr} from './PrivateQr';
import React, { useEffect, useRef, useState } from 'react';
import { Debt, LedgerSettings, PaymentProfile, PersonProfile } from '../types';
import { formatCurrency, formatDate, getDueLabel, getDueStatus } from '../utils/formatters';
import { prepareQrImageForUpload } from '../utils/imageUpload';
import { uploadQrImageApi } from '../utils/api';
import {
  Check,
  CheckCheck,
  Copy,
  CreditCard,
  Edit2,
  Plus,
  QrCode,
  Trash2,
  Upload,
  X,
} from 'lucide-react';

interface PersonDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  person: PersonProfile | null;
  debts: Debt[];
  settings: LedgerSettings;
  isAdmin: boolean;
  onAddLoanForPerson?: (personName: string) => void;
  onRecordPayment?: (debt: Debt) => void;
  onEditDebt?: (debt: Debt) => void;
  onDeleteDebt?: (debtId: string) => Promise<void>;
  onDeletePerson?: (personName: string) => Promise<void>;
  onSavePersonPayment?: (personName: string, payment: PaymentProfile) => Promise<void>;
  onSettleAllForPerson?: (personName: string) => Promise<void>;
}

export const PersonDetailModal: React.FC<PersonDetailModalProps> = ({
  isOpen,
  onClose,
  person,
  debts,
  settings,
  isAdmin,
  onAddLoanForPerson,
  onRecordPayment,
  onEditDebt,
  onDeleteDebt,
  onDeletePerson,
  onSavePersonPayment,
  onSettleAllForPerson,
}) => {
  const [activeTab, setActiveTab] = useState<'history' | 'repay'>('history');
  const [copiedField, setCopiedField] = useState<'bank' | 'account' | 'holder' | 'amount' | null>(
    null
  );
  const [confirmDeletePerson, setConfirmDeletePerson] = useState(false);
  const [confirmDeleteDebtId, setConfirmDeleteDebtId] = useState<string | null>(null);
  const [settlingAll, setSettlingAll] = useState(false);

  // Admin per-card payment editor state
  const [isEditingPayment, setIsEditingPayment] = useState(false);
  const [qrImageUrl, setQrImageUrl] = useState('');
  const [bankName, setBankName] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [accountHolder, setAccountHolder] = useState('');
  const [uploadingQr, setUploadingQr] = useState(false);
  const [savingPayment, setSavingPayment] = useState(false);
  const [paymentError, setPaymentError] = useState<string | null>(null);
  const qrFileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen && person) {
      setActiveTab('history');
      setConfirmDeletePerson(false);
      setConfirmDeleteDebtId(null);
      setIsEditingPayment(false);
      setPaymentError(null);
      setQrImageUrl(person.payment?.qrImageUrl || '');
      setBankName(person.payment?.bankName || '');
      setAccountNumber(person.payment?.accountNumber || '');
      setAccountHolder(person.payment?.accountHolder || '');
    }
  }, [isOpen, person]);

  if (!isOpen || !person) return null;

  const sortedDebts = [...debts].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );

  const totalRemaining = sortedDebts.reduce(
    (sum, d) => sum + Math.max(0, d.amount - d.paidAmount),
    0
  );

  const def = settings.defaultPayment || {};
  const custom = person.payment || {};
  const effectivePayment: PaymentProfile = {
    qrImageUrl: custom.qrImageUrl || def.qrImageUrl || '',
    bankName: custom.bankName || def.bankName || '',
    accountNumber: custom.accountNumber || def.accountNumber || '',
    accountHolder: custom.accountHolder || def.accountHolder || '',
  };

  const hasCustomOverride = Boolean(
    custom.qrImageUrl || custom.bankName || custom.accountNumber || custom.accountHolder
  );
  const hasAnyPaymentInfo = Boolean(
    effectivePayment.qrImageUrl ||
      effectivePayment.bankName ||
      effectivePayment.accountNumber ||
      effectivePayment.accountHolder
  );

  const handleCopy = (value: string, field: 'bank' | 'account' | 'holder' | 'amount') => {
    if (!value) return;
    navigator.clipboard?.writeText(value).catch(() => {});
    setCopiedField(field);
    setTimeout(() => setCopiedField(null), 1800);
  };

  const handleSettleAll = async () => {
    if (settlingAll || totalRemaining <= 0) return;
    setSettlingAll(true);
    try {
      await onSettleAllForPerson(person.name);
    } finally {
      setSettlingAll(false);
    }
  };

  const handleQrFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPaymentError(null);
    setUploadingQr(true);
    try {
      const dataUrl = await prepareQrImageForUpload(file);
      const res = await uploadQrImageApi(dataUrl);
      setQrImageUrl(res.url);
    } catch (err) {
      setPaymentError(err instanceof Error ? err.message : 'Không thể tải ảnh QR.');
    } finally {
      setUploadingQr(false);
      e.target.value = '';
    }
  };

  const handleSaveCardPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    setPaymentError(null);
    setSavingPayment(true);
    try {
      await onSavePersonPayment(person.name, {
        qrImageUrl: qrImageUrl.trim(),
        bankName: bankName.trim(),
        accountNumber: accountNumber.trim(),
        accountHolder: accountHolder.trim(),
      });
      setIsEditingPayment(false);
    } catch (err) {
      setPaymentError(err instanceof Error ? err.message : 'Không thể lưu thông tin.');
    } finally {
      setSavingPayment(false);
    }
  };

  const handleResetCardPaymentToDefault = async () => {
    setSavingPayment(true);
    try {
      await onSavePersonPayment(person.name, {});
      setQrImageUrl('');
      setBankName('');
      setAccountNumber('');
      setAccountHolder('');
      setIsEditingPayment(false);
    } finally {
      setSavingPayment(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/30 backdrop-blur-sm overflow-y-auto"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-apple-modal relative w-full sm:max-w-xl rounded-t-[28px] sm:rounded-[28px] bg-white p-5 sm:p-7 border border-black/[0.06] shadow-[0_24px_60px_rgba(0,0,0,0.14)] max-h-[92dvh] flex flex-col"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 pb-4 border-b border-black/[0.06] shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-[#F5F5F7] flex items-center justify-center text-xl sm:text-2xl shrink-0">
              {person.avatarEmoji || person.name.charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0">
              <h2 className="text-lg sm:text-xl font-semibold tracking-[-0.02em] text-[#1D1D1F] truncate">
                {person.name}
              </h2>
              <p className="text-xs text-[#86868B] mt-0.5">
                Thẻ cá nhân · {settings.ownerName}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-[#F5F5F7] text-[#86868B] hover:text-[#1D1D1F] flex items-center justify-center transition-colors cursor-pointer shrink-0"
            aria-label="Đóng"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Balance + Segmented Switch */}
        <div className="mt-4 space-y-3 shrink-0">
          <div className="p-4 sm:p-5 rounded-2xl bg-[#F5F5F7] flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs text-[#86868B] font-medium">
                Tổng đang nợ {settings.ownerName}
              </p>
              <p
                className={`text-2xl sm:text-3xl font-bold tracking-[-0.02em] tabular-nums mt-0.5 ${
                  totalRemaining === 0 && sortedDebts.length > 0
                    ? 'text-[#059669]'
                    : 'text-[#1D1D1F]'
                }`}
              >
                {formatCurrency(totalRemaining, settings.currency)}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {activeTab !== 'repay' && totalRemaining > 0 && (
                <button
                  type="button"
                  onClick={() => setActiveTab('repay')}
                  className="inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-2 rounded-full bg-[#0071E3] text-white text-xs font-semibold hover:opacity-90 active:scale-[0.97] transition-all cursor-pointer whitespace-nowrap"
                >
                  <QrCode className="w-3.5 h-3.5" />
                  <span>Trả nợ</span>
                </button>
              )}

              {isAdmin && totalRemaining > 0 && (
                <button
                  type="button"
                  disabled={settlingAll}
                  onClick={handleSettleAll}
                  className="inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-2 rounded-full bg-[#059669] text-white text-xs font-semibold hover:bg-[#047857] disabled:opacity-50 active:scale-[0.97] transition-all cursor-pointer whitespace-nowrap"
                >
                  <CheckCheck className="w-3.5 h-3.5" />
                  <span>{settlingAll ? 'Đang xử lý...' : 'Đã thanh toán hết'}</span>
                </button>
              )}

              {isAdmin && (
                <button
                  type="button"
                  onClick={() => onAddLoanForPerson(person.name)}
                  className="inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-2 rounded-full bg-[#1D1D1F] text-white text-xs font-semibold hover:bg-black active:scale-[0.97] transition-all cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Thêm khoản vay</span>
                </button>
              )}
            </div>
          </div>

          {/* Apple Segmented Control */}
          <div className="grid grid-cols-2 p-1 rounded-2xl bg-[#F5F5F7]">
            <button
              type="button"
              onClick={() => setActiveTab('history')}
              className={`py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                activeTab === 'history'
                  ? 'bg-white text-[#1D1D1F] shadow-2xs'
                  : 'text-[#86868B] hover:text-[#1D1D1F]'
              }`}
            >
              Lịch sử vay ({sortedDebts.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('repay')}
              className={`py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                activeTab === 'repay'
                  ? 'bg-white text-[#1D1D1F] shadow-2xs'
                  : 'text-[#86868B] hover:text-[#1D1D1F]'
              }`}
            >
              Trả nợ
            </button>
          </div>
        </div>

        {/* Scrollable Tab Content */}
        <div className="mt-4 overflow-y-auto pr-0.5 flex-1">
          {isAdmin && <CardAccess key={person.id} id={person.id} />}
          {activeTab === 'history' ? (
            <div className="space-y-3 pb-2">
              {sortedDebts.length === 0 ? (
                <div className="py-10 text-center rounded-2xl border border-dashed border-black/[0.08] text-xs text-[#86868B]">
                  Chưa có khoản vay nào được ghi nhận cho {person.name}.
                </div>
              ) : (
                sortedDebts.map((debt) => {
                  const isPaid = debt.paidAmount >= debt.amount;
                  const remaining = Math.max(0, debt.amount - debt.paidAmount);
                  const dueStatus = getDueStatus(debt.dueDate);
                  const dueLabel = getDueLabel(debt.dueDate, 'vi');

                  return (
                    <div
                      key={debt.id}
                      className="rounded-2xl border border-black/[0.06] bg-white p-4 space-y-3"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-[#1D1D1F]">
                            {debt.note || 'Khoản vay'}
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5 text-xs text-[#86868B] mt-1">
                            <span>{formatDate(debt.createdAt, 'vi')}</span>
                            {debt.category && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>{debt.category}</span>
                              </>
                            )}
                            {debt.dueDate && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span
                                  className={
                                    isPaid
                                      ? 'text-[#059669]'
                                      : dueStatus === 'OVERDUE'
                                      ? 'text-[#DC2626] font-medium'
                                      : dueStatus === 'DUE_SOON' || dueStatus === 'DUE_TODAY'
                                      ? 'text-[#D97706] font-medium'
                                      : ''
                                  }
                                >
                                  {isPaid ? 'Đã trả xong' : dueLabel}
                                </span>
                              </>
                            )}
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          <div
                            className={`text-base font-bold tabular-nums ${
                              isPaid ? 'text-[#059669]' : 'text-[#1D1D1F]'
                            }`}
                          >
                            {isPaid
                              ? formatCurrency(debt.amount, settings.currency)
                              : formatCurrency(remaining, settings.currency)}
                          </div>
                          <div className="text-[11px] text-[#86868B] tabular-nums">
                            {isPaid
                              ? 'Đã hoàn tất'
                              : debt.paidAmount > 0
                              ? `Gốc ${formatCurrency(debt.amount, settings.currency)}`
                              : 'Chưa trả'}
                          </div>
                        </div>
                      </div>

                      {debt.payments.length > 0 && (
                        <div className="pt-2.5 border-t border-black/[0.05] space-y-1.5">
                          {debt.payments.map((p) => (
                            <div
                              key={p.id}
                              className="flex items-center justify-between text-xs text-[#6E6E73]"
                            >
                              <span>
                                Trả ngày {formatDate(p.date, 'vi')}
                                {p.note ? ` · ${p.note}` : ''}
                              </span>
                              <span className="font-semibold text-[#059669] tabular-nums">
                                -{formatCurrency(p.amount, settings.currency)}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}

                      {isAdmin && (
                        <div className="pt-2.5 border-t border-black/[0.05] flex items-center justify-end gap-2">
                          {!isPaid && (
                            <button
                              type="button"
                              onClick={() => onRecordPayment(debt)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#1D1D1F] text-white text-xs font-medium hover:bg-black transition-colors cursor-pointer"
                            >
                              <CreditCard className="w-3 h-3" />
                              <span>Ghi trả</span>
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => onEditDebt(debt)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-[#F5F5F7] text-[#1D1D1F] text-xs font-medium hover:bg-gray-200/70 transition-colors cursor-pointer"
                          >
                            <Edit2 className="w-3 h-3" />
                            <span>Sửa</span>
                          </button>

                          {confirmDeleteDebtId === debt.id ? (
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={async () => {
                                  await onDeleteDebt(debt.id);
                                  setConfirmDeleteDebtId(null);
                                }}
                                className="px-2.5 py-1.5 rounded-full bg-[#DC2626] text-white text-xs font-semibold cursor-pointer"
                              >
                                Xóa
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteDebtId(null)}
                                className="px-2.5 py-1.5 rounded-full bg-[#F5F5F7] text-[#6E6E73] text-xs cursor-pointer"
                              >
                                Hủy
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteDebtId(debt.id)}
                              className="p-1.5 rounded-full text-[#86868B] hover:text-[#DC2626] hover:bg-rose-50 transition-colors cursor-pointer"
                              aria-label="Xóa khoản vay"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          ) : (
            /* TAB: TRẢ NỢ */
            <div className="space-y-4 pb-2">
              {!isEditingPayment ? (
                <>
                  {hasAnyPaymentInfo ? (
                    /* Unified Single Card: QR + Ngân hàng + Số tài khoản + Tên người nhận + Copy nhanh */
                    <div className="rounded-2xl bg-[#F5F5F7] border border-black/[0.06] overflow-hidden">
                      {/* Top: QR Code */}
                      {effectivePayment.qrImageUrl && (
                        <div className="flex flex-col items-center justify-center p-5 sm:p-6">
                          <div className="w-44 h-44 sm:w-52 sm:h-52 rounded-2xl bg-white p-2.5 border border-black/[0.06] shadow-2xs flex items-center justify-center overflow-hidden">
                            <PrivateQr
                              src={effectivePayment.qrImageUrl}
                              alt={`Mã QR thanh toán cho ${settings.ownerName}`}
                              className="w-full h-full object-contain rounded-xl"
                            />
                          </div>
                          <p className="text-[11px] text-[#86868B] mt-2.5 text-center">
                            Quét mã QR bằng ứng dụng ngân hàng để chuyển khoản
                          </p>
                        </div>
                      )}

                      {/* Bottom (joined inside same card): Bank + Account + Holder + Amount with quick copy */}
                      {(effectivePayment.bankName ||
                        effectivePayment.accountNumber ||
                        effectivePayment.accountHolder ||
                        totalRemaining > 0) && (
                        <div
                          className={`divide-y divide-black/[0.05] text-xs sm:text-sm ${
                            effectivePayment.qrImageUrl ? 'border-t border-black/[0.06]' : ''
                          }`}
                        >
                          {effectivePayment.bankName && (
                            <div className="px-4 py-3 flex items-center justify-between gap-3">
                              <span className="text-[#86868B] shrink-0">Ngân hàng</span>
                              <div className="flex items-center gap-2 min-w-0">
                                <span className="font-semibold text-[#1D1D1F] truncate text-right">
                                  {effectivePayment.bankName}
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleCopy(effectivePayment.bankName || '', 'bank')
                                  }
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white border border-black/[0.06] text-[11px] font-semibold text-[#0071E3] hover:bg-gray-50 cursor-pointer shrink-0"
                                >
                                  {copiedField === 'bank' ? (
                                    <>
                                      <Check className="w-3 h-3 text-[#059669]" />
                                      <span className="text-[#059669]">Đã chép</span>
                                    </>
                                  ) : (
                                    <>
                                      <Copy className="w-3 h-3" />
                                      <span>Chép</span>
                                    </>
                                  )}
                                </button>
                              </div>
                            </div>
                          )}

                          {effectivePayment.accountNumber && (
                            <div className="px-4 py-3 flex items-center justify-between gap-3">
                              <span className="text-[#86868B] shrink-0">Số tài khoản</span>
                              <div className="flex items-center gap-2 min-w-0">
                                <span className="font-mono font-semibold text-[#1D1D1F] tabular-nums truncate">
                                  {effectivePayment.accountNumber}
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleCopy(effectivePayment.accountNumber || '', 'account')
                                  }
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white border border-black/[0.06] text-[11px] font-semibold text-[#0071E3] hover:bg-gray-50 cursor-pointer shrink-0"
                                >
                                  {copiedField === 'account' ? (
                                    <>
                                      <Check className="w-3 h-3 text-[#059669]" />
                                      <span className="text-[#059669]">Đã chép</span>
                                    </>
                                  ) : (
                                    <>
                                      <Copy className="w-3 h-3" />
                                      <span>Chép</span>
                                    </>
                                  )}
                                </button>
                              </div>
                            </div>
                          )}

                          {effectivePayment.accountHolder && (
                            <div className="px-4 py-3 flex items-center justify-between gap-3">
                              <span className="text-[#86868B] shrink-0">Tên người nhận</span>
                              <div className="flex items-center gap-2 min-w-0">
                                <span className="font-semibold text-[#1D1D1F] uppercase truncate text-right">
                                  {effectivePayment.accountHolder}
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleCopy(effectivePayment.accountHolder || '', 'holder')
                                  }
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white border border-black/[0.06] text-[11px] font-semibold text-[#0071E3] hover:bg-gray-50 cursor-pointer shrink-0"
                                >
                                  {copiedField === 'holder' ? (
                                    <>
                                      <Check className="w-3 h-3 text-[#059669]" />
                                      <span className="text-[#059669]">Đã chép</span>
                                    </>
                                  ) : (
                                    <>
                                      <Copy className="w-3 h-3" />
                                      <span>Chép</span>
                                    </>
                                  )}
                                </button>
                              </div>
                            </div>
                          )}

                          {totalRemaining > 0 && (
                            <div className="px-4 py-3 flex items-center justify-between gap-3">
                              <span className="text-[#86868B] shrink-0">Số tiền cần trả</span>
                              <div className="flex items-center gap-2 min-w-0">
                                <span className="font-bold text-[#1D1D1F] tabular-nums truncate">
                                  {formatCurrency(totalRemaining, settings.currency)}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => handleCopy(String(totalRemaining), 'amount')}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white border border-black/[0.06] text-[11px] font-semibold text-[#0071E3] hover:bg-gray-50 cursor-pointer shrink-0"
                                >
                                  {copiedField === 'amount' ? (
                                    <>
                                      <Check className="w-3 h-3 text-[#059669]" />
                                      <span className="text-[#059669]">Đã chép</span>
                                    </>
                                  ) : (
                                    <>
                                      <Copy className="w-3 h-3" />
                                      <span>Chép</span>
                                    </>
                                  )}
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="py-10 px-4 text-center rounded-2xl border border-dashed border-black/[0.08] space-y-2">
                      <QrCode className="w-8 h-8 text-[#86868B] mx-auto" />
                      <p className="text-xs font-medium text-[#1D1D1F]">
                        Chưa có thông tin mã QR / tài khoản nhận tiền
                      </p>
                      <p className="text-xs text-[#86868B]">
                        {isAdmin
                          ? 'Bấm nút bên dưới để thêm mã QR và thông tin ngân hàng cho thẻ này (hoặc thiết lập mặc định trong Cài đặt).'
                          : `Vui lòng liên hệ ${settings.ownerName} để cập nhật thông tin chuyển khoản.`}
                      </p>
                    </div>
                  )}

                  {isAdmin && (
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <span className="text-[11px] text-[#86868B]">
                        {hasCustomOverride
                          ? 'Đang dùng thông tin riêng cho thẻ này'
                          : 'Đang dùng thông tin mặc định'}
                      </span>
                      <button
                        type="button"
                        onClick={() => setIsEditingPayment(true)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#F5F5F7] hover:bg-gray-200/70 text-xs font-semibold text-[#1D1D1F] transition-colors cursor-pointer"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                        <span>Tùy chỉnh QR & STK cho thẻ này</span>
                      </button>
                    </div>
                  )}
                </>
              ) : (
                /* Admin Edit Per-Card Payment Info */
                <form onSubmit={handleSaveCardPayment} className="space-y-4">
                  <div className="p-4 rounded-2xl bg-[#F5F5F7] space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-[#1D1D1F]">
                        Ảnh mã QR riêng cho {person.name}
                      </span>
                      {qrImageUrl && (
                        <button
                          type="button"
                          onClick={() => setQrImageUrl('')}
                          className="text-xs font-medium text-[#DC2626] hover:underline cursor-pointer"
                        >
                          Xóa ảnh
                        </button>
                      )}
                    </div>

                    <input
                      ref={qrFileRef}
                      type="file"
                      accept="image/*"
                      onChange={handleQrFileChange}
                      className="hidden"
                    />

                    <div className="flex items-center gap-3">
                      {qrImageUrl ? (
                        <PrivateQr
                          src={qrImageUrl}
                          alt="QR preview"
                          className="w-20 h-20 rounded-xl object-contain bg-white border border-black/[0.06] p-1 shrink-0"
                        />
                      ) : (
                        <div className="w-20 h-20 rounded-xl bg-white border border-dashed border-black/15 flex items-center justify-center text-[#86868B] shrink-0">
                          <QrCode className="w-6 h-6" />
                        </div>
                      )}

                      <button
                        type="button"
                        disabled={uploadingQr}
                        onClick={() => qrFileRef.current?.click()}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white border border-black/[0.08] text-xs font-semibold text-[#1D1D1F] hover:bg-gray-50 disabled:opacity-50 transition-colors cursor-pointer"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        <span>{uploadingQr ? 'Đang tải ảnh...' : 'Tải ảnh mã QR'}</span>
                      </button>
                    </div>
                  </div>

                  <div className="space-y-3">
                    <div className="space-y-1">
                      <label className="block text-xs font-medium text-[#1D1D1F]">Ngân hàng</label>
                      <input
                        type="text"
                        value={bankName}
                        onChange={(e) => setBankName(e.target.value)}
                        placeholder="Ví dụ: MB Bank, Vietcombank, Techcombank..."
                        className="w-full px-3.5 py-2.5 rounded-2xl bg-[#F5F5F7] text-sm text-[#1D1D1F] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#0071E3]"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="block text-xs font-medium text-[#1D1D1F]">
                        Số tài khoản
                      </label>
                      <input
                        type="text"
                        value={accountNumber}
                        onChange={(e) => setAccountNumber(e.target.value)}
                        placeholder="Ví dụ: 0901234567"
                        className="w-full px-3.5 py-2.5 rounded-2xl bg-[#F5F5F7] text-sm font-mono text-[#1D1D1F] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#0071E3]"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="block text-xs font-medium text-[#1D1D1F]">
                        Tên người nhận
                      </label>
                      <input
                        type="text"
                        value={accountHolder}
                        onChange={(e) => setAccountHolder(e.target.value)}
                        placeholder="Ví dụ: BUI QUANG LINH"
                        className="w-full px-3.5 py-2.5 rounded-2xl bg-[#F5F5F7] text-sm uppercase text-[#1D1D1F] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#0071E3]"
                      />
                    </div>
                  </div>

                  {paymentError && (
                    <p className="text-xs font-medium text-[#DC2626] bg-[#FEF2F2] px-3 py-2 rounded-xl">
                      {paymentError}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                    {hasCustomOverride ? (
                      <button
                        type="button"
                        onClick={handleResetCardPaymentToDefault}
                        className="text-xs font-medium text-[#86868B] hover:text-[#1D1D1F] underline cursor-pointer"
                      >
                        Dùng thông tin mặc định
                      </button>
                    ) : (
                      <span />
                    )}

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setIsEditingPayment(false)}
                        className="px-4 py-2 rounded-full text-xs font-medium text-[#86868B] hover:text-[#1D1D1F] cursor-pointer"
                      >
                        Hủy
                      </button>
                      <button
                        type="submit"
                        disabled={savingPayment || uploadingQr}
                        className="px-5 py-2 rounded-full bg-[#1D1D1F] text-white text-xs font-semibold hover:bg-black disabled:opacity-50 cursor-pointer"
                      >
                        {savingPayment ? 'Đang lưu...' : 'Lưu thông tin'}
                      </button>
                    </div>
                  </div>
                </form>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="mt-4 pt-3.5 border-t border-black/[0.06] flex items-center justify-between shrink-0 pb-[env(safe-area-inset-bottom)]">
          {isAdmin ? (
            !confirmDeletePerson ? (
              <button
                type="button"
                onClick={() => setConfirmDeletePerson(true)}
                className="text-xs font-medium text-[#DC2626] hover:underline cursor-pointer"
              >
                Xóa thẻ của {person.name}
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <span className="text-xs text-[#DC2626]">Xóa thẻ & lịch sử?</span>
                <button
                  type="button"
                  onClick={async () => {
                    await onDeletePerson(person.name);
                    setConfirmDeletePerson(false);
                    onClose();
                  }}
                  className="px-3 py-1 rounded-full bg-[#DC2626] text-white text-xs font-semibold cursor-pointer"
                >
                  Xóa
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDeletePerson(false)}
                  className="px-3 py-1 rounded-full bg-[#F5F5F7] text-[#6E6E73] text-xs cursor-pointer"
                >
                  Hủy
                </button>
              </div>
            )
          ) : (
            <span className="text-xs text-[#86868B]">Chế độ chỉ xem</span>
          )}

          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-full text-xs font-semibold text-white bg-[#1D1D1F] hover:bg-black transition-colors cursor-pointer"
          >
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
};
