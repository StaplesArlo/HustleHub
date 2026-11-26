import { useId, useRef } from 'react';
import { formatPercent, formatRand, formatRandShort } from '../../utils/format.js';
import { niceCeiling } from './chartScale.js';
import useChartWidth from './useChartWidth.js';

// The SARS brackets drawn to scale (darker = higher rate), with the HustleHub+ income as a band
// above them. The band starts where the other income ends, which is why side income is taxed at
// the rate the salary has already reached. Dashed line: the tax threshold.

const HEIGHT = 128;
const LEFT = 12;
const RIGHT = 12;
const BAND_Y = 30; // the HustleHub+ band
const BAR_Y = 46; // the brackets
const BAR_HEIGHT = 32;
const AXIS_Y = 104;
const LABEL_HALF_WIDTH = 75; // about half of "Your HustleHub+ income" at 12px
const MIN_WIDTH = 280;

function joinRates(rates) {
  if (rates.length <= 1) return rates.join('');
  return `${rates.slice(0, -1).join(', ')} and ${rates[rates.length - 1]}`;
}

// The chart in words, shown under it and read out by screen readers
function describeBrackets({ brackets, otherIncome, totalIncome, threshold, nextBracket }) {
  const hustle = totalIncome - otherIncome;
  if (hustle <= 0) return 'No HustleHub+ income yet this tax year.';
  if (totalIncome <= threshold) {
    return `Your projected income of ${formatRand(totalIncome)} for the year is below the ${formatRand(
      threshold,
    )} tax threshold, so there is no tax on it yet.`;
  }
  const rates = brackets
    .filter((bracket) => bracket.from < totalIncome && (bracket.to === null || bracket.to > otherIncome))
    .map((bracket) => formatPercent(bracket.rate));
  const start =
    otherIncome > 0
      ? `HustleHub+ adds ${formatRand(hustle)} on top of ${formatRand(otherIncome)} of other income, taking your total to ${formatRand(totalIncome)}.`
      : `Your projected HustleHub+ income for the year is ${formatRand(totalIncome)}.`;
  const slice = rates.length === 1 ? `All of it falls in the ${rates[0]} bracket.` : `It spans the ${joinRates(rates)} brackets.`;
  const next = nextBracket
    ? ` The next bracket (${formatPercent(nextBracket.rate)}) starts at ${formatRand(nextBracket.from)}, ${formatRand(
        nextBracket.amountToGo,
      )} away.`
    : '';
  return `${start} ${slice}${next}`;
}

export default function TaxBracketChart({ brackets, otherIncome, totalIncome, threshold, nextBracket, taxYearLabel }) {
  const id = useId();
  const figureRef = useRef(null);
  const measured = useChartWidth(figureRef);
  const width = Math.max(MIN_WIDTH, measured);
  const plotWidth = width - LEFT - RIGHT;

  const end = niceCeiling(Math.max(totalIncome * 1.25, (nextBracket ? nextBracket.from : totalIncome) * 1.08, 300000));
  const x = (value) => LEFT + (Math.min(Math.max(value, 0), end) / end) * plotWidth;
  const visible = brackets.filter((bracket) => bracket.from < end);
  const ticks = [0, end / 4, end / 2, (end * 3) / 4, end];
  const description = describeBrackets({ brackets, otherIncome, totalIncome, threshold, nextBracket });

  // Centre the band's label over the band without letting it run off either side
  const bandStart = x(otherIncome);
  const bandEnd = x(totalIncome);
  const middle = (bandStart + bandEnd) / 2;
  let labelX = middle;
  let labelAnchor = 'middle';
  if (middle - LABEL_HALF_WIDTH < LEFT) {
    labelX = LEFT;
    labelAnchor = 'start';
  } else if (middle + LABEL_HALF_WIDTH > width - RIGHT) {
    labelX = width - RIGHT;
    labelAnchor = 'end';
  }

  return (
    <figure className="chart" ref={figureRef}>
      <svg
        className="chart-svg"
        viewBox={`0 0 ${width} ${HEIGHT}`}
        role="img"
        aria-labelledby={`${id}-title`}
        aria-describedby={`${id}-caption`}
      >
        <title id={`${id}-title`}>{`Your income in the SARS ${taxYearLabel} tax brackets`}</title>

        {totalIncome > otherIncome && (
          <g>
            <rect className="hustle-band" x={bandStart} y={BAND_Y} width={Math.max(2, bandEnd - bandStart)} height={10} />
            <text className="hustle-label" x={labelX} y={BAND_Y - 8} textAnchor={labelAnchor}>
              Your HustleHub+ income
            </text>
          </g>
        )}

        {visible.map((bracket, index) => {
          const x1 = x(bracket.from);
          const x2 = x(bracket.to === null ? end : bracket.to);
          // The first label goes right of the threshold line so the two never overlap
          const labelStart = index === 0 ? Math.max(x1, x(threshold)) : x1;
          return (
            <g key={bracket.from}>
              <title>{`${formatPercent(bracket.rate)} on income from ${formatRand(bracket.from)}${
                bracket.to === null ? ' upwards' : ` to ${formatRand(bracket.to)}`
              }`}</title>
              <rect className={`bracket bracket-${index}`} x={x1} y={BAR_Y} width={x2 - x1} height={BAR_HEIGHT} />
              {x2 - labelStart > 36 && (
                <text
                  className={index >= 6 ? 'bracket-label bracket-label-light' : 'bracket-label'}
                  x={(labelStart + x2) / 2}
                  y={BAR_Y + BAR_HEIGHT / 2 + 4}
                  textAnchor="middle"
                >
                  {formatPercent(bracket.rate)}
                </text>
              )}
            </g>
          );
        })}

        <line className="threshold-line" x1={x(threshold)} x2={x(threshold)} y1={BAR_Y - 4} y2={BAR_Y + BAR_HEIGHT + 4} />
        {otherIncome > 0 && (
          <g>
            <line className="other-income-line" x1={bandStart} x2={bandStart} y1={BAND_Y - 2} y2={BAR_Y - 2} />
            <line
              className="other-income-line"
              x1={bandStart}
              x2={bandStart}
              y1={BAR_Y + BAR_HEIGHT + 2}
              y2={BAR_Y + BAR_HEIGHT + 10}
            />
          </g>
        )}

        {ticks.map((tick, index) => (
          <text
            key={tick}
            className="chart-axis-label"
            x={x(tick)}
            y={AXIS_Y}
            textAnchor={index === 0 ? 'start' : index === ticks.length - 1 ? 'end' : 'middle'}
          >
            {formatRandShort(tick)}
          </text>
        ))}
      </svg>
      <figcaption>
        <span id={`${id}-caption`}>{description}</span>{' '}
        <span className="muted">
          Dashed line: no tax below {formatRand(threshold)}
          {otherIncome > 0 ? '. Solid marks: where your other income ends.' : '.'}
        </span>
      </figcaption>
    </figure>
  );
}
