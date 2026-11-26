const { TAX_TABLES, VAT_REGISTRATION_THRESHOLD, SOURCES } = require('../config/taxTables');

// Tax estimate maths for the Income and tax page. No database or request code in here, and the
// date is always passed in, so tests/taxCalculator.test.js can check it against SARS's figures.
//
// 1. Add up the freelancer's completed payments in the current tax year (SA time).
// 2. Project that to a full year: earned so far / months elapsed x 12.
// 3. Tax on HustleHub+ income = T(other income + projected) - T(other income), where T is the
//    SARS bracket formula minus the rebate. With no other income it's just T(projected).
// 4. Set-aside rate = that tax / projected income.

// South Africa is UTC+2 all year (no daylight saving). Months and tax years are counted in SA
// time, so a payment at 01:00 on 1 March falls in the new tax year, not the old one.
const SA_OFFSET_MS = 2 * 60 * 60 * 1000;

// Age on the last day of the tax year decides the rebate.
const AGE_BANDS = Object.freeze(['under65', '65to74', '75plus']);

const roundCents = (value) => Math.round(value * 100) / 100;
const roundRate = (value) => Math.round(value * 10000) / 10000;
const pad = (number) => String(number).padStart(2, '0');

// The calendar date in South Africa for a moment in time.
function saDateParts(when) {
  const shifted = new Date(new Date(when).getTime() + SA_OFFSET_MS);
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth() + 1, // 1 = January
    day: shifted.getUTCDate(),
  };
}

// '2026-10' for any moment in October 2026, South African time.
function saMonthKey(when) {
  const { year, month } = saDateParts(when);
  return `${year}-${pad(month)}`;
}

// '2026-11-04' for any moment on 4 November 2026, South African time.
function saDateKey(when) {
  const { year, month, day } = saDateParts(when);
  return `${year}-${pad(month)}-${pad(day)}`;
}

// SARS names a tax year after the year it ends in: March 2026 to February 2027 is 2027.
function taxYearOf(when) {
  const { year, month } = saDateParts(when);
  return month >= 3 ? year + 1 : year;
}

// 00:00 on 1 March (SA time) for this tax year and the next one, for createdAt >= start and < end.
function taxYearRange(yearOfAssessment) {
  return {
    start: new Date(Date.UTC(yearOfAssessment - 1, 2, 1) - SA_OFFSET_MS),
    end: new Date(Date.UTC(yearOfAssessment, 2, 1) - SA_OFFSET_MS),
  };
}

// The 12 months of a tax year, March to February, as 'YYYY-MM'.
function taxYearMonths(yearOfAssessment) {
  const months = [];
  for (let offset = 0; offset < 12; offset += 1) {
    const zeroBasedMonth = 2 + offset; // 2 = March
    const year = yearOfAssessment - 1 + Math.floor(zeroBasedMonth / 12);
    months.push(`${year}-${pad((zeroBasedMonth % 12) + 1)}`);
  }
  return months;
}

// Months of the tax year that have passed, e.g. 8 at the end of October and 8.13 on 4 November.
// At least 1, otherwise a payment on 2 March would be projected to a huge yearly income.
function monthsElapsed(yearOfAssessment, now) {
  const { year, month, day } = saDateParts(now);
  const wholeMonths = year * 12 + month - ((yearOfAssessment - 1) * 12 + 3);
  if (wholeMonths >= 12) return 12;
  if (wholeMonths < 0) return 1;
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return Math.min(12, Math.max(1, wholeMonths + day / daysInMonth));
}

// If a new tax year starts before its tables are added, the latest tables are used and
// exact is false, so the page can say so.
function tablesFor(yearOfAssessment) {
  if (TAX_TABLES[yearOfAssessment]) return { table: TAX_TABLES[yearOfAssessment], exact: true };
  const years = Object.keys(TAX_TABLES).map(Number).sort((a, b) => a - b);
  const earlier = years.filter((year) => year < yearOfAssessment);
  const fallback = earlier.length > 0 ? earlier[earlier.length - 1] : years[0];
  return { table: TAX_TABLES[fallback], exact: false };
}

// The position of the bracket an income falls in (0 = the 18% bracket).
function bracketIndex(income, brackets) {
  const index = brackets.findIndex((bracket) => bracket.to === null || income <= bracket.to);
  return index === -1 ? brackets.length - 1 : index;
}

// The SARS formula before rebates: base + rate x (income - start of the bracket).
function taxBeforeRebates(income, table) {
  if (!(income > 0)) return 0;
  const bracket = table.brackets[bracketIndex(income, table.brackets)];
  return bracket.base + bracket.rate * (income - bracket.from);
}

// Everyone gets the primary rebate; 65 and older add the secondary, 75 and older the tertiary.
function rebateFor(ageBand, table) {
  const { primary, secondary, tertiary } = table.rebates;
  if (ageBand === '75plus') return primary + secondary + tertiary;
  if (ageBand === '65to74') return primary + secondary;
  return primary;
}

// T(x): income tax for the year on a taxable income, after rebates, never below zero.
function incomeTax(income, table, ageBand = 'under65') {
  return roundCents(Math.max(0, taxBeforeRebates(income, table) - rebateFor(ageBand, table)));
}

// Steps 2 to 4 above.
function estimateTax({ earnedSoFar, monthsElapsed: elapsed, otherIncome = 0, ageBand = 'under65', table }) {
  const months = Math.min(12, Math.max(1, elapsed));
  const projectedAnnual = months >= 12 ? earnedSoFar : (earnedSoFar / months) * 12;
  const totalTaxableIncome = otherIncome + projectedAnnual;

  const taxWithoutHustle = incomeTax(otherIncome, table, ageBand);
  const taxWithHustle = incomeTax(totalTaxableIncome, table, ageBand);
  const taxForYear = roundCents(taxWithHustle - taxWithoutHustle);
  const setAsideRate = projectedAnnual > 0 ? taxForYear / projectedAnnual : 0;

  const threshold = table.thresholds[ageBand];
  const index = bracketIndex(totalTaxableIncome, table.brackets);
  const bracket = table.brackets[index];
  const next = table.brackets[index + 1] || null;
  const belowThreshold = totalTaxableIncome <= threshold;

  return {
    projectedAnnual: roundCents(projectedAnnual),
    totalTaxableIncome: roundCents(totalTaxableIncome),
    taxWithoutHustle,
    taxWithHustle,
    taxForYear,
    taxOnEarnedSoFar: roundCents(earnedSoFar * setAsideRate),
    setAsideRate: roundRate(setAsideRate),
    setAsidePer100: roundCents(setAsideRate * 100),
    rebate: rebateFor(ageBand, table),
    threshold,
    belowThreshold,
    // Rate on the next Rand earned. 0 below the threshold because the rebate still covers it.
    marginalRate: belowThreshold ? 0 : bracket.rate,
    bracket: { index, from: bracket.from, to: bracket.to, rate: bracket.rate },
    nextBracket: next
      ? { from: next.from, rate: next.rate, amountToGo: roundCents(next.from - totalTaxableIncome) }
      : null,
  };
}

// Last weekday of a month as 'YYYY-MM-DD' (month 1 to 12). There are no public holidays at the
// end of August or February, so skipping weekends is enough for the provisional tax dates.
function lastWorkingDay(year, month) {
  const date = new Date(Date.UTC(year, month, 0)); // day 0 of the next month = last day of this one
  while (date.getUTCDay() === 0 || date.getUTCDay() === 6) {
    date.setUTCDate(date.getUTCDate() - 1);
  }
  return date.toISOString().slice(0, 10);
}

// Income that isn't a salary makes a freelancer a provisional taxpayer. SARS wants the first
// payment by the end of August and the second by the last working day of February.
function provisionalTaxDates(yearOfAssessment, now) {
  const firstPeriodDue = lastWorkingDay(yearOfAssessment - 1, 8);
  const secondPeriodDue = lastWorkingDay(yearOfAssessment, 2);
  const today = saDateKey(now);
  let next = null;
  if (today <= firstPeriodDue) next = { period: 1, due: firstPeriodDue };
  else if (today <= secondPeriodDue) next = { period: 2, due: secondPeriodDue };
  return { firstPeriodDue, secondPeriodDue, next };
}

// How close the last 12 months of turnover are to the compulsory VAT registration threshold.
function vatPosition(turnoverLast12Months, threshold = VAT_REGISTRATION_THRESHOLD) {
  return {
    turnoverLast12Months: roundCents(turnoverLast12Months),
    threshold,
    shareOfThreshold: roundRate(turnoverLast12Months / threshold),
    mustRegister: turnoverLast12Months > threshold,
  };
}

// Everything the dashboard shows. payments is [{ amount, createdAt }] and must cover the current
// tax year and the last 12 months.
function buildTaxReport({ payments, now = new Date(), otherIncome = 0, ageBand = 'under65' }) {
  const yearOfAssessment = taxYearOf(now);
  const { table, exact } = tablesFor(yearOfAssessment);
  const { start, end } = taxYearRange(yearOfAssessment);
  const nowTime = new Date(now).getTime();
  const twelveMonthsAgo = new Date(now);
  twelveMonthsAgo.setUTCFullYear(twelveMonthsAgo.getUTCFullYear() - 1);

  const months = taxYearMonths(yearOfAssessment);
  const earnedByMonth = new Map(months.map((month) => [month, { earned: 0, count: 0 }]));
  let earnedSoFar = 0;
  let paidBookings = 0;
  let turnoverLast12Months = 0;

  for (const payment of payments) {
    const amount = Number(payment.amount) || 0;
    const time = new Date(payment.createdAt).getTime();
    if (Number.isNaN(time)) continue;

    if (time >= start.getTime() && time < end.getTime()) {
      earnedSoFar += amount;
      paidBookings += 1;
      const row = earnedByMonth.get(saMonthKey(time));
      if (row) {
        row.earned += amount;
        row.count += 1;
      }
    }
    if (time > twelveMonthsAgo.getTime() && time <= nowTime) {
      turnoverLast12Months += amount;
    }
  }

  const elapsed = monthsElapsed(yearOfAssessment, now);
  const estimate = estimateTax({ earnedSoFar, monthsElapsed: elapsed, otherIncome, ageBand, table });
  const currentMonth = saMonthKey(now);
  // Unrounded, so the monthly amounts add up to the yearly figure
  const rate = estimate.projectedAnnual > 0 ? estimate.taxForYear / estimate.projectedAnnual : 0;

  return {
    currency: 'ZAR',
    taxYear: {
      yearOfAssessment,
      label: `${yearOfAssessment - 1}/${String(yearOfAssessment).slice(2)}`,
      startsOn: `${yearOfAssessment - 1}-03-01`,
      endsOn: saDateKey(end.getTime() - 1),
      monthsElapsed: Math.round(elapsed * 100) / 100,
      tablesFor: table.label,
      tablesAreForThisYear: exact,
    },
    inputs: { otherIncome, ageBand },
    earnedSoFar: roundCents(earnedSoFar),
    paidBookings,
    estimate,
    brackets: table.brackets.map(({ from, to, rate }) => ({ from, to, rate })),
    byMonth: months.map((month) => {
      const row = earnedByMonth.get(month);
      return {
        month,
        earned: roundCents(row.earned),
        count: row.count,
        estimatedTax: roundCents(row.earned * rate),
        isFuture: month > currentMonth,
      };
    }),
    provisionalTax: provisionalTaxDates(yearOfAssessment, now),
    vat: vatPosition(turnoverLast12Months),
    sources: SOURCES,
  };
}

module.exports = {
  AGE_BANDS,
  SA_OFFSET_MS,
  saDateParts,
  saMonthKey,
  saDateKey,
  taxYearOf,
  taxYearRange,
  taxYearMonths,
  monthsElapsed,
  tablesFor,
  bracketIndex,
  taxBeforeRebates,
  rebateFor,
  incomeTax,
  estimateTax,
  lastWorkingDay,
  provisionalTaxDates,
  vatPosition,
  buildTaxReport,
};
