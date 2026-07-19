import { LunarYear } from 'lunar-javascript';

export function parseLunarInputDate(dateStr) {
  const text = String(dateStr || '').trim().toUpperCase();
  const match = text.match(/^(\d{4})-(L?\d{2})-(\d{2})$/);
  if (!match) return { year: 2024, month: 5, day: 20 };
  const year = Number(match[1]);
  const monthToken = match[2];
  const day = Number(match[3]);
  const month = monthToken.startsWith('L') ? -Number(monthToken.slice(1)) : Number(monthToken);
  return { year, month, day };
}

export function formatLunarInputDisplay(dateStr) {
  const { year, month, day } = parseLunarInputDate(dateStr);
  if (!year || !month || !day) return String(dateStr || '');
  const prefix = month < 0 ? `闰${Math.abs(month)}` : String(month);
  return `${year}年${prefix}月${day}日`;
}

export function formatLunarMonthValue(month) {
  const value = Number(month);
  if (value < 0) return `L${String(Math.abs(value)).padStart(2, '0')}`;
  return String(value || 1).padStart(2, '0');
}

export function parseLunarMonthValue(monthValue) {
  const value = String(monthValue || '01').toUpperCase();
  if (value.startsWith('L')) return -Number(value.slice(1));
  return Number(value);
}

export function daysInLunarMonth(year, monthValue) {
  const month = parseLunarMonthValue(monthValue);
  const lunarYear = LunarYear.fromYear(Number(year));
  const monthInfo = lunarYear.getMonth(month);
  return monthInfo ? monthInfo.getDayCount() : 30;
}

// Shared by HomeView/CompareView date selects: renders the `<option>`s for
// the day <select>, clamping the previously-selected day to the target
// month's day count so a long→short month switch (e.g. leap month) keeps a
// valid day selected instead of silently falling back to day 1.
export function renderDayOptions(selectedDay, maxDay) {
  const clampedDay = Math.min(Number(selectedDay) || 1, maxDay);
  const days = Array.from({ length: maxDay }, (_, i) => i + 1);
  return days.map((d) => {
    const value = String(d).padStart(2, '0');
    return `<option value="${value}"${d === clampedDay ? ' selected' : ''}>${d}日</option>`;
  }).join('');
}

export function getLunarMonthOptions(year) {
  const lunarYear = LunarYear.fromYear(Number(year));
  const leapMonth = lunarYear.getLeapMonth();
  const options = [];
  for (let month = 1; month <= 12; month++) {
    options.push({ value: formatLunarMonthValue(month), label: `${month}月` });
    if (leapMonth === month) {
      options.push({ value: formatLunarMonthValue(-month), label: `闰${month}月` });
    }
  }
  return options;
}

export function timeModeLabel(useTrueSolarTime) {
  return useTrueSolarTime === false ? '标准时' : '真太阳时';
}
