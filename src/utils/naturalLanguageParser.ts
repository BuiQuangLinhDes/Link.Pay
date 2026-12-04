import { Currency, DebtType } from '../types';

export interface ParsedDebtResult {
  personName: string;
  amount: number;
  type: DebtType;
  dueDate?: string;
  note?: string;
  confidence: number;
}

export function parseNaturalLanguageDebt(
  text: string,
  defaultCurrency: Currency = 'VND'
): ParsedDebtResult | null {
  if (!text || text.trim().length === 0) return null;

  const cleanText = text.trim();
  let type: DebtType = 'THEY_OWE_ME';
  let personName = '';
  let amount = 0;
  let dueDate: string | undefined;
  let note = '';
  let confidence = 0.5;

  const lower = cleanText.toLowerCase();

  // 1. Detect Direction / Type
  // Phrases indicating THEY owe ME:
  // "minh nợ tôi", "nam nợ mình", "nga vay tôi", "cho tú vay", "cho tuấn mượn", "owes me", "borrowed from me"
  const theyOweMePatterns = [
    /([a-zà-ỹA-ZÀ-Ỹ0-9\s]+?)\s+(?:nợ\s+(?:tôi|mình|em|anh|chị|tao)|vay\s+(?:tôi|mình)|mượn\s+(?:tôi|mình))/i,
    /cho\s+([a-zà-ỹA-ZÀ-Ỹ0-9\s]+?)\s+(?:vay|mượn)/i,
    /([a-zà-ỹA-ZÀ-Ỹ0-9\s]+?)\s+owes\s+me/i,
    /([a-zà-ỹA-ZÀ-Ỹ0-9\s]+?)\s+borrowed\s+from\s+me/i,
  ];

  // Phrases indicating I owe THEM:
  // "tôi nợ lan", "mình nợ hoàng", "nợ hùng", "mượn quang", "i owe john", "borrowed from"
  const iOweThemPatterns = [
    /(?:tôi|mình|em|anh|tao)\s+nợ\s+([a-zà-ỹA-ZÀ-Ỹ0-9\s]+)/i,
    /(?:tôi|mình|em|anh|tao)\s+(?:mượn|vay)\s+của\s+([a-zà-ỹA-ZÀ-Ỹ0-9\s]+)/i,
    /^(?:nợ|mượn|vay)\s+([a-zà-ỹA-ZÀ-Ỹ0-9\s]+)/i,
    /i\s+owe\s+([a-zà-ỹA-ZÀ-Ỹ0-9\s]+)/i,
  ];

  let matchedType = false;

  for (const pattern of theyOweMePatterns) {
    const match = cleanText.match(pattern);
    if (match && match[1]) {
      type = 'THEY_OWE_ME';
      personName = match[1].trim();
      matchedType = true;
      confidence += 0.2;
      break;
    }
  }

  if (!matchedType) {
    for (const pattern of iOweThemPatterns) {
      const match = cleanText.match(pattern);
      if (match && match[1]) {
        type = 'I_OWE_THEM';
        // Extract person name up to next number or keyword
        const rawName = match[1].trim();
        const words = rawName.split(/\s+/);
        // Usually person name is first 1-3 words
        personName = words.slice(0, 3).join(' ');
        matchedType = true;
        confidence += 0.2;
        break;
      }
    }
  }

  // 2. Extract Amount
  // Examples: 500k, 500.000, 500000, 1.5tr, 2 triệu, 3 củ, 50$, $50, 100 usd, 200 nghìn, 500 ngàn
  const amountPatterns = [
    /(\d+(?:[.,]\d+)?)\s*(?:tr|triệu|trieu|củ|m)\b/i, // Millions
    /(\d+(?:[.,]\d+)?)\s*(?:k|nghìn|ngan|ngàn)\b/i,    // Thousands
    /(\$|€|£|¥)\s*(\d+(?:[.,]\d+)?)/i,                // $50
    /(\d+(?:[.,]\d+)?)\s*(\$|€|£|¥|usd|eur|vnd|đ)/i,   // 50$
    /(\d{1,3}(?:[.,]\d{3})+)\b/,                       // 500.000 or 500,000
    /\b(\d+)\b/,                                       // Plain number
  ];

  let rawAmountMatch: RegExpMatchArray | null = null;
  let amountMultiplier = 1;

  if ((rawAmountMatch = cleanText.match(amountPatterns[0]))) {
    const num = parseFloat(rawAmountMatch[1].replace(',', '.'));
    amount = num * 1_000_000;
  } else if ((rawAmountMatch = cleanText.match(amountPatterns[1]))) {
    const num = parseFloat(rawAmountMatch[1].replace(',', '.'));
    amount = num * 1_000;
  } else if ((rawAmountMatch = cleanText.match(amountPatterns[2]))) {
    amount = parseFloat(rawAmountMatch[2].replace(',', '.'));
  } else if ((rawAmountMatch = cleanText.match(amountPatterns[3]))) {
    amount = parseFloat(rawAmountMatch[1].replace(',', '.'));
  } else if ((rawAmountMatch = cleanText.match(amountPatterns[4]))) {
    // 500.000 -> 500000
    const normalized = rawAmountMatch[1].replace(/[.,]/g, '');
    amount = parseFloat(normalized);
  } else if ((rawAmountMatch = cleanText.match(amountPatterns[5]))) {
    const plainNum = parseFloat(rawAmountMatch[1]);
    // If currency is VND and number is small (e.g. 200, 500), users often mean 200k or 500k
    if (defaultCurrency === 'VND' && plainNum > 0 && plainNum < 1000) {
      amount = plainNum * 1000;
    } else {
      amount = plainNum;
    }
  }

  if (amount > 0) {
    confidence += 0.3;
  }

  // 3. Extract Due Date
  // Examples: "trả ngày 25/8", "hạn 25/08", "hạn mai", "ngày mai", "tomorrow", "due 2026-09-01", "25/8"
  const now = new Date();
  const currentYear = now.getFullYear();

  if (lower.includes('ngày mai') || lower.includes('hạn mai') || lower.includes('tomorrow')) {
    const tmr = new Date();
    tmr.setDate(tmr.getDate() + 1);
    dueDate = tmr.toISOString().split('T')[0];
  } else if (lower.includes('hôm nay') || lower.includes('today')) {
    dueDate = now.toISOString().split('T')[0];
  } else if (lower.includes('tuần sau') || lower.includes('next week')) {
    const nw = new Date();
    nw.setDate(nw.getDate() + 7);
    dueDate = nw.toISOString().split('T')[0];
  } else {
    // Match date patterns like 25/8, 25/08, 25/08/2026, 2026-08-25
    const dateMatch = cleanText.match(/(?:ngày|hạn|due|trả ngày|trước ngày)?\s*(\d{1,2})[\/\-](\d{1,2})(?:[\/\-](\d{2,4}))?/i);
    if (dateMatch) {
      const day = parseInt(dateMatch[1], 10);
      const month = parseInt(dateMatch[2], 10);
      let year = dateMatch[3] ? parseInt(dateMatch[3], 10) : currentYear;
      if (year < 100) year += 2000;

      if (day >= 1 && day <= 31 && month >= 1 && month <= 12) {
        const dStr = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
        dueDate = dStr;
      }
    }
  }

  // 4. Extract Person Name fallback if not found by strict pattern
  if (!personName) {
    // Look at first word(s) before "nợ" or number
    const firstPart = cleanText.split(/[\d,.]|nợ|vay|mượn|owe/i)[0]?.trim();
    if (firstPart && firstPart.length >= 2 && firstPart.length <= 25) {
      // Filter out words like "cho", "mình", "tôi"
      const cleaned = firstPart.replace(/^(cho|tôi|mình|em|anh|bạn)\s+/i, '').trim();
      if (cleaned.length >= 2) {
        personName = cleaned;
      }
    }
  }

  // Capitalize person name nicely
  if (personName) {
    personName = personName
      .replace(/[^\p{L}\s]/gu, '') // Keep only letters and spaces
      .trim()
      .split(/\s+/)
      .map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
      .join(' ');
  } else {
    personName = 'Bạn bè';
  }

  // 5. Extract Note / Reason
  // Look for note phrases like "tiền ăn bbq", "mua vé concert", "mua giày", "ăn trưa", "for pizza", "tiền cf"
  const noteTriggers = [
    /(?:tiền|mua|ăn|uống|vé|đi|cho|for|tiền phòng|bao|trả hộ|mua hộ)\s+(.+?)(?:hạn|ngày|trả|$)/i,
    /(?:lý do|ghi chú|note|vì|reason):\s*(.+)/i,
  ];

  for (const trigger of noteTriggers) {
    const match = cleanText.match(trigger);
    if (match && match[1]) {
      const found = match[1].replace(/(?:hạn|ngày mai|ngày\s+\d+).*$/i, '').trim();
      if (found.length > 2) {
        note = found;
        break;
      }
    }
  }

  // If no specific note trigger, check if text has residual words after removing name and amount
  if (!note) {
    const sampleWords = ['ăn uống', 'bbq', 'cafe', 'cà phê', 'vé xem phim', 'xăng xe', 'shopping', 'mua đồ', 'lunch', 'dinner', 'pizza', 'travel'];
    for (const w of sampleWords) {
      if (lower.includes(w)) {
        note = w.charAt(0).toUpperCase() + w.slice(1);
        break;
      }
    }
  }

  return {
    personName: personName || 'Người quen',
    amount: amount || 100000,
    type,
    dueDate,
    note: note || undefined,
    confidence: Math.min(confidence, 1.0),
  };
}
