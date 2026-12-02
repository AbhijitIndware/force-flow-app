import moment from 'moment';

// The dates chosen on the ASM dashboard, as the screens behind a tap get them
// in route params: `date` for one day, `from_date` / `to_date` for two.

export interface AsmPeriod {
  date: string;
  from_date: string;
  to_date: string;
  store_type?: string;
  isRange: boolean;
}

const API_FMT = 'YYYY-MM-DD';

const asString = (v: unknown): string | undefined =>
  v instanceof Date
    ? moment(v).format(API_FMT)
    : typeof v === 'string' && v
    ? v
    : undefined;

export const readAsmPeriod = (params: any): AsmPeriod => {
  const date = asString(params?.date) ?? moment().format(API_FMT);
  const from_date = asString(params?.from_date) ?? date;
  const to_date = asString(params?.to_date) ?? from_date;
  return {
    date: from_date === to_date ? from_date : date,
    from_date,
    to_date,
    store_type: params?.store_type || undefined,
    isRange: from_date !== to_date,
  };
};

/** One date: "01 Dec 2026". Two: "01 Nov – 30 Nov 2026". */
export const asmPeriodLabel = (p: Pick<AsmPeriod, 'date' | 'from_date' | 'to_date' | 'isRange'>) => {
  if (!p.isRange) {
    return moment(p.date, API_FMT).format('DD MMM YYYY');
  }
  const from = moment(p.from_date, API_FMT);
  const to = moment(p.to_date, API_FMT);
  const fromFmt = from.year() === to.year() ? 'DD MMM' : 'DD MMM YYYY';
  return `${from.format(fromFmt)} – ${to.format('DD MMM YYYY')}`;
};

/** "2026-11-28" → "28 Nov". */
export const shortDate = (d?: string | null) =>
  d ? moment(d, API_FMT).format('DD MMM') : '';

/** One date and it is today. */
export const isTodayPeriod = (p: Pick<AsmPeriod, 'date' | 'isRange'>) =>
  !p.isRange && p.date === moment().format(API_FMT);

/**
 * Badge text and colours for one day's attendance status. Absent on today is
 * "Not checked in" in grey (the day is not over). For two dates no badge is
 * shown at all; screens show "Present · x of y days" instead.
 */
export const attendanceLook = (
  status: string | undefined | null,
  isToday: boolean,
): { label: string; color: string; bg: string; ok: boolean } => {
  const s = status || 'Absent';
  if (s === 'Present' || s === 'Half Day' || s === 'Work From Home') {
    return { label: s, color: '#0AB72A', bg: '#E7F8EA', ok: true };
  }
  if (s === 'Absent' && !isToday) {
    return { label: 'Absent', color: '#D31010', bg: '#FBE8E8', ok: false };
  }
  return {
    label: s === 'Absent' ? 'Not checked in' : s,
    color: '#828282',
    bg: '#F2F2F2',
    ok: false,
  };
};
