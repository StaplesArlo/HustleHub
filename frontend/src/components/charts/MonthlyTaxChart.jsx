import { useId, useRef } from 'react';
import { formatMonth, formatMonthShort, formatRand, formatRandShort } from '../../utils/format.js';
import { niceTicks } from './chartScale.js';
import useChartWidth from './useChartWidth.js';

// Each month of the tax year as a bar: the part to put aside for tax at the bottom, the part the
// freelancer keeps on top. Plain SVG with the colours in dashboard.css, so the CSP has nothing to
// block and there's no chart library to add.

const HEIGHT = 240;
const LEFT = 48; // room for the amounts on the left
const RIGHT = 8;
const TOP = 12;
const BOTTOM = 28; // room for the month names
const PLOT_HEIGHT = HEIGHT - TOP - BOTTOM;
const MIN_WIDTH = 280;

function monthTitle(month) {
  if (month.isFuture) return `${formatMonth(month.month)}: still to come`;
  return `${formatMonth(month.month)}: earned ${formatRand(month.earned)}, ${formatRand(
    month.estimatedTax,
  )} of it to put aside for tax`;
}

export default function MonthlyTaxChart({ months, taxYearLabel }) {
  const id = useId();
  const figureRef = useRef(null);
  const measured = useChartWidth(figureRef);
  const width = Math.max(MIN_WIDTH, measured);

  const highest = months.reduce((best, month) => (month.earned > best.earned ? month : best), months[0]);
  const ticks = niceTicks(highest.earned);
  const scaleTop = ticks[ticks.length - 1];
  const y = (value) => TOP + PLOT_HEIGHT - (value / scaleTop) * PLOT_HEIGHT;
  const band = (width - LEFT - RIGHT) / months.length;
  const barWidth = Math.min(32, band * 0.6);
  // On a phone the month names don't all fit, so only every second one is shown
  const labelEvery = band < 30 ? 2 : 1;
  const description =
    highest.earned > 0
      ? `Highest month: ${formatMonth(highest.month)}, with ${formatRand(highest.earned)} earned.`
      : 'No paid bookings yet this tax year.';

  return (
    <figure className="chart" ref={figureRef}>
      <svg
        className="chart-svg"
        viewBox={`0 0 ${width} ${HEIGHT}`}
        role="img"
        aria-labelledby={`${id}-title`}
        aria-describedby={`${id}-desc`}
      >
        <title id={`${id}-title`}>
          {`Income per month in the ${taxYearLabel} tax year, with the part to put aside for tax`}
        </title>
        <desc id={`${id}-desc`}>{description}</desc>

        {ticks.map((tick) => (
          <g key={tick}>
            <line className="chart-grid" x1={LEFT} x2={width - RIGHT} y1={y(tick)} y2={y(tick)} />
            <text className="chart-axis-label" x={LEFT - 8} y={y(tick) + 4} textAnchor="end">
              {formatRandShort(tick)}
            </text>
          </g>
        ))}

        {months.map((month, index) => {
          const x = LEFT + index * band + (band - barWidth) / 2;
          const taxTop = y(month.estimatedTax);
          return (
            <g key={month.month} className={month.isFuture ? 'chart-month chart-month-future' : 'chart-month'}>
              <title>{monthTitle(month)}</title>
              {month.earned > 0 && (
                <>
                  <rect
                    className="bar-keep"
                    x={x}
                    y={y(month.earned)}
                    width={barWidth}
                    height={Math.max(0, taxTop - y(month.earned))}
                  />
                  <rect className="bar-tax" x={x} y={taxTop} width={barWidth} height={Math.max(0, y(0) - taxTop)} />
                </>
              )}
              {index % labelEvery === 0 && (
                <text className="chart-axis-label" x={x + barWidth / 2} y={HEIGHT - BOTTOM + 18} textAnchor="middle">
                  {formatMonthShort(month.month)}
                </text>
              )}
            </g>
          );
        })}

        <line className="chart-baseline" x1={LEFT} x2={width - RIGHT} y1={y(0)} y2={y(0)} />
      </svg>
      <figcaption className="chart-legend">
        <span className="legend-item">
          <svg width="12" height="12" aria-hidden="true" focusable="false">
            <rect className="bar-tax" width="12" height="12" />
          </svg>
          Put aside for tax
        </span>
        <span className="legend-item">
          <svg width="12" height="12" aria-hidden="true" focusable="false">
            <rect className="bar-keep" width="12" height="12" />
          </svg>
          Yours to keep
        </span>
        <span className="muted">Greyed-out months are still to come.</span>
      </figcaption>
    </figure>
  );
}
