import {LockedCards} from './components/LockedCards';
import React, { useEffect, useMemo, useState } from 'react';
import { Debt, LedgerSettings, PaymentProfile, PersonProfile } from './types';
import {
  clearAllDebtsApi,
  createDebtApi,
  createPersonApi,
  deleteDebtApi,
  deletePersonApi,
  fetchLedger,
  importDebtsApi,
  recordPaymentApi,
  resetDemoDebtsApi,
  setStoredAdminToken,
  settleAllDebtsApi,
  settlePersonDebtsApi,
  updateDebtApi,
  updatePersonPaymentApi,
  updateSettingsApi,
} from './utils/api';
import { PersonCard } from './components/PersonCard';
import { PersonDetailModal } from './components/PersonDetailModal';
import { AddPersonModal } from './components/AddPersonModal';
import { AddDebtModal } from './components/AddDebtModal';
import { RecordPaymentModal } from './components/RecordPaymentModal';
import { EmptyState } from './components/EmptyState';
import { AdminAuthModal } from './components/AdminAuthModal';
import { AdminSettingsModal } from './components/AdminSettingsModal';
import { Lock, LockOpen, Plus, Search, Settings } from 'lucide-react';

const APP_LOGO_SRC = '/link-pay.webp';

export default function App() {
  const [cardLabels, setCardLabels] = useState<Record<string,string>>({});
  const [lockedCards, setLockedCards] = useState<string[]>([]);
  const [people, setPeople] = useState<PersonProfile[]>([]);
  const [debts, setDebts] = useState<Debt[]>([]);
  const [settings, setSettings] = useState<LedgerSettings>({
    currency: 'VND',
    ownerName: 'Linh',
    paymentInfo: '',
  });
  const [isAdmin, setIsAdmin] = useState(false);
  const [isPinConfigured, setIsPinConfigured] = useState(true);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [logoError, setLogoError] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedPersonName, setSelectedPersonName] = useState<string | null>(null);

  // Modals
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isAddPersonOpen, setIsAddPersonOpen] = useState(false);
  const [isAddDebtOpen, setIsAddDebtOpen] = useState(false);
  const [presetPersonName, setPresetPersonName] = useState<string | undefined>(undefined);
  const [editingDebt, setEditingDebt] = useState<Debt | null>(null);
  const [paymentDebt, setPaymentDebt] = useState<Debt | null>(null);

  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 2800);
  };

  const loadData = async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const data = await fetchLedger();
      setCardLabels(data.cardLabels || {});
      setLockedCards(data.lockedCards || []);
      setPeople(data.people || []);
      setDebts(data.debts || []);
      setSettings(data.settings);
      setIsAdmin(data.isAdmin);
      setIsPinConfigured(data.isPinConfigured);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Không thể tải dữ liệu.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleLockAdmin = () => {
    setStoredAdminToken(null);
    setPeople([]); setDebts([]); setSelectedPersonName(null);
    setSettings({ownerName: settings.ownerName, currency: settings.currency, paymentInfo: ''});
    setIsAdmin(false);
    setIsSettingsOpen(false);
    setIsAddPersonOpen(false);
    setIsAddDebtOpen(false);
    setEditingDebt(null);
    setPaymentDebt(null);
    void loadData();
    showToast('Đã chuyển về chế độ chỉ xem.');
  };

  const handleCreatePerson = async (payload: {
    name: string;
    avatarEmoji: string;
    initialAmount?: number;
    note?: string;
    dueDate?: string;
  }) => {
    const res = await createPersonApi(payload);
    setPeople(res.people);
    setDebts(res.debts);
    showToast(`Đã tạo thẻ cho ${payload.name}.`);
  };

  const handleDeletePerson = async (name: string) => {
    const res = await deletePersonApi(name);
    setPeople(res.people);
    setDebts(res.debts);
    setSelectedPersonName(null);
    showToast(`Đã xóa thẻ của ${name}.`);
  };

  const handleSavePersonPayment = async (personName: string, payment: PaymentProfile) => {
    const res = await updatePersonPaymentApi(personName, payment);
    setPeople(res.people);
    showToast(`Đã cập nhật thông tin trả nợ cho ${personName}.`);
  };

  const handleSaveDebt = async (
    debtData: Omit<Debt, 'id' | 'payments' | 'paidAmount' | 'updatedAt'>,
    editingId?: string
  ) => {
    if (editingId) {
      const res = await updateDebtApi(editingId, debtData);
      setDebts(res.debts);
      setPeople(res.people);
      showToast('Đã cập nhật khoản vay.');
    } else {
      const res = await createDebtApi(debtData);
      setDebts(res.debts);
      setPeople(res.people);
      showToast(`Đã thêm khoản vay cho ${debtData.personName}.`);
    }
    setEditingDebt(null);
    setPresetPersonName(undefined);
  };

  const handleDeleteDebt = async (debtId: string) => {
    const res = await deleteDebtApi(debtId);
    setDebts(res.debts);
    setPeople(res.people);
    showToast('Đã xóa khoản vay.');
  };

  const handlePaymentRecorded = async (
    debtId: string,
    payload: { amount: number; date: string; note?: string },
    isFullClear: boolean
  ) => {
    const res = await recordPaymentApi(debtId, payload);
    setDebts(res.debts);
    setPeople(res.people);
    showToast(isFullClear ? 'Đã thanh toán đủ.' : 'Đã ghi nhận thanh toán.');
  };

  const handleSettleAllForPerson = async (personName: string) => {
    const res = await settlePersonDebtsApi(personName);
    setDebts(res.debts);
    setPeople(res.people);
    showToast(`Đã thanh toán hết toàn bộ khoản vay của ${personName}.`);
  };

  const handleSaveSettings = async (next: Partial<LedgerSettings>) => {
    const res = await updateSettingsApi(next);
    setSettings(res.settings);
    showToast('Đã lưu cài đặt.');
  };

  const debtsByPerson = useMemo(() => {
    const map = new Map<string, Debt[]>();
    debts.forEach((d) => {
      const key = d.personName.trim().toLowerCase();
      const arr = map.get(key) || [];
      arr.push(d);
      map.set(key, arr);
    });
    return map;
  }, [debts]);

  const visiblePeople = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = people.filter((p) => {
      if (!q) return true;
      if (p.name.toLowerCase().includes(q)) return true;
      const pDebts = debtsByPerson.get(p.name.trim().toLowerCase()) || [];
      return pDebts.some((d) => (d.note || '').toLowerCase().includes(q));
    });

    return [...filtered].sort((a, b) => {
      const aDebts = debtsByPerson.get(a.name.trim().toLowerCase()) || [];
      const bDebts = debtsByPerson.get(b.name.trim().toLowerCase()) || [];
      const aRem = aDebts.reduce((s, d) => s + Math.max(0, d.amount - d.paidAmount), 0);
      const bRem = bDebts.reduce((s, d) => s + Math.max(0, d.amount - d.paidAmount), 0);
      if (bRem !== aRem) return bRem - aRem;
      return a.name.localeCompare(b.name);
    });
  }, [people, debtsByPerson, searchQuery]);

  const selectedPerson = useMemo(() => {
    if (!selectedPersonName) return null;
    return (
      people.find(
        (p) => p.name.trim().toLowerCase() === selectedPersonName.trim().toLowerCase()
      ) || null
    );
  }, [people, selectedPersonName]);

  const selectedPersonDebts = useMemo(() => {
    if (!selectedPerson) return [];
    return debtsByPerson.get(selectedPerson.name.trim().toLowerCase()) || [];
  }, [selectedPerson, debtsByPerson]);

  return (
    <div className="ledger-page min-h-[100dvh] text-[#1D1D1F] flex flex-col antialiased selection:bg-[#0071E3] selection:text-white overflow-x-hidden">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-5 right-4 sm:right-6 z-[70] px-4 py-2.5 rounded-full bg-[#1D1D1F]/90 backdrop-blur-md text-white text-xs font-medium shadow-lg animate-fade-in">
          {toastMessage}
        </div>
      )}

      {/* Apple Frosted Glass Top Bar - Responsive across all devices */}
      <header className="sticky top-0 z-30 bg-[#F5F5F7]/85 backdrop-blur-xl border-b border-black/[0.06]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-3 flex flex-wrap items-center justify-between gap-3">
          {/* Brand with uploaded logo */}
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              setSearchQuery('');
              setSelectedPersonName(null);
            }}
            className="flex items-center gap-2.5 shrink-0"
          >
            {!logoError && (
              <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-black border border-black/[0.06] flex items-center justify-center shadow-2xs shrink-0 overflow-hidden">
                <img
                  src={APP_LOGO_SRC}
                  alt="Link.Pay logo"
                  className="w-full h-full object-contain"
                  onError={() => setLogoError(true)}
                />
              </div>
            )}
            <span className="text-lg sm:text-xl font-semibold tracking-[-0.025em] text-[#1D1D1F] whitespace-nowrap">
              Link.Pay
            </span>
          </a>

          {/* Controls: adaptive width on mobile/tablet/desktop */}
          <div className="flex items-center gap-2 flex-1 justify-end min-w-[160px]">
            {isAdmin && <div className="relative flex-1 sm:flex-initial sm:w-56 md:w-64 max-w-[220px] sm:max-w-none">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tìm tên..."
                className="w-full pl-9 pr-3.5 py-2 rounded-full bg-black/[0.05] text-xs sm:text-sm text-[#1D1D1F] placeholder-[#86868B] focus:bg-white focus:outline-none focus:ring-1 focus:ring-black/15 transition-all"
              />
              <Search className="w-4 h-4 text-[#86868B] absolute left-3 top-2.5" />
            </div>}

            {isAdmin && (
              <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setIsAddPersonOpen(true)}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 sm:px-4 py-2 rounded-full bg-[#1D1D1F] text-white text-xs font-semibold hover:bg-black active:scale-[0.97] transition-all cursor-pointer shrink-0 whitespace-nowrap min-h-[36px] sm:min-h-[38px]"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span className="hidden xs:inline sm:inline">Thêm con nợ</span>
                </button>

                <button
                  type="button"
                  onClick={() => setIsSettingsOpen(true)}
                  className="w-9 h-9 rounded-full bg-white border border-black/[0.06] text-[#6E6E73] hover:text-[#1D1D1F] flex items-center justify-center transition-colors cursor-pointer shrink-0"
                  title="Cài đặt quản trị"
                  aria-label="Cài đặt quản trị"
                >
                  <Settings className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={handleLockAdmin}
                  className="w-9 h-9 rounded-full bg-white border border-black/[0.06] text-[#059669] hover:bg-gray-50 flex items-center justify-center transition-colors cursor-pointer shrink-0"
                  title="Khóa quyền quản trị"
                  aria-label="Khóa quyền quản trị"
                >
                  <LockOpen className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 space-y-6 sm:space-y-8">
        <div>
          <h1 className="text-[clamp(1.5rem,3.2vw,2.25rem)] font-bold tracking-[-0.03em] text-[#1D1D1F] leading-tight">
            Sổ nợ của {settings.ownerName}
          </h1>
          <p className="text-xs sm:text-sm text-[#86868B] mt-1">
            {isAdmin ? 'Chọn thẻ để quản lý khoản nợ hoặc đặt PIN.' : 'Chọn mã thẻ của bạn rồi nhập PIN để xem.'}
          </p>
        </div>

        {/* Responsive Person Cards Grid */}
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5 sm:gap-5">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="bg-white rounded-[24px] p-6 border border-black/[0.06] h-44 animate-pulse"
              />
            ))}
          </div>
        ) : loadError ? (
          <div className="bg-white p-8 sm:p-10 rounded-[24px] border border-black/[0.06] text-center space-y-3">
            <p className="text-sm font-medium text-[#DC2626]">{loadError}</p>
            <button
              type="button"
              onClick={loadData}
              className="px-5 py-2 rounded-full bg-[#1D1D1F] text-white text-xs font-semibold cursor-pointer"
            >
              Thử lại
            </button>
          </div>
        ) : !isAdmin ? (
          <LockedCards ids={lockedCards} labels={cardLabels} />
        ) : visiblePeople.length === 0 ? (
          <EmptyState
            isAdmin={isAdmin}
            isFiltered={people.length > 0}
            onAddPerson={() => setIsAddPersonOpen(true)}
            onResetSearch={() => setSearchQuery('')}
          />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5 sm:gap-5">
            {visiblePeople.map((person) => (
              <PersonCard
                key={person.id}
                person={person}
                debts={debtsByPerson.get(person.name.trim().toLowerCase()) || []}
                currency={settings.currency}
                onSelect={() => setSelectedPersonName(person.name)}
              />
            ))}

            {isAdmin && (
              <button
                type="button"
                onClick={() => setIsAddPersonOpen(true)}
                className="w-full min-h-[156px] sm:min-h-[176px] rounded-[22px] sm:rounded-[24px] border border-dashed border-black/15 hover:border-black/30 bg-white/50 hover:bg-white transition-all flex flex-col items-center justify-center gap-2 text-[#86868B] hover:text-[#1D1D1F] cursor-pointer active:scale-[0.985]"
              >
                <div className="w-10 h-10 rounded-full bg-white border border-black/[0.06] flex items-center justify-center shadow-2xs">
                  <Plus className="w-5 h-5" />
                </div>
                <span className="text-xs font-semibold">Thêm con nợ</span>
              </button>
            )}
          </div>
        )}
      </main>

      {/* Quiet Footer */}
      <footer className="max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-6 border-t border-black/[0.06] flex items-center justify-between gap-4 text-xs text-[#86868B] pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
        <span>Link.Pay · {isAdmin ? 'Chế độ Quản trị' : 'Chế độ chỉ xem'}</span>

        {isAdmin ? (
          <button
            type="button"
            onClick={handleLockAdmin}
            className="inline-flex items-center gap-1.5 font-medium text-[#6E6E73] hover:text-[#1D1D1F] transition-colors cursor-pointer py-1"
          >
            <Lock className="w-3.5 h-3.5" />
            <span>Khóa quản trị</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setIsAuthModalOpen(true)}
            className="inline-flex items-center gap-1.5 font-medium text-[#86868B] hover:text-[#1D1D1F] transition-colors cursor-pointer py-1"
          >
            <Lock className="w-3.5 h-3.5" />
            <span>Quản trị</span>
          </button>
        )}
      </footer>

      {/* Modals */}
      <AdminAuthModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
        isPinConfigured={isPinConfigured}
        onSuccess={() => {
          void loadData();
          setIsPinConfigured(true);
          showToast('Đã mở khóa quyền quản trị.');
        }}
      />

      <PersonDetailModal
        isOpen={selectedPerson !== null}
        onClose={() => setSelectedPersonName(null)}
        person={selectedPerson}
        debts={selectedPersonDebts}
        settings={settings}
        isAdmin={isAdmin}
        onAddLoanForPerson={(personName) => {
          setEditingDebt(null);
          setPresetPersonName(personName);
          setIsAddDebtOpen(true);
        }}
        onRecordPayment={(debt) => setPaymentDebt(debt)}
        onEditDebt={(debt) => {
          setPresetPersonName(undefined);
          setEditingDebt(debt);
          setIsAddDebtOpen(true);
        }}
        onDeleteDebt={handleDeleteDebt}
        onDeletePerson={handleDeletePerson}
        onSavePersonPayment={handleSavePersonPayment}
        onSettleAllForPerson={handleSettleAllForPerson}
      />

      {isAdmin && (
        <>
          <AddPersonModal
            isOpen={isAddPersonOpen}
            onClose={() => setIsAddPersonOpen(false)}
            onCreatePerson={handleCreatePerson}
            currency={settings.currency}
          />

          <AddDebtModal
            isOpen={isAddDebtOpen}
            onClose={() => {
              setIsAddDebtOpen(false);
              setEditingDebt(null);
              setPresetPersonName(undefined);
            }}
            onSave={handleSaveDebt}
            editingDebt={editingDebt}
            presetPersonName={presetPersonName}
            currency={settings.currency}
          />

          <RecordPaymentModal
            isOpen={paymentDebt !== null}
            onClose={() => setPaymentDebt(null)}
            debt={paymentDebt}
            currency={settings.currency}
            onPaymentRecorded={handlePaymentRecorded}
          />

          <AdminSettingsModal
            isOpen={isSettingsOpen}
            onClose={() => setIsSettingsOpen(false)}
            settings={settings}
            debts={debts}
            onSaveSettings={handleSaveSettings}
            onImportDebts={async (imported) => {
              const res = await importDebtsApi(imported);
              setDebts(res.debts);
              setPeople(res.people);
              showToast('Đã nhập dữ liệu thành công.');
            }}
            onClearAll={async () => {
              const res = await clearAllDebtsApi();
              setDebts(res.debts);
              setPeople(res.people);
              setSelectedPersonName(null);
              showToast('Đã xóa toàn bộ dữ liệu.');
            }}
            onResetDemo={async () => {
              const res = await resetDemoDebtsApi();
              setDebts(res.debts);
              setPeople(res.people);
              showToast('Đã nạp lại dữ liệu mẫu.');
            }}
            onSettleAllDebts={async () => {
              const res = await settleAllDebtsApi();
              setDebts(res.debts);
              setPeople(res.people);
              showToast('Đã đánh dấu toàn bộ khoản vay là đã thanh toán hết.');
            }}
          />
        </>
      )}
    </div>
  );
}
