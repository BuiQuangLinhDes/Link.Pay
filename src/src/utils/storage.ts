import { Debt } from '../types';

export function exportDebtsToJSON(debts: Debt[]): void {
  const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(debts, null, 2));
  const downloadAnchor = document.createElement('a');
  downloadAnchor.setAttribute('href', dataStr);
  downloadAnchor.setAttribute('download', `linkpay_backup_${new Date().toISOString().split('T')[0]}.json`);
  document.body.appendChild(downloadAnchor);
  downloadAnchor.click();
  downloadAnchor.remove();
}

export function exportDebtsToCSV(debts: Debt[]): void {
  const headers = ['Người vay', 'Tổng tiền', 'Đã trả', 'Còn lại', 'Ngày vay', 'Hạn trả', 'Trạng thái', 'Ghi chú'];

  const rows = debts.map((d) => {
    const remaining = Math.max(0, d.amount - d.paidAmount);
    const status = d.paidAmount >= d.amount ? 'Đã trả' : d.paidAmount > 0 ? 'Trả một phần' : 'Chưa trả';
    return [
      `"${d.personName.replace(/"/g, '""')}"`,
      d.amount,
      d.paidAmount,
      remaining,
      d.createdAt,
      d.dueDate || '',
      `"${status}"`,
      `"${(d.note || '').replace(/"/g, '""')}"`,
    ].join(',');
  });

  const csvContent = 'data:text/csv;charset=utf-8,\uFEFF' + [headers.join(','), ...rows].join('\n');
  const downloadAnchor = document.createElement('a');
  downloadAnchor.setAttribute('href', encodeURI(csvContent));
  downloadAnchor.setAttribute('download', `linkpay_export_${new Date().toISOString().split('T')[0]}.csv`);
  document.body.appendChild(downloadAnchor);
  downloadAnchor.click();
  downloadAnchor.remove();
}
