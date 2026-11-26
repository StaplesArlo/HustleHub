// The tax rules, checked against the figures SARS publishes. No database and no real clock:
// every function gets its dates passed in, so these tests give the same result on any day.
const { TAX_TABLES, VAT_REGISTRATION_THRESHOLD } = require('../config/taxTables');
const {
  saMonthKey,
  taxYearOf,
  taxYearRange,
  taxYearMonths,
  monthsElapsed,
  tablesFor,
  incomeTax,
  rebateFor,
  estimateTax,
  lastWorkingDay,
  provisionalTaxDates,
  vatPosition,
  buildTaxReport,
} = require('../utils/taxCalculator');

const table2027 = TAX_TABLES[2027];
const table2026 = TAX_TABLES[2026];

describe('SARS tables', () => {
  test.each([2026, 2027])('the %i table is consistent with its own formula', (year) => {
    const { brackets, rebates, thresholds } = TAX_TABLES[year];
    // Each bracket's base must equal the tax on all the brackets below it, which is how SARS
    // builds the table. A typo in any number breaks this.
    for (let i = 1; i < brackets.length; i += 1) {
      const below = brackets[i - 1];
      expect(brackets[i].from).toBe(below.to);
      expect(brackets[i].base).toBeCloseTo(below.base + below.rate * (below.to - below.from), 6);
    }
    // No tax below the threshold: the rebates divided by the 18% rate
    expect(thresholds.under65).toBe(Math.round(rebates.primary / 0.18));
    expect(thresholds['65to74']).toBe(Math.round((rebates.primary + rebates.secondary) / 0.18));
    expect(thresholds['75plus']).toBe(
      Math.round((rebates.primary + rebates.secondary + rebates.tertiary) / 0.18),
    );
  });
});

describe('income tax for a year (after rebates)', () => {
  // Income at the top of each 2026/27 bracket: SARS's base for the next bracket minus R17 820
  test.each([
    [0, 0],
    [99000, 0], // the under-65 threshold
    [245100, 44118 - 17820],
    [383100, 79998 - 17820],
    [530200, 125599 - 17820],
    [695800, 185215 - 17820],
    [887000, 259783 - 17820],
    [1878600, 666339 - 17820],
    [2000000, 666339 + 0.45 * (2000000 - 1878600) - 17820],
  ])('2026/27, under 65: income R%i -> tax R%f', (income, expected) => {
    expect(incomeTax(income, table2027, 'under65')).toBeCloseTo(expected, 2);
  });

  test('one Rand above the threshold is taxed at 18%', () => {
    expect(incomeTax(100000, table2027)).toBeCloseTo(0.18 * 100000 - 17820, 2); // R180
  });

  test('older taxpayers get the extra rebates and higher thresholds', () => {
    expect(rebateFor('under65', table2027)).toBe(17820);
    expect(rebateFor('65to74', table2027)).toBe(17820 + 9765);
    expect(rebateFor('75plus', table2027)).toBe(17820 + 9765 + 3249);
    expect(incomeTax(153250, table2027, '65to74')).toBe(0);
    expect(incomeTax(171300, table2027, '75plus')).toBe(0);
    expect(incomeTax(200000, table2027, '65to74')).toBeCloseTo(0.18 * 200000 - 27585, 2);
  });

  test('uses the 2025/26 table for last year', () => {
    expect(incomeTax(237100, table2026)).toBeCloseTo(42678 - 17235, 2);
    expect(incomeTax(95750, table2026)).toBe(0);
  });
});

describe('the estimate: tax on HustleHub+ income on top of other income', () => {
  test('worked example: R300 000 salary, R40 000 earned by October', () => {
    const result = estimateTax({
      earnedSoFar: 40000,
      monthsElapsed: 8,
      otherIncome: 300000,
      ageBand: 'under65',
      table: table2027,
    });

    expect(result.projectedAnnual).toBe(60000); // 40 000 / 8 x 12
    expect(result.taxWithHustle).toBe(56172); // T(360 000)
    expect(result.taxWithoutHustle).toBe(40572); // T(300 000)
    expect(result.taxForYear).toBe(15600);
    expect(result.setAsideRate).toBe(0.26);
    expect(result.setAsidePer100).toBe(26);
    expect(result.taxOnEarnedSoFar).toBe(10400);
    expect(result.marginalRate).toBe(0.26);
    expect(result.bracket).toEqual({ index: 1, from: 245100, to: 383100, rate: 0.26 });
    expect(result.nextBracket).toEqual({ from: 383100, rate: 0.31, amountToGo: 23100 });
  });

  test('without other income the same R40 000 is below the threshold, so no tax', () => {
    const result = estimateTax({ earnedSoFar: 40000, monthsElapsed: 8, table: table2027 });

    expect(result.projectedAnnual).toBe(60000);
    expect(result.taxForYear).toBe(0);
    expect(result.setAsideRate).toBe(0);
    expect(result.belowThreshold).toBe(true);
    expect(result.marginalRate).toBe(0);
  });

  test('demo freelancer: R180 000 earned by October is projected to R270 000', () => {
    const result = estimateTax({ earnedSoFar: 180000, monthsElapsed: 8, table: table2027 });

    expect(result.projectedAnnual).toBe(270000);
    expect(result.taxForYear).toBe(32772); // 44 118 + 26% x 24 900 - 17 820
    expect(result.setAsidePer100).toBeCloseTo(12.14, 2);
  });

  test('the rebate is shared: other income below the threshold still uses part of it', () => {
    const result = estimateTax({
      earnedSoFar: 100000,
      monthsElapsed: 12,
      otherIncome: 50000,
      table: table2027,
    });

    // T(150 000) - T(50 000) = (27 000 - 17 820) - 0
    expect(result.taxForYear).toBe(9180);
  });

  test('a finished tax year is not projected any further', () => {
    const result = estimateTax({ earnedSoFar: 120000, monthsElapsed: 12, table: table2027 });
    expect(result.projectedAnnual).toBe(120000);
  });

  test('no income gives zeros instead of dividing by zero', () => {
    const result = estimateTax({ earnedSoFar: 0, monthsElapsed: 3, table: table2027 });
    expect(result.projectedAnnual).toBe(0);
    expect(result.taxForYear).toBe(0);
    expect(result.setAsideRate).toBe(0);
  });
});

describe('South African time and tax years', () => {
  test('a payment at 01:30 on 1 October in South Africa counts in October, not September', () => {
    expect(saMonthKey('2026-09-30T23:30:00.000Z')).toBe('2026-10');
    expect(saMonthKey('2026-09-30T21:59:59.000Z')).toBe('2026-09');
  });

  test('the tax year changes at midnight on 1 March, South African time', () => {
    expect(taxYearOf('2026-02-28T21:59:59.000Z')).toBe(2026); // 23:59:59 on 28 Feb
    expect(taxYearOf('2026-02-28T22:00:00.000Z')).toBe(2027); // 00:00 on 1 March
    expect(taxYearOf('2026-11-04T10:00:00.000Z')).toBe(2027);
  });

  test('the database range of a tax year starts and ends at midnight in South Africa', () => {
    const { start, end } = taxYearRange(2027);
    expect(start.toISOString()).toBe('2026-02-28T22:00:00.000Z');
    expect(end.toISOString()).toBe('2027-02-28T22:00:00.000Z');
  });

  test('a tax year has the twelve months from March to February', () => {
    const months = taxYearMonths(2027);
    expect(months).toHaveLength(12);
    expect(months[0]).toBe('2026-03');
    expect(months[9]).toBe('2026-12');
    expect(months[11]).toBe('2027-02');
  });

  test('months elapsed counts whole months plus part of the current one', () => {
    expect(monthsElapsed(2027, '2026-10-31T21:00:00.000Z')).toBeCloseTo(8, 6); // 23:00 on 31 Oct
    expect(monthsElapsed(2027, '2026-11-04T10:00:00.000Z')).toBeCloseTo(8 + 4 / 30, 6);
    expect(monthsElapsed(2027, '2026-03-01T08:00:00.000Z')).toBe(1); // never below one month
    expect(monthsElapsed(2027, '2027-02-28T12:00:00.000Z')).toBe(12);
  });

  test('a tax year without its own tables yet uses the latest tables and says so', () => {
    expect(tablesFor(2027)).toEqual({ table: table2027, exact: true });
    expect(tablesFor(2028)).toEqual({ table: table2027, exact: false });
  });
});

describe('provisional tax and VAT', () => {
  test('payments are due on the last working day of August and February', () => {
    expect(lastWorkingDay(2026, 8)).toBe('2026-08-31'); // a Monday
    expect(lastWorkingDay(2027, 2)).toBe('2027-02-26'); // 28 Feb 2027 is a Sunday
  });

  test('the next payment date depends on today', () => {
    expect(provisionalTaxDates(2027, '2026-07-10T10:00:00.000Z').next).toEqual({ period: 1, due: '2026-08-31' });
    expect(provisionalTaxDates(2027, '2026-11-04T10:00:00.000Z').next).toEqual({ period: 2, due: '2027-02-26' });
  });

  test('VAT registration is compulsory only above R2.3 million in 12 months', () => {
    expect(VAT_REGISTRATION_THRESHOLD).toBe(2300000);
    expect(vatPosition(2300000).mustRegister).toBe(false);
    expect(vatPosition(2300001).mustRegister).toBe(true);
    expect(vatPosition(230000).shareOfThreshold).toBe(0.1);
  });
});

describe('the full report', () => {
  const now = new Date('2026-10-31T21:00:00.000Z'); // 23:00 on 31 October, 8 months in

  test('counts only this tax year for tax, but the last 12 months for VAT', () => {
    const report = buildTaxReport({
      now,
      otherIncome: 300000,
      payments: [
        { amount: 5000, createdAt: '2026-02-20T10:00:00.000Z' }, // last tax year
        { amount: 15000, createdAt: '2026-03-02T10:00:00.000Z' },
        { amount: 25000, createdAt: '2026-10-15T10:00:00.000Z' },
      ],
    });

    expect(report.taxYear).toMatchObject({
      yearOfAssessment: 2027,
      label: '2026/27',
      startsOn: '2026-03-01',
      endsOn: '2027-02-28',
      monthsElapsed: 8,
      tablesFor: '2026/27',
      tablesAreForThisYear: true,
    });
    expect(report.earnedSoFar).toBe(40000);
    expect(report.paidBookings).toBe(2);
    expect(report.estimate.taxForYear).toBe(15600);
    expect(report.vat.turnoverLast12Months).toBe(45000);
    expect(report.provisionalTax.next).toEqual({ period: 2, due: '2027-02-26' });
  });

  test('splits the income and the tax share over the twelve months', () => {
    const report = buildTaxReport({
      now,
      otherIncome: 300000,
      payments: [
        { amount: 15000, createdAt: '2026-03-02T10:00:00.000Z' },
        { amount: 25000, createdAt: '2026-10-15T10:00:00.000Z' },
      ],
    });

    expect(report.byMonth).toHaveLength(12);
    expect(report.byMonth[0]).toEqual({
      month: '2026-03',
      earned: 15000,
      count: 1,
      estimatedTax: 3900,
      isFuture: false,
    });
    expect(report.byMonth[7]).toMatchObject({ month: '2026-10', earned: 25000, estimatedTax: 6500 });
    expect(report.byMonth[8]).toMatchObject({ month: '2026-11', earned: 0, isFuture: true });
    expect(report.brackets).toHaveLength(7);
    expect(report.brackets[0]).toEqual({ from: 0, to: 245100, rate: 0.18 });
  });

  test('a freelancer with no payments gets an all-zero report', () => {
    const report = buildTaxReport({ now, payments: [] });
    expect(report.earnedSoFar).toBe(0);
    expect(report.estimate.taxForYear).toBe(0);
    expect(report.byMonth.every((row) => row.earned === 0)).toBe(true);
    expect(report.vat.mustRegister).toBe(false);
  });
});
