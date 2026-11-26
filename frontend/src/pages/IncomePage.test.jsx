import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { demoTax, demoTaxWithSalary, lowIncomeTax, noIncomeTax } from '../test/taxFixtures.js';
import { mockApi, renderApp, signInAs, users } from '../test/testUtils.jsx';

const summary = {
  currency: 'ZAR',
  totalEarned: 13350,
  paidBookings: 3,
  byGig: [
    { gigId: 'g1', title: 'Logo design', total: 12500, count: 2 },
    { gigId: 'g2', title: 'CV review', total: 850, count: 1 },
  ],
  byMonth: [
    { month: '2026-09', total: 6250, count: 1 },
    { month: '2026-10', total: 7100, count: 2 },
  ],
};

const ok = (data) => ({ status: 200, body: { success: true, data } });
const SUMMARY = 'GET /api/v1/income/summary';
const TAX = 'GET /api/v1/income/tax';

// The two sections of the page, found by their headings
const taxSection = () => screen.getByRole('region', { name: /Tax estimate/ });
const incomeSection = () => screen.getByRole('region', { name: 'All your income' });

describe('income and tax dashboard', () => {
  it('shows the tax estimate for the current tax year', async () => {
    mockApi({ ...signInAs(users.freelancer), [SUMMARY]: ok(summary), [TAX]: ok(demoTax) });
    renderApp('/freelancer/income');

    expect(await screen.findByRole('heading', { name: 'Tax estimate for 2026/27' })).toBeInTheDocument();
    const section = taxSection();
    expect(within(section).getByText('R270 000.00')).toBeInTheDocument(); // projected for the year
    expect(within(section).getByText('R32 772.00')).toBeInTheDocument(); // tax for the year
    expect(within(section).getByText('Put aside from every R100').closest('.stat')).toHaveTextContent('R12.14');
    expect(within(section).getByText(/R21 848.00 on what you've earned so far/)).toBeInTheDocument();
    expect(within(section).getByText('26%', { selector: 'strong' })).toBeInTheDocument(); // rate on the next Rand
    expect(within(section).getByText('26 Feb 2027')).toBeInTheDocument(); // next provisional payment
    expect(within(section).getByRole('heading', { name: 'VAT registration' }).closest('.tax-note')).toHaveTextContent(
      /R180 000.00 of the R2 300 000.00 at which registering for VAT becomes compulsory \(7.8%\)/,
    );
    expect(within(section).getByRole('link', { name: 'Provisional tax' })).toHaveAttribute(
      'href',
      'https://www.sars.gov.za/types-of-tax/provisional-tax/',
    );
  });

  it('works the estimate out again with other income and an age band', async () => {
    const fetchMock = mockApi({
      ...signInAs(users.freelancer),
      [SUMMARY]: ok(summary),
      [TAX]: ok(demoTax),
      [`${TAX}?otherIncome=300000&ageBand=65to74`]: ok(demoTaxWithSalary),
    });
    const user = userEvent.setup();
    renderApp('/freelancer/income');
    await screen.findByText('R32 772.00');

    await user.type(screen.getByLabelText('Other taxable income this tax year (R)'), '300 000');
    await user.selectOptions(screen.getByLabelText('Your age on the last day of the tax year'), '65to74');
    await user.click(screen.getByRole('button', { name: 'Recalculate' }));

    expect(await screen.findByText('R81 535.00')).toBeInTheDocument();
    expect(screen.getByText('Put aside from every R100').closest('.stat')).toHaveTextContent('R30.20');
    const calls = fetchMock.mock.calls.map(([url, options]) => `${options.method} ${url}`);
    expect(calls).toContain(`${TAX}?otherIncome=300000&ageBand=65to74`);
  });

  it('refuses other income that is not a whole number of Rands, without calling the API', async () => {
    const fetchMock = mockApi({ ...signInAs(users.freelancer), [SUMMARY]: ok(summary), [TAX]: ok(demoTax) });
    const user = userEvent.setup();
    renderApp('/freelancer/income');
    await screen.findByText('R32 772.00');

    const input = screen.getByLabelText('Other taxable income this tax year (R)');
    await user.type(input, 'R12,500.50');
    await user.click(screen.getByRole('button', { name: 'Recalculate' }));

    expect(screen.getByText(/Enter a whole number of Rands/)).toBeInTheDocument();
    expect(input).toHaveAttribute('aria-invalid', 'true');
    // The hint and the error are both read out with the field
    expect(input).toHaveAccessibleDescription(/salary or anything else .* Enter a whole number of Rands/);
    const taxCalls = fetchMock.mock.calls.filter(([url]) => url.startsWith('/api/v1/income/tax'));
    expect(taxCalls).toHaveLength(1); // only the first load
  });

  it('says so when the income is below the tax threshold', async () => {
    mockApi({ ...signInAs(users.freelancer), [SUMMARY]: ok(summary), [TAX]: ok(lowIncomeTax) });
    renderApp('/freelancer/income');

    expect(
      await screen.findByText(/below the R99 000.00 tax threshold, so there is nothing to put aside yet/),
    ).toBeInTheDocument();
    expect(within(taxSection()).getByText('Put aside from every R100').closest('.stat')).toHaveTextContent('R0.00');
  });

  it('draws both charts with names a screen reader can read out', async () => {
    mockApi({ ...signInAs(users.freelancer), [SUMMARY]: ok(summary), [TAX]: ok(demoTax) });
    renderApp('/freelancer/income');

    expect(
      await screen.findByRole('img', { name: /Income per month in the 2026\/27 tax year/ }),
    ).toBeInTheDocument();
    expect(screen.getByRole('img', { name: /Your income in the SARS 2026\/27 tax brackets/ })).toBeInTheDocument();
    expect(screen.getByText(/It spans the 18% and 26% brackets/)).toBeInTheDocument();
  });

  it('still shows the income tables if the tax estimate fails', async () => {
    mockApi({
      ...signInAs(users.freelancer),
      [SUMMARY]: ok(summary),
      [TAX]: { status: 500, body: { success: false, message: 'An unexpected error occurred.' } },
    });
    renderApp('/freelancer/income');

    expect(await screen.findByRole('alert')).toHaveTextContent('An unexpected error occurred.');
    const logoRow = await within(incomeSection()).findByRole('row', { name: /Logo design/ });
    expect(within(logoRow).getByText('R12 500.00')).toBeInTheDocument();
  });

  it('explains that there is no income yet instead of showing empty tables and charts', async () => {
    mockApi({
      ...signInAs(users.freelancer),
      [SUMMARY]: ok({ totalEarned: 0, paidBookings: 0, byGig: [], byMonth: [] }),
      [TAX]: ok(noIncomeTax),
    });
    renderApp('/freelancer/income');

    expect(await screen.findByText(/No income yet/)).toBeInTheDocument();
    expect(await screen.findByText('No paid bookings yet this tax year.')).toBeInTheDocument();
    expect(screen.queryByRole('img', { name: /Income per month/ })).not.toBeInTheDocument();
  });

  it('shows the all-time income per gig and per month', async () => {
    mockApi({ ...signInAs(users.freelancer), [SUMMARY]: ok(summary), [TAX]: ok(demoTax) });
    renderApp('/freelancer/income');

    const section = await screen.findByRole('region', { name: 'All your income' });
    expect(await within(section).findByText('R13 350.00')).toBeInTheDocument();
    expect(within(section).getByRole('row', { name: /Oct 2026/ })).toHaveTextContent('R7 100.00');
  });

  it('shows the server message if the income summary cannot be loaded', async () => {
    mockApi({
      ...signInAs(users.freelancer),
      [SUMMARY]: { status: 500, body: { success: false, message: 'An unexpected error occurred.' } },
      [TAX]: ok(demoTax),
    });
    renderApp('/freelancer/income');

    expect(await within(await screen.findByRole('region', { name: 'All your income' })).findByRole('alert')).toHaveTextContent(
      'An unexpected error occurred.',
    );
  });
});
