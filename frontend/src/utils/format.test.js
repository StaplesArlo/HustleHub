import { describe, expect, it } from 'vitest';
import {
  formatDate,
  formatMonth,
  formatMonthShort,
  formatPercent,
  formatRand,
  formatRandShort,
} from './format.js';

describe('display helpers', () => {
  it('shows whole Rands with cents and a non-breaking space between thousands', () => {
    expect(formatRand(850)).toBe('R850.00');
    expect(formatRand(12345)).toBe('R12\u00a0345.00');
    expect(formatRand(1250000)).toBe('R1\u00a0250\u00a0000.00');
  });

  it('shows R0.00 instead of crashing when the amount is missing', () => {
    expect(formatRand(undefined)).toBe('R0.00');
    expect(formatRand('not a number')).toBe('R0.00');
  });

  it('shortens amounts for chart axes', () => {
    expect(formatRandShort(0)).toBe('R0');
    expect(formatRandShort(850)).toBe('R850');
    expect(formatRandShort(12500)).toBe('R12.5k');
    expect(formatRandShort(250000)).toBe('R250k');
    expect(formatRandShort(1878600)).toBe('R1.9m');
    expect(formatRandShort(undefined)).toBe('R0');
  });

  it('shows rates as percentages with at most one decimal', () => {
    expect(formatPercent(0.26)).toBe('26%');
    expect(formatPercent(0.1214)).toBe('12.1%');
    expect(formatPercent(0)).toBe('0%');
    expect(formatPercent(null)).toBe('0%');
  });

  it('turns a YYYY-MM month into a readable month', () => {
    expect(formatMonth('2026-10')).toBe('Oct 2026');
    expect(formatMonth('2026-09')).toBe('Sep 2026');
    expect(formatMonthShort('2027-02')).toBe('Feb');
  });

  it('shows dates the same way in every browser', () => {
    expect(formatDate('2026-09-28T12:00:00.000Z')).toBe('28 Sep 2026');
    expect(formatDate('not a date')).toBe('');
  });

  it('shows a plain date as that date, whatever the computer\'s time zone', () => {
    expect(formatDate('2027-02-26')).toBe('26 Feb 2027');
  });
});
