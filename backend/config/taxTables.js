// SARS tax tables for individuals, one entry per tax year, plus the VAT registration threshold.
// A new tax year only needs a new entry here, the calculator stays the same.
//
// SARS names a tax year after the year it ends in, so 2027 is 1 March 2026 to 28 February 2027.
// Amounts are whole Rands, copied as SARS publishes them. Each bracket taxes income above `from`
// (up to and including `to`) as base + rate x (income - from). The rebate comes off afterwards.

const SOURCES = Object.freeze({
  incomeTax: 'https://www.sars.gov.za/tax-rates/income-tax/rates-of-tax-for-individuals/',
  provisionalTax: 'https://www.sars.gov.za/types-of-tax/provisional-tax/',
  vat: 'https://www.sars.gov.za/types-of-tax/value-added-tax/register-for-vat/',
  checkedOn: '2026-11-05',
});

// Frozen so nothing can change the numbers by accident while the server runs.
function freezeTable(table) {
  return Object.freeze({
    ...table,
    brackets: Object.freeze(table.brackets.map((bracket) => Object.freeze({ ...bracket }))),
    rebates: Object.freeze({ ...table.rebates }),
    thresholds: Object.freeze({ ...table.thresholds }),
  });
}

const TAX_TABLES = Object.freeze({
  // 2027 tax year: 1 March 2026 to 28 February 2027
  2027: freezeTable({
    yearOfAssessment: 2027,
    label: '2026/27',
    startsOn: '2026-03-01',
    endsOn: '2027-02-28',
    brackets: [
      { from: 0, to: 245100, base: 0, rate: 0.18 },
      { from: 245100, to: 383100, base: 44118, rate: 0.26 },
      { from: 383100, to: 530200, base: 79998, rate: 0.31 },
      { from: 530200, to: 695800, base: 125599, rate: 0.36 },
      { from: 695800, to: 887000, base: 185215, rate: 0.39 },
      { from: 887000, to: 1878600, base: 259783, rate: 0.41 },
      { from: 1878600, to: null, base: 666339, rate: 0.45 },
    ],
    // primary: everyone; secondary: 65 and older; tertiary: 75 and older
    rebates: { primary: 17820, secondary: 9765, tertiary: 3249 },
    // No tax is payable below these amounts (the rebates divided by 18%)
    thresholds: { under65: 99000, '65to74': 153250, '75plus': 171300 },
  }),

  // 2026 tax year: 1 March 2025 to 28 February 2026 (SARS left the brackets unchanged from 2025)
  2026: freezeTable({
    yearOfAssessment: 2026,
    label: '2025/26',
    startsOn: '2025-03-01',
    endsOn: '2026-02-28',
    brackets: [
      { from: 0, to: 237100, base: 0, rate: 0.18 },
      { from: 237100, to: 370500, base: 42678, rate: 0.26 },
      { from: 370500, to: 512800, base: 77362, rate: 0.31 },
      { from: 512800, to: 673000, base: 121475, rate: 0.36 },
      { from: 673000, to: 857900, base: 179147, rate: 0.39 },
      { from: 857900, to: 1817000, base: 251258, rate: 0.41 },
      { from: 1817000, to: null, base: 644489, rate: 0.45 },
    ],
    rebates: { primary: 17235, secondary: 9444, tertiary: 3145 },
    thresholds: { under65: 95750, '65to74': 148217, '75plus': 165689 },
  }),
});

// Registering for VAT is compulsory once taxable supplies in any 12 months go over this.
// It went up from R1 million to R2.3 million on 1 April 2026.
const VAT_REGISTRATION_THRESHOLD = 2300000;

module.exports = { TAX_TABLES, VAT_REGISTRATION_THRESHOLD, SOURCES };
