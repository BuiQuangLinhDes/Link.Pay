import React from 'react';
import { Currency, Debt, PersonProfile } from '../types';
import { formatCurrency, getDueStatus } from '../utils/formatters';
import { ChevronRight } from 'lucide-react';

interface PersonCardProps {
  person: PersonProfile;
  debts: Debt[];
  currency: Currency;
  onSelect: () => void;
}

export const PersonCard: React.FC<PersonCardProps> = ({
  person,
  debts,
  currency,
  onSelect,
}) => {
  let totalRemaining = 0;
  let unpaidCount = 0;
  let hasOverdue = false;

  debts.forEach((d) => {
    const rem = Math.max(0, d.amount - d.paidAmount);
    totalRemaining += rem;
    if (rem > 0) {
      unpaidCount += 1;
      if (getDueStatus(d.dueDate) === 'OVERDUE') {
        hasOverdue = true;
      }
    }
  });

  const hasDebts = debts.length > 0;
  const allPaid = hasDebts && totalRemaining === 0;

  let statusLine = 'Chưa có khoản vay';
  let statusColor = 'text-[#86868B]';

  if (unpaidCount > 0) {
    statusLine = hasOverdue
      ? `${unpaidCount} khoản chưa trả · Có khoản quá hạn`
      : `${unpaidCount} khoản đang vay`;
    statusColor = hasOverdue ? 'text-[#DC2626]' : 'text-[#86868B]';
  } else if (allPaid) {
    statusLine = `${debts.length} khoản · Đã trả hết`;
    statusColor = 'text-[#059669]';
  }

  return (
    <button
      type="button"
      onClick={onSelect}
      className="ledger-card group w-full text-left bg-white rounded-[22px] sm:rounded-[24px] p-5 sm:p-6 border border-black/[0.06] shadow-[0_2px_12px_rgba(0,0,0,0.03)] hover:shadow-[0_10px_28px_rgba(0,0,0,0.06)] cursor-pointer flex flex-col justify-between gap-5 sm:gap-6 min-h-[156px] sm:min-h-[176px]"
    >
      <div className="flex items-center justify-between w-full">
        <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-[#F5F5F7] flex items-center justify-center text-lg sm:text-xl select-none">
          {person.avatarEmoji || person.name.charAt(0).toUpperCase()}
        </div>

        <ChevronRight className="w-4 h-4 text-gray-300 group-hover:text-[#1D1D1F] group-hover:translate-x-0.5 transition-all" />
      </div>

      <div className="min-w-0">
        <h3 className="text-base sm:text-lg font-semibold tracking-[-0.015em] text-[#1D1D1F] truncate">
          {person.name}
        </h3>
        <div
          className={`text-xl sm:text-2xl font-bold tracking-[-0.02em] tabular-nums mt-1 truncate ${
            allPaid
              ? 'text-[#059669]'
              : totalRemaining > 0
              ? 'text-[#1D1D1F]'
              : 'text-[#86868B]'
          }`}
        >
          {formatCurrency(totalRemaining, currency)}
        </div>
      </div>

      <div className="pt-3 border-t border-black/[0.05] w-full">
        <p className={`text-xs font-medium truncate ${statusColor}`}>{statusLine}</p>
      </div>
    </button>
  );
};
