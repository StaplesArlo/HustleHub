import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BRACKETS_2027, demoTax, demoTaxWithSalary } from '../../test/taxFixtures.js';
import MonthlyTaxChart from './MonthlyTaxChart.jsx';
import { niceCeiling, niceStep, niceTicks } from './chartScale.js';
import TaxBracketChart from './TaxBracketChart.jsx';

describe('monthly chart', () => {
  it('draws the twelve months of the tax year with a hover text per month', () => {
    const { container } = render(<MonthlyTaxChart months={demoTax.byMonth} taxYearLabel="2026/27" />);

    expect(container.querySelectorAll('g.chart-month')).toHaveLength(12);
    const titles = [...container.querySelectorAll('g.chart-month > title')].map((title) => title.textContent);
    expect(titles[7]).toBe('Oct 2026: earned R35\u00a0000.00, R4\u00a0248.22 of it to put aside for tax');
    expect(titles[8]).toBe('Nov 2026: still to come');
    // Two parts per month that has income (tax and keep), none for the months to come
    expect(container.querySelectorAll('rect.bar-tax')).toHaveLength(8 + 1); // + the legend swatch
    expect(screen.getByRole('img', { name: /Income per month in the 2026\/27 tax year/ })).toHaveAccessibleDescription(
      'Highest month: Oct 2026, with R35\u00a0000.00 earned.',
    );
  });

  it('uses no inline style attributes, so the CSP never blocks it', () => {
    const { container } = render(<MonthlyTaxChart months={demoTax.byMonth} taxYearLabel="2026/27" />);
    expect(container.querySelectorAll('[style]')).toHaveLength(0);
  });

  describe('on a phone', () => {
    afterEach(() => vi.unstubAllGlobals());

    it('draws at the real width and only names every second month', () => {
      // jsdom has no ResizeObserver, so this one reports a 320px wide box straight away
      vi.stubGlobal(
        'ResizeObserver',
        class {
          constructor(callback) {
            this.callback = callback;
          }

          observe() {
            this.callback([{ contentRect: { width: 320 } }]);
          }

          disconnect() {}
        },
      );
      const { container } = render(<MonthlyTaxChart months={demoTax.byMonth} taxYearLabel="2026/27" />);

      expect(container.querySelector('svg.chart-svg')).toHaveAttribute('viewBox', '0 0 320 240');
      const labels = [...container.querySelectorAll('g.chart-month > text')].map((label) => label.textContent);
      expect(labels).toEqual(['Mar', 'May', 'Jul', 'Sep', 'Nov', 'Jan']);
    });
  });
});

describe('tax bracket chart', () => {
  it('explains how the HustleHub+ income sits on top of a salary', () => {
    const { estimate } = demoTaxWithSalary;
    const { container } = render(
      <TaxBracketChart
        brackets={BRACKETS_2027}
        otherIncome={300000}
        totalIncome={estimate.totalTaxableIncome}
        threshold={estimate.threshold}
        nextBracket={estimate.nextBracket}
        taxYearLabel="2026/27"
      />,
    );

    expect(
      screen.getByText(
        /HustleHub\+ adds R270 000.00 on top of R300 000.00 of other income, taking your total to R570 000.00\. It spans the 26%, 31% and 36% brackets\./,
      ),
    ).toBeInTheDocument();
    expect(screen.getByText(/The next bracket \(39%\) starts at R695 800.00, R125 800.00 away/)).toBeInTheDocument();
    expect(container.querySelector('.hustle-band')).not.toBeNull();
    expect(container.querySelector('.other-income-line')).not.toBeNull();
    expect(container.querySelectorAll('[style]')).toHaveLength(0);
  });

  it('says there is no tax yet below the threshold', () => {
    render(
      <TaxBracketChart
        brackets={BRACKETS_2027}
        otherIncome={0}
        totalIncome={60000}
        threshold={99000}
        nextBracket={{ from: 245100, rate: 0.26, amountToGo: 185100 }}
        taxYearLabel="2026/27"
      />,
    );

    expect(screen.getByText(/below the R99 000.00 tax threshold, so there is no tax on it yet/)).toBeInTheDocument();
  });
});

describe('chart scales', () => {
  it('picks round gridline steps and scale ends', () => {
    expect(niceStep(9340)).toBe(10000);
    expect(niceStep(23000)).toBe(25000);
    expect(niceTicks(35000)).toEqual([0, 10000, 20000, 30000, 40000]);
    expect(niceTicks(0)).toEqual([0, 0.25]);
    expect(niceCeiling(413748)).toBe(500000);
  });
});
