// Example replies from GET /api/v1/income/tax for the dashboard tests. The numbers were produced
// by the backend's own calculator (backend/utils/taxCalculator.js) for a demo freelancer who earned
// R180 000 between March and October 2026, so the tests check real figures, not made-up ones.

export const BRACKETS_2027 = [
  { from: 0, to: 245100, rate: 0.18 },
  { from: 245100, to: 383100, rate: 0.26 },
  { from: 383100, to: 530200, rate: 0.31 },
  { from: 530200, to: 695800, rate: 0.36 },
  { from: 695800, to: 887000, rate: 0.39 },
  { from: 887000, to: 1878600, rate: 0.41 },
  { from: 1878600, to: null, rate: 0.45 },
];

const MONTHS = ['2026-03', '2026-04', '2026-05', '2026-06', '2026-07', '2026-08', '2026-09', '2026-10',
  '2026-11', '2026-12', '2027-01', '2027-02'];
const EARNED = [12000, 15000, 18000, 22000, 20000, 28000, 30000, 35000, 0, 0, 0, 0];

function months(taxShares) {
  return MONTHS.map((month, index) => ({
    month,
    earned: EARNED[index],
    count: EARNED[index] > 0 ? 1 : 0,
    estimatedTax: taxShares[index] ?? 0,
    isFuture: index >= 8,
  }));
}

const base = {
  currency: 'ZAR',
  taxYear: {
    yearOfAssessment: 2027,
    label: '2026/27',
    startsOn: '2026-03-01',
    endsOn: '2027-02-28',
    monthsElapsed: 8,
    tablesFor: '2026/27',
    tablesAreForThisYear: true,
  },
  brackets: BRACKETS_2027,
  provisionalTax: {
    firstPeriodDue: '2026-08-31',
    secondPeriodDue: '2027-02-26',
    next: { period: 2, due: '2027-02-26' },
  },
  sources: {
    incomeTax: 'https://www.sars.gov.za/tax-rates/income-tax/rates-of-tax-for-individuals/',
    provisionalTax: 'https://www.sars.gov.za/types-of-tax/provisional-tax/',
    vat: 'https://www.sars.gov.za/types-of-tax/value-added-tax/register-for-vat/',
    checkedOn: '2026-11-05',
  },
};

// Only HustleHub+ income: R180 000 by October, projected to R270 000, in the 18% and 26% brackets
export const demoTax = {
  ...base,
  inputs: { otherIncome: 0, ageBand: 'under65' },
  earnedSoFar: 180000,
  paidBookings: 8,
  estimate: {
    projectedAnnual: 270000,
    totalTaxableIncome: 270000,
    taxWithoutHustle: 0,
    taxWithHustle: 32772,
    taxForYear: 32772,
    taxOnEarnedSoFar: 21848,
    setAsideRate: 0.1214,
    setAsidePer100: 12.14,
    rebate: 17820,
    threshold: 99000,
    belowThreshold: false,
    marginalRate: 0.26,
    bracket: { index: 1, from: 245100, to: 383100, rate: 0.26 },
    nextBracket: { from: 383100, rate: 0.31, amountToGo: 113100 },
  },
  byMonth: months([1456.53, 1820.67, 2184.8, 2670.31, 2427.56, 3398.58, 3641.33, 4248.22]),
  vat: { turnoverLast12Months: 180000, threshold: 2300000, shareOfThreshold: 0.0783, mustRegister: false },
};

// The same freelancer with a R300 000 salary, aged 65 to 74
export const demoTaxWithSalary = {
  ...demoTax,
  inputs: { otherIncome: 300000, ageBand: '65to74' },
  estimate: {
    projectedAnnual: 270000,
    totalTaxableIncome: 570000,
    taxWithoutHustle: 30807,
    taxWithHustle: 112342,
    taxForYear: 81535,
    taxOnEarnedSoFar: 54356.67,
    setAsideRate: 0.302,
    setAsidePer100: 30.2,
    rebate: 27585,
    threshold: 153250,
    belowThreshold: false,
    marginalRate: 0.36,
    bracket: { index: 3, from: 530200, to: 695800, rate: 0.36 },
    nextBracket: { from: 695800, rate: 0.39, amountToGo: 125800 },
  },
  byMonth: months([3623.78, 4529.72, 5435.67, 6643.59, 6039.63, 8455.48, 9059.44, 10569.35]),
};

// R40 000 earned in June: projected to R60 000, below the R99 000 threshold
export const lowIncomeTax = {
  ...base,
  inputs: { otherIncome: 0, ageBand: 'under65' },
  earnedSoFar: 40000,
  paidBookings: 1,
  estimate: {
    projectedAnnual: 60000,
    totalTaxableIncome: 60000,
    taxWithoutHustle: 0,
    taxWithHustle: 0,
    taxForYear: 0,
    taxOnEarnedSoFar: 0,
    setAsideRate: 0,
    setAsidePer100: 0,
    rebate: 17820,
    threshold: 99000,
    belowThreshold: true,
    marginalRate: 0,
    bracket: { index: 0, from: 0, to: 245100, rate: 0.18 },
    nextBracket: { from: 245100, rate: 0.26, amountToGo: 185100 },
  },
  byMonth: MONTHS.map((month, index) => ({
    month,
    earned: month === '2026-06' ? 40000 : 0,
    count: month === '2026-06' ? 1 : 0,
    estimatedTax: 0,
    isFuture: index >= 8,
  })),
  vat: { turnoverLast12Months: 40000, threshold: 2300000, shareOfThreshold: 0.0174, mustRegister: false },
};

// A freelancer with no payments at all this tax year
export const noIncomeTax = {
  ...lowIncomeTax,
  earnedSoFar: 0,
  paidBookings: 0,
  estimate: { ...lowIncomeTax.estimate, projectedAnnual: 0, totalTaxableIncome: 0 },
  byMonth: MONTHS.map((month, index) => ({ month, earned: 0, count: 0, estimatedTax: 0, isFuture: index >= 8 })),
  vat: { turnoverLast12Months: 0, threshold: 2300000, shareOfThreshold: 0, mustRegister: false },
};
