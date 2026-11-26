import { useEffect, useState } from 'react';
import { api } from '../api/client.js';
import Alert from '../components/Alert.jsx';
import FormField from '../components/FormField.jsx';
import Spinner from '../components/Spinner.jsx';
import MonthlyTaxChart from '../components/charts/MonthlyTaxChart.jsx';
import TaxBracketChart from '../components/charts/TaxBracketChart.jsx';
import { formatDate, formatMonth, formatPercent, formatRand } from '../utils/format.js';
import '../styles/dashboard.css';

// Freelancer's income and tax page. The tax estimate comes from GET /api/v1/income/tax (the maths
// is in backend/utils/taxCalculator.js) and the tables underneath from GET /api/v1/income/summary.

const AGE_BANDS = [
  { value: 'under65', label: 'Under 65' },
  { value: '65to74', label: '65 to 74' },
  { value: '75plus', label: '75 or older' },
];

// Same limit as validation/taxValidation.js on the server
const MAX_OTHER_INCOME = 100000000;

// Leave out the query when it's just the server's defaults
function taxPath({ otherIncome, ageBand }) {
  if (otherIncome === 0 && ageBand === 'under65') return '/income/tax';
  const params = new URLSearchParams({ otherIncome: String(otherIncome), ageBand });
  return `/income/tax?${params.toString()}`;
}

// "300 000" or "300000" -> 300000, empty -> 0, anything else -> null
function parseRands(text) {
  const cleaned = text.replace(/\s/g, '');
  if (cleaned === '') return 0;
  if (!/^\d+$/.test(cleaned)) return null;
  const value = Number(cleaned);
  return value <= MAX_OTHER_INCOME ? value : null;
}

export default function IncomePage() {
  const [summary, setSummary] = useState(null);
  const [summaryError, setSummaryError] = useState('');
  const [tax, setTax] = useState(null);
  const [taxError, setTaxError] = useState('');
  const [loadingTax, setLoadingTax] = useState(true);
  const [otherIncomeText, setOtherIncomeText] = useState('');
  const [ageBand, setAgeBand] = useState('under65');
  const [inputError, setInputError] = useState('');
  // Inputs the shown estimate was worked out with. Setting this fetches a new estimate.
  const [applied, setApplied] = useState({ otherIncome: 0, ageBand: 'under65' });

  useEffect(() => {
    let active = true; // ignore a late reply if the user has already left the page
    api
      .get('/income/summary')
      .then((data) => {
        if (active) setSummary(data);
      })
      .catch((err) => {
        if (active) setSummaryError(err.message);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    setLoadingTax(true);
    api
      .get(taxPath(applied))
      .then((data) => {
        if (!active) return;
        setTax(data);
        setTaxError('');
      })
      .catch((err) => {
        if (active) setTaxError(err.message);
      })
      .finally(() => {
        if (active) setLoadingTax(false);
      });
    return () => {
      active = false;
    };
  }, [applied]);

  const handleSubmit = (event) => {
    event.preventDefault();
    const otherIncome = parseRands(otherIncomeText);
    if (otherIncome === null) {
      setInputError('Enter a whole number of Rands, for example 300000 (no cents, commas or R sign).');
      return;
    }
    setInputError('');
    setApplied({ otherIncome, ageBand });
  };

  return (
    <div className="page dashboard">
      <h1>Income and tax</h1>

      <section aria-labelledby="tax-heading">
        <h2 id="tax-heading">{tax ? `Tax estimate for ${tax.taxYear.label}` : 'Tax estimate'}</h2>
        {tax && (
          <p className="muted">
            SARS tax year {formatDate(tax.taxYear.startsOn)} to {formatDate(tax.taxYear.endsOn)}, worked out from your
            completed payments. Refunded bookings don&apos;t count.
          </p>
        )}

        <form className="tax-inputs" onSubmit={handleSubmit} noValidate>
          <div className="tax-inputs-fields">
            <FormField
              label="Other taxable income this tax year (R)"
              name="otherIncome"
              inputMode="numeric"
              autoComplete="off"
              placeholder="0"
              value={otherIncomeText}
              onChange={(event) => setOtherIncomeText(event.target.value)}
              hint="A salary or anything else you earn outside HustleHub+. Leave it empty if you have none. It isn't saved."
              error={inputError}
            />
            <FormField
              as="select"
              label="Your age on the last day of the tax year"
              name="ageBand"
              options={AGE_BANDS}
              value={ageBand}
              onChange={(event) => setAgeBand(event.target.value)}
            />
          </div>
          <button type="submit" className="btn" disabled={loadingTax}>
            {loadingTax && tax ? 'Recalculating...' : 'Recalculate'}
          </button>
        </form>

        <Alert>{taxError}</Alert>
        {!tax && !taxError && <Spinner label="Working out your tax estimate..." />}
        {tax && <TaxEstimate tax={tax} />}
      </section>

      <section aria-labelledby="income-heading">
        <h2 id="income-heading">All your income</h2>
        <Alert>{summaryError}</Alert>
        {!summaryError && !summary && <Spinner label="Loading your income..." />}
        {summary && <IncomeTables summary={summary} />}
      </section>
    </div>
  );
}

function Stat({ label, value, note, highlight = false }) {
  return (
    <div className={highlight ? 'stat stat-highlight' : 'stat'}>
      <span className="stat-label">{label}</span>
      <span className="stat-value">{value}</span>
      {note && <span className="stat-note">{note}</span>}
    </div>
  );
}

function TaxEstimate({ tax }) {
  const { estimate, taxYear, provisionalTax, vat, inputs } = tax;
  const months = String(Math.round(taxYear.monthsElapsed * 10) / 10);
  const pastMonths = tax.byMonth.filter((row) => !row.isFuture);

  return (
    <>
      {!taxYear.tablesAreForThisYear && (
        <Alert type="info">
          The SARS tables for this tax year haven&apos;t been added yet, so the {taxYear.tablesFor} tables are used for
          now.
        </Alert>
      )}

      <div className="stat-row tax-stats">
        <Stat
          label="Earned this tax year"
          value={formatRand(tax.earnedSoFar)}
          note={`${tax.paidBookings} paid booking${tax.paidBookings === 1 ? '' : 's'}`}
        />
        <Stat
          label="Projected for the year"
          value={formatRand(estimate.projectedAnnual)}
          note={`at this pace, ${months} of 12 months in`}
        />
        <Stat
          label="Estimated tax for the year"
          value={formatRand(estimate.taxForYear)}
          note="on your HustleHub+ income only"
          highlight
        />
        <Stat
          label="Put aside from every R100"
          value={formatRand(estimate.setAsidePer100)}
          note={`${formatRand(estimate.taxOnEarnedSoFar)} on what you've earned so far`}
        />
      </div>

      {estimate.belowThreshold && (
        <Alert type="info">
          Your projected income of {formatRand(estimate.totalTaxableIncome)} for the year is below the{' '}
          {formatRand(estimate.threshold)} tax threshold, so there is nothing to put aside yet.
        </Alert>
      )}

      <h3>Month by month</h3>
      {tax.paidBookings > 0 ? (
        <>
          <MonthlyTaxChart months={tax.byMonth} taxYearLabel={taxYear.label} />
          <details>
            <summary>Show the monthly figures as a table</summary>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th scope="col">Month</th>
                    <th scope="col">Paid bookings</th>
                    <th scope="col" className="amount">
                      Earned
                    </th>
                    <th scope="col" className="amount">
                      Put aside for tax
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {pastMonths.map((row) => (
                    <tr key={row.month}>
                      <td>{formatMonth(row.month)}</td>
                      <td>{row.count}</td>
                      <td className="amount">{formatRand(row.earned)}</td>
                      <td className="amount">{formatRand(row.estimatedTax)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </>
      ) : (
        <p className="muted">No paid bookings yet this tax year.</p>
      )}

      <h3>Your tax bracket</h3>
      {!estimate.belowThreshold && (
        <p className="marginal-rate">
          Each extra Rand you earn this tax year is taxed at <strong>{formatPercent(estimate.marginalRate)}</strong>.
        </p>
      )}
      <TaxBracketChart
        brackets={tax.brackets}
        otherIncome={inputs.otherIncome}
        totalIncome={estimate.totalTaxableIncome}
        threshold={estimate.threshold}
        nextBracket={estimate.nextBracket}
        taxYearLabel={taxYear.label}
      />

      <div className="tax-notes">
        <div className="tax-note">
          <h3>Provisional tax</h3>
          <p>
            Income that isn&apos;t a salary makes you a provisional taxpayer: SARS expects the tax in two payments during
            the year, not all at the end.
          </p>
          {provisionalTax.next ? (
            <p>
              Your next provisional tax payment is due on <strong>{formatDate(provisionalTax.next.due)}</strong>{' '}
              (period {provisionalTax.next.period}).
            </p>
          ) : (
            <p>Both payments for this tax year are past.</p>
          )}
        </div>
        <div className="tax-note">
          <h3>VAT registration</h3>
          <p>
            Turnover in the last 12 months: <strong>{formatRand(vat.turnoverLast12Months)}</strong> of the{' '}
            {formatRand(vat.threshold)} at which registering for VAT becomes compulsory (
            {formatPercent(vat.shareOfThreshold)}).
          </p>
          <svg
            className="progress"
            viewBox="0 0 100 12"
            preserveAspectRatio="none"
            role="img"
            aria-label={`${formatPercent(vat.shareOfThreshold)} of the VAT registration threshold`}
          >
            <rect className="progress-track" x="0" y="0" width="100" height="12" />
            <rect className="progress-fill" x="0" y="0" width={Math.min(100, vat.shareOfThreshold * 100)} height="12" />
          </svg>
          {vat.mustRegister && <Alert>Your turnover is above the threshold, so you must register for VAT with SARS.</Alert>}
        </div>
      </div>

      <details className="how-it-works">
        <summary>How this estimate is worked out</summary>
        <ol>
          <li>
            Your completed HustleHub+ payments since 1 March ({formatRand(tax.earnedSoFar)}) are divided by the {months}{' '}
            months that have passed and multiplied by 12: {formatRand(estimate.projectedAnnual)} for the year.
          </li>
          <li>
            SARS&apos;s {taxYear.tablesFor} tables give the tax on your other income plus that projection,{' '}
            {formatRand(estimate.totalTaxableIncome)}, after the {formatRand(estimate.rebate)} rebate for your age:{' '}
            {formatRand(estimate.taxWithHustle)}.
          </li>
          <li>
            The tax on your other income alone ({formatRand(estimate.taxWithoutHustle)}) is taken off. What is left,{' '}
            {formatRand(estimate.taxForYear)}, is the extra tax your HustleHub+ work adds.
          </li>
          <li>
            That is {formatPercent(estimate.setAsideRate)} of your projected HustleHub+ income, so put aside{' '}
            {formatRand(estimate.setAsidePer100)} of every R100 you are paid.
          </li>
        </ol>
        <p>
          Assumptions: you are a South African tax resident, no business expenses are deducted (they would lower the
          tax), no medical or retirement deductions are included, and you keep earning at the same pace. This is an
          estimate to plan with, not tax advice.
        </p>
        <p>
          SARS pages used (checked {formatDate(tax.sources.checkedOn)}):{' '}
          <a href={tax.sources.incomeTax} target="_blank" rel="noreferrer">
            Rates of tax for individuals
          </a>
          ,{' '}
          <a href={tax.sources.provisionalTax} target="_blank" rel="noreferrer">
            Provisional tax
          </a>{' '}
          and{' '}
          <a href={tax.sources.vat} target="_blank" rel="noreferrer">
            Register for VAT
          </a>
          .
        </p>
      </details>
    </>
  );
}

function IncomeTables({ summary }) {
  const byGig = summary.byGig ?? [];
  const byMonth = summary.byMonth ?? [];

  return (
    <>
      <div className="stat-row">
        <Stat label="Total earned" value={formatRand(summary.totalEarned)} />
        <Stat label="Paid bookings" value={summary.paidBookings ?? 0} />
      </div>

      <h3>By gig</h3>
      {byGig.length === 0 ? (
        <p className="muted">No income yet. Your earnings appear here once clients book your gigs.</p>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th scope="col">Gig</th>
                <th scope="col">Paid bookings</th>
                <th scope="col" className="amount">
                  Earned
                </th>
              </tr>
            </thead>
            <tbody>
              {byGig.map((row) => (
                <tr key={row.gigId}>
                  <td>{row.title}</td>
                  <td>{row.count}</td>
                  <td className="amount">{formatRand(row.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <h3>By month</h3>
      {byMonth.length === 0 ? (
        <p className="muted">No monthly figures yet.</p>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th scope="col">Month</th>
                <th scope="col">Paid bookings</th>
                <th scope="col" className="amount">
                  Earned
                </th>
              </tr>
            </thead>
            <tbody>
              {byMonth.map((row) => (
                <tr key={row.month}>
                  <td>{formatMonth(row.month)}</td>
                  <td>{row.count}</td>
                  <td className="amount">{formatRand(row.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
