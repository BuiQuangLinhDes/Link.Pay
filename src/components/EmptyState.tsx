import React from 'react';

interface EmptyStateProps {
  isAdmin: boolean;
  isFiltered: boolean;
  onAddPerson: () => void;
  onResetSearch: () => void;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  isAdmin,
  isFiltered,
  onAddPerson,
  onResetSearch,
}) => {
  return (
    <div className="bg-white p-12 rounded-[24px] border border-black/[0.06] text-center space-y-3 shadow-[0_2px_12px_rgba(0,0,0,0.03)]">
      <h3 className="text-base font-semibold text-[#1D1D1F]">
        {isFiltered ? 'Không tìm thấy kết quả phù hợp' : 'Chưa có ai trong danh sách'}
      </h3>
      <p className="text-xs text-[#86868B] max-w-sm mx-auto">
        {isFiltered
          ? 'Thử xóa từ khóa tìm kiếm để xem tất cả mọi người.'
          : isAdmin
          ? 'Bấm "Thêm con nợ" để tạo thẻ theo dõi cho người đầu tiên.'
          : 'Hiện chưa có dữ liệu nào được ghi nhận.'}
      </p>

      <div className="pt-2">
        {isFiltered ? (
          <button
            type="button"
            onClick={onResetSearch}
            className="px-4 py-2 rounded-full bg-[#F5F5F7] hover:bg-gray-200/70 text-xs font-semibold text-[#1D1D1F] transition-colors cursor-pointer"
          >
            Xem tất cả
          </button>
        ) : isAdmin ? (
          <button
            type="button"
            onClick={onAddPerson}
            className="px-5 py-2.5 rounded-full bg-[#1D1D1F] text-white text-xs font-semibold hover:bg-black transition-colors cursor-pointer"
          >
            + Thêm con nợ
          </button>
        ) : null}
      </div>
    </div>
  );
};
