import { parseClicxIosNotification } from './clicx-ios-notification.parser';

describe('parseClicxIosNotification', () => {
  it('parses the exact CLICX request sample', () => {
    const result = parseClicxIosNotification({
      app: 'CLICX',
      title: 'รายการเงินเข้า',
      body: 'บัญชี xxx-x-x8583-x  จำนวนเงิน 1.00 บาท  วันที่ 14 ธ.ค. 69  23:12 น.',
    });

    expect(result).toEqual({
      amount: '1.00',
      dateStr: '20261214',
      transferTime: new Date('2026-12-14T16:12:00.000Z'),
      datetimeStr: '20261214 23:12',
    });
  });

  it('parses amount and datetime from the CLICX app notification body', () => {
    const result = parseClicxIosNotification({
      app: 'CLICX',
      title: 'รายการเงินเข้า',
      body: 'บัญชี xxx-x-x1234-x  จำนวนเงิน 1.00 บาท  วันที่ 1 พ.ย. 69  22:57 น.',
    });

    expect(result).not.toBeNull();
    expect(result?.amount).toBe('1.00');
    expect(result?.dateStr).toBe('20261101');
    expect(result?.transferTime.toISOString()).toBe('2026-11-01T15:57:00.000Z');
    expect(result?.datetimeStr).toBe('20261101 22:57');
  });

  it('parses the notification without a title', () => {
    const result = parseClicxIosNotification({
      app: 'CLICX',
      body: 'จำนวนเงิน 1,234.50 บาท วันที่ 20/10/69 15:31 น.',
    });

    expect(result?.amount).toBe('1234.50');
    expect(result?.dateStr).toBe('20261020');
    expect(result?.transferTime.toISOString()).toBe('2026-10-20T08:31:00.000Z');
  });

  it('parses a notification with context keywords and no amount label', () => {
    const result = parseClicxIosNotification({
      app: 'CLICX',
      title: 'เงินเข้า',
      body: 'รับเงิน 250.00 บาท วันที่ 9 มีค 69 13:40 น.',
    });

    expect(result?.amount).toBe('250.00');
    expect(result?.dateStr).toBe('20260309');
  });

  it('returns null for a money-out notification in the title', () => {
    const result = parseClicxIosNotification({
      app: 'CLICX',
      title: 'รายการเงินออก',
      body: 'บัญชี xxx-x-x1234-x  จำนวนเงิน 1.00 บาท  วันที่ 1 พ.ย. 69  22:57 น.',
    });

    expect(result).toBeNull();
  });

  it('returns null for a money-out notification in the body', () => {
    const result = parseClicxIosNotification({
      app: 'CLICX',
      title: 'CLICX',
      body: 'โอนออก จำนวนเงิน 500.00 บาท วันที่ 1 พ.ย. 69 22:57 น.',
    });

    expect(result).toBeNull();
  });

  it('returns null when there is no body text', () => {
    expect(parseClicxIosNotification({ title: 'รายการเงินเข้า' })).toBeNull();
    expect(parseClicxIosNotification(null)).toBeNull();
    expect(parseClicxIosNotification(undefined)).toBeNull();
    expect(parseClicxIosNotification({ body: '   ' })).toBeNull();
  });

  it('returns null when the body has no decimal amount', () => {
    const result = parseClicxIosNotification({
      title: 'รายการเงินเข้า',
      body: 'มียอดเงินเข้าใหม่',
    });

    expect(result).toBeNull();
  });

  it('uses the payload timestamp when the body has no date', () => {
    const timestamp = 1793554620000;

    const result = parseClicxIosNotification({
      title: 'รายการเงินเข้า',
      body: 'จำนวนเงิน 75.50 บาท',
      timestamp,
    });

    expect(result?.amount).toBe('75.50');
    expect(result?.transferTime.getTime()).toBe(timestamp);
  });

  it('accepts an ISO string timestamp as the fallback time', () => {
    const result = parseClicxIosNotification({
      body: 'จำนวนเงิน 75.50 บาท',
      timestamp: '2026-11-01T15:57:00.000Z',
    });

    expect(result?.transferTime.toISOString()).toBe('2026-11-01T15:57:00.000Z');
  });

  it('prefers the explicit fallback timestamp argument over the payload timestamp', () => {
    const explicitTimestamp = 1792308720000;

    const result = parseClicxIosNotification(
      {
        body: 'จำนวนเงิน 75.50 บาท',
        timestamp: '2026-11-01T15:57:00.000Z',
      },
      explicitTimestamp,
    );

    expect(result?.transferTime.getTime()).toBe(explicitTimestamp);
  });
});
