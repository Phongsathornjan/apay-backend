import { parseClicxMessage } from './clicx-message.parser';

describe('parseClicxMessage', () => {
  it('parses the CLICX notification sample with a Thai month datetime', () => {
    const result = parseClicxMessage(
      'บัญชี xxx-x-x8583-x  จำนวนเงิน 1.00 บาท  วันที่ 14 ธ.ค. 69  23:12 น.',
    );

    expect(result).not.toBeNull();
    expect(result?.amount).toBe('1.00');
    expect(result?.dateStr).toBe('20261214');
    expect(result?.transferTime.toISOString()).toBe('2026-12-14T16:12:00.000Z');
    expect(result?.datetimeStr).toBe('20261214 23:12');
  });

  it('parses amount with thousands separators', () => {
    const result = parseClicxMessage(
      'บัญชี xxx-x-x8583-x  จำนวนเงิน 1,234.50 บาท  วันที่ 14 ธ.ค. 69  23:12 น.',
    );

    expect(result?.amount).toBe('1234.50');
  });

  it('parses the DD/MM/YY date format', () => {
    const result = parseClicxMessage(
      'จำนวนเงิน 99.00 บาท วันที่ 20/10/69 15:31 น.',
    );

    expect(result?.amount).toBe('99.00');
    expect(result?.dateStr).toBe('20261020');
    expect(result?.transferTime.toISOString()).toBe('2026-10-20T08:31:00.000Z');
  });

  it('parses a four-digit Buddhist year', () => {
    const result = parseClicxMessage(
      'จำนวนเงิน 50.00 บาท วันที่ 1 พ.ย. 2569 22:57 น.',
    );

    expect(result?.dateStr).toBe('20261101');
    expect(result?.datetimeStr).toBe('20261101 22:57');
  });

  it('supports Thai month abbreviations with and without dots', () => {
    const withDots = parseClicxMessage(
      'จำนวนเงิน 10.00 บาท วันที่ 9 มี.ค. 69 13:40 น.',
    );
    const withoutDots = parseClicxMessage(
      'จำนวนเงิน 10.00 บาท วันที่ 9 มีค 69 13:40 น.',
    );

    expect(withDots?.dateStr).toBe('20260309');
    expect(withoutDots?.dateStr).toBe('20260309');
  });

  it('falls back to a decimal amount when context keywords are present', () => {
    const result = parseClicxMessage(
      'รับเงิน 250.00 บาท วันที่ 9 มี.ค. 69 13:40 น.',
    );

    expect(result?.amount).toBe('250.00');
  });

  it('uses the fallback timestamp when the text has no datetime', () => {
    const fallback = 1793554620000;
    const result = parseClicxMessage('จำนวนเงิน 75.50 บาท', fallback);

    expect(result?.amount).toBe('75.50');
    expect(result?.transferTime.getTime()).toBe(fallback);
  });

  it('returns null for empty or blank text', () => {
    expect(parseClicxMessage('')).toBeNull();
    expect(parseClicxMessage('   ')).toBeNull();
  });

  it('returns null when no decimal amount is found', () => {
    expect(parseClicxMessage('บัญชี xxx-x-x8583-x มียอดเงินเข้าใหม่')).toBeNull();
    expect(parseClicxMessage('จำนวนเงิน 100 บาท วันที่ 14 ธ.ค. 69 23:12 น.')).toBeNull();
  });

  it('does not treat a non-keyword decimal as an amount', () => {
    const result = parseClicxMessage(
      'บัญชี xxx-x-x8583-x วันที่ 14 ธ.ค. 69 23:12 น.',
    );

    expect(result).toBeNull();
  });
});
