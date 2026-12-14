import {
  bangkokDateTimeToUtc,
  convertBuddhistYearToCE,
  getBangkokParts,
} from '../../common/utils/datetime.util';

/**
 * ผลลัพธ์จากการแกะข้อความแจ้งเตือนของ CLICX
 * (โครงสร้างเดียวกับ `ParsedKBankMessage` เพื่อให้ registry ของ webhook ใช้ร่วมกันได้)
 */
export interface ParsedClicxMessage {
  /** ยอดเงินทศนิยม 2 ตำแหน่ง เช่น "1.00" */
  amount: string;
  /** วันที่ในรูปแบบ YYYYMMDD ตามเวลาไทย เช่น "20261214" */
  dateStr: string;
  /** เวลาที่โอน (Date) ใช้สำหรับตรวจสอบว่าอยู่ในช่วงอายุของ Order */
  transferTime: Date;
  /** ข้อความวันเวลาแบบอ่านง่าย เช่น "20261214 23:12" */
  datetimeStr: string;
}

/**
 * คำที่นำหน้าหรืออยู่ติดกับยอดเงินในข้อความแจ้งเตือน CLICX
 * เช่น "จำนวนเงิน 1.00 บาท" หรือ "เงินเข้า 1.00 บาท"
 */
const AMOUNT_KEYWORD_REGEX =
  /(?:จำนวนเงิน|จำนวน|ยอดเงิน|เงินเข้า|รับโอนเงิน|รับโอน|รับเงิน|โอนเข้า)\s*([0-9][0-9,]*\.\d{2})\s*(?:บาท|THB)?/i;

/** ใช้เมื่อไม่มีคำนำหน้ายอดเงิน แต่ข้อความบอกบริบทว่าเป็นเงินเข้า */
const AMOUNT_CONTEXT_KEYWORDS = [
  'จำนวนเงิน',
  'เงินเข้า',
  'รับโอน',
  'รับเงิน',
  'โอนเข้า',
];

const AMOUNT_FALLBACK_REGEX = /([0-9][0-9,]*\.\d{2})/;

/** วันที่แบบตัวเลข DD/MM/YY(YY) */
const NUMERIC_DATE_REGEX = /(\d{1,2})\s*\/\s*(\d{1,2})\s*\/\s*(\d{2,4})/;

/** เวลา HH:mm */
const TIME_REGEX = /(\d{1,2}):(\d{2})/;

/**
 * ชื่อเดือนไทยแบบเต็ม/ย่อ ที่ CLICX แสดงในข้อความ เช่น "14 ธ.ค. 69"
 * (จุดในชื่อย่อเป็น optional จึงรองรับทั้ง "ธ.ค." และ "ธค")
 */
const THAI_MONTH_ALIASES: Array<[string, number]> = [
  ['มกราคม', 1],
  ['ม.ค.', 1],
  ['กุมภาพันธ์', 2],
  ['ก.พ.', 2],
  ['มีนาคม', 3],
  ['มี.ค.', 3],
  ['เมษายน', 4],
  ['เม.ย.', 4],
  ['พฤษภาคม', 5],
  ['พ.ค.', 5],
  ['มิถุนายน', 6],
  ['มิ.ย.', 6],
  ['กรกฎาคม', 7],
  ['ก.ค.', 7],
  ['สิงหาคม', 8],
  ['ส.ค.', 8],
  ['กันยายน', 9],
  ['ก.ย.', 9],
  ['ตุลาคม', 10],
  ['ต.ค.', 10],
  ['พฤศจิกายน', 11],
  ['พ.ย.', 11],
  ['ธันวาคม', 12],
  ['ธ.ค.', 12],
];

const THAI_MONTH_LOOKUP = new Map<string, number>(
  THAI_MONTH_ALIASES.map(([name, month]) => [name.replace(/\./g, ''), month]),
);

const THAI_MONTH_PATTERN = THAI_MONTH_ALIASES.map(([name]) =>
  name.replace(/\./g, '\\.?'),
).join('|');

const THAI_DATE_REGEX = new RegExp(
  `(\\d{1,2})\\s*(${THAI_MONTH_PATTERN})\\s*(\\d{2,4})`,
);

function extractAmount(text: string): string | null {
  const keywordMatch = AMOUNT_KEYWORD_REGEX.exec(text);
  let rawAmount = keywordMatch?.[1];

  if (
    !rawAmount &&
    AMOUNT_CONTEXT_KEYWORDS.some((keyword) => text.includes(keyword))
  ) {
    rawAmount = AMOUNT_FALLBACK_REGEX.exec(text)?.[1];
  }

  if (!rawAmount) {
    return null;
  }

  const normalized = Number(rawAmount.replace(/,/g, ''));

  if (Number.isNaN(normalized)) {
    return null;
  }

  return normalized.toFixed(2);
}

function buildDatetimeStr(date: Date): string {
  const { dateStr, timeStr } = getBangkokParts(date);

  return `${dateStr} ${timeStr.slice(0, 2)}:${timeStr.slice(2, 4)}`;
}

function extractDateTime(
  text: string,
  fallbackTimestamp?: number,
): { dateStr: string; transferTime: Date } {
  const timeMatch = TIME_REGEX.exec(text);
  const hour = timeMatch ? Number(timeMatch[1]) : 0;
  const minute = timeMatch ? Number(timeMatch[2]) : 0;

  // รูปแบบที่ 1: "14/12/69" (DD/MM/YY)
  const numericDateMatch = NUMERIC_DATE_REGEX.exec(text);

  if (numericDateMatch) {
    const transferTime = bangkokDateTimeToUtc(
      convertBuddhistYearToCE(Number(numericDateMatch[3])),
      Number(numericDateMatch[2]),
      Number(numericDateMatch[1]),
      hour,
      minute,
    );

    if (!Number.isNaN(transferTime.getTime())) {
      return {
        dateStr: getBangkokParts(transferTime).dateStr,
        transferTime,
      };
    }
  }

  // รูปแบบที่ 2: "14 ธ.ค. 69" (รูปแบบที่ CLICX ส่งผ่าน iOS Shortcut)
  const thaiDateMatch = THAI_DATE_REGEX.exec(text);

  if (thaiDateMatch) {
    const month = THAI_MONTH_LOOKUP.get(thaiDateMatch[2].replace(/\./g, ''));

    if (month) {
      const transferTime = bangkokDateTimeToUtc(
        convertBuddhistYearToCE(Number(thaiDateMatch[3])),
        month,
        Number(thaiDateMatch[1]),
        hour,
        minute,
      );

      if (!Number.isNaN(transferTime.getTime())) {
        return {
          dateStr: getBangkokParts(transferTime).dateStr,
          transferTime,
        };
      }
    }
  }

  const fallbackDate =
    fallbackTimestamp !== undefined ? new Date(fallbackTimestamp) : new Date();

  return {
    dateStr: getBangkokParts(fallbackDate).dateStr,
    transferTime: fallbackDate,
  };
}

/**
 * แกะยอดเงินและวันเวลาจากข้อความแจ้งเตือนของแอป CLICX
 * โดยเป็น parser ของ CLICX โดยเฉพาะ (ไม่ผ่าน `parseKBankMessage`)
 *
 * ตัวอย่างข้อความที่รองรับ:
 * `บัญชี xxx-x-x8583-x  จำนวนเงิน 1.00 บาท  วันที่ 14 ธ.ค. 69  23:12 น.`
 *
 * คืนค่า `null` เมื่อไม่พบยอดเงินทศนิยม 2 ตำแหน่งในข้อความ
 */
export function parseClicxMessage(
  text: string,
  fallbackTimestamp?: number,
): ParsedClicxMessage | null {
  if (!text || !text.trim()) {
    return null;
  }

  const amount = extractAmount(text);

  if (!amount) {
    return null;
  }

  const { dateStr, transferTime } = extractDateTime(text, fallbackTimestamp);

  return {
    amount,
    dateStr,
    transferTime,
    datetimeStr: buildDatetimeStr(transferTime),
  };
}
