// Display helpers shared by every page.

// Money in HustleHub+ is stored as whole Rands, e.g. 850 means R850.
// Shown with a space between thousands, the way South African amounts are usually written. It's a
// non-breaking space so an amount never gets split over two lines on a small screen.
export function formatRand(amount) {
  const value = Number(amount);
  const safe = Number.isFinite(value) ? value : 0;
  const [whole, cents] = safe.toFixed(2).split('.');
  const withSpaces = whole.replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0');
  return `R${withSpaces}.${cents}`;
}

// Short amounts for chart axes, where there is no room for cents: R0, R850, R12.5k, R250k, R1.9m
export function formatRandShort(amount) {
  const value = Number(amount);
  if (!Number.isFinite(value) || value === 0) return 'R0';
  const trim = (number) => number.toFixed(1).replace(/\.0$/, '');
  if (Math.abs(value) >= 1000000) return `R${trim(value / 1000000)}m`;
  if (Math.abs(value) >= 1000) return `R${trim(value / 1000)}k`;
  return `R${Math.round(value)}`;
}

// A rate stored as a fraction (0.26) shown as a percentage: 26%, 12.1%
export function formatPercent(rate) {
  const value = Number(rate);
  const safe = Number.isFinite(value) ? value : 0;
  return `${(safe * 100).toFixed(1).replace(/\.0$/, '')}%`;
}

// Month names are written out here instead of asking the browser, because browsers and Node
// versions disagree on short month names (some show "Sept", others "Sep").
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// "2026-10-05T14:30:00.000Z" -> "5 Oct 2026" (in the computer's own time zone)
// A plain date such as "2027-02-26" is shown as that date, whatever the time zone.
export function formatDate(value) {
  if (/^\d{4}-\d{2}-\d{2}$/.test(String(value))) {
    const [year, month, day] = String(value).split('-').map(Number);
    if (month >= 1 && month <= 12) return `${day} ${MONTHS[month - 1]} ${year}`;
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return `${date.getDate()} ${MONTHS[date.getMonth()]} ${date.getFullYear()}`;
}

// "2026-10" -> "Oct 2026"
export function formatMonth(yearMonth) {
  const [year, month] = String(yearMonth).split('-').map(Number);
  if (!year || !month || month < 1 || month > 12) return String(yearMonth);
  return `${MONTHS[month - 1]} ${year}`;
}

// "2026-10" -> "Oct" (chart labels, where the year is shown once elsewhere)
export function formatMonthShort(yearMonth) {
  const month = Number(String(yearMonth).split('-')[1]);
  return month >= 1 && month <= 12 ? MONTHS[month - 1] : String(yearMonth);
}
