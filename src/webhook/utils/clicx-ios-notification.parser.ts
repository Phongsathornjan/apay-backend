import type { IosNotificationBody } from '../types/ios-notification.type';
import {
  ParsedClicxMessage,
  parseClicxMessage,
} from './clicx-message.parser';

/**
 * คำที่บ่งชี้ว่าเป็นการแจ้งเตือน "เงินออก" (ไม่ใช่รายรับ)
 * ต้องไม่ถูกนำไปจับคู่กับ Order รับเงินเด็ดขาด
 */
const MONEY_OUT_KEYWORDS = [
  'เงินออก',
  'รายการเงินออก',
  'โอนออก',
  'ถอนเงิน',
  'จ่ายบิล',
  'ชำระบิล',
  'ชำระเงิน',
  'จ่ายเงิน',
  'ตัดบัญชี',
];

function resolveFallbackTimestamp(
  timestamp: IosNotificationBody['timestamp'],
): number | undefined {
  if (typeof timestamp === 'number' && Number.isFinite(timestamp)) {
    return timestamp;
  }

  if (typeof timestamp === 'string') {
    const numeric = Number(timestamp);

    if (Number.isFinite(numeric)) {
      return numeric;
    }

    const parsed = new Date(timestamp).getTime();

    if (!Number.isNaN(parsed)) {
      return parsed;
    }
  }

  return undefined;
}

/**
 * แกะยอดเงินและวันเวลาจาก Payload แจ้งเตือนของแอป CLICX ที่ iOS Shortcut ส่งมา
 * (`{ app, title, body }`) แล้วคืนค่าในรูปแบบเดียวกับ `ParsedKBankMessage`
 *
 * ฟังก์ชันนี้เป็น parser ประจำธนาคาร (CLICX) ที่ถูกเรียกผ่าน registry ใน
 * `ios-notification.parser.ts` ตามฟิลด์ `app = 'CLICX'` — การแกะข้อความ
 * ใช้ {@link parseClicxMessage} ของ CLICX เอง ไม่ผ่าน parser ของ KBank
 *
 * คืนค่า `null` เมื่อ:
 * - ไม่มีข้อความให้แกะ
 * - เป็นการแจ้งเตือนเงินออก
 * - ไม่พบยอดเงินทศนิยม 2 ตำแหน่งในข้อความ
 */
export function parseClicxIosNotification(
  payload: IosNotificationBody | null | undefined,
  fallbackTimestamp?: number,
): ParsedClicxMessage | null {
  const title = typeof payload?.title === 'string' ? payload.title : '';
  const body = typeof payload?.body === 'string' ? payload.body : '';

  if (!body.trim()) {
    return null;
  }

  const text = title ? `${title}\n${body}` : body;

  if (MONEY_OUT_KEYWORDS.some((keyword) => text.includes(keyword))) {
    return null;
  }

  const timestamp =
    fallbackTimestamp ?? resolveFallbackTimestamp(payload?.timestamp);

  return parseClicxMessage(text, timestamp);
}
