import { describe, it, expect } from 'vitest';
import { combine, locationScore, temporalScore, attributeSimilarity, explain, WEIGHTS } from '../services/scoring.js';
import { haversineKm, approximate } from '../utils/geo.js';

describe('weights', () => {
  it('sum to 1 with the specified 40/30/20/10 split', () => {
    expect(WEIGHTS).toEqual({ image: 0.4, description: 0.3, location: 0.2, temporal: 0.1 });
    expect(Object.values(WEIGHTS).reduce((a, b) => a + b, 0)).toBeCloseTo(1);
  });
});

describe('combine', () => {
  it('computes the weighted sum when all factors exist', () => {
    const r = combine({ image: 1, description: 0.5, location: 0, temporal: 1 });
    expect(r.score).toBeCloseTo(0.4 + 0.15 + 0 + 0.1);
    expect(r.missing).toEqual([]);
  });
  it('renormalises available weights when information is missing', () => {
    const r = combine({ image: null, description: 1, location: 1, temporal: 1 });
    expect(r.score).toBe(1);
    expect(r.missing).toEqual(['image']);
    expect(Object.values(r.weightsUsed).reduce((a, b) => a + b, 0)).toBeCloseTo(1);
    expect(r.weightsUsed.description).toBeCloseTo(0.3 / 0.6);
  });
  it('returns 0 with no usable factors and clamps out-of-range inputs', () => {
    expect(combine({}).score).toBe(0);
    expect(combine({ image: 5, description: -3 }).score).toBeLessThanOrEqual(1);
  });
});

describe('location and time', () => {
  it('is 1 within 200m, decays, and is 0 beyond 50km', () => {
    expect(locationScore(0.1)).toBe(1);
    expect(locationScore(5)).toBeLessThan(locationScore(1));
    expect(locationScore(80)).toBe(0);
    expect(locationScore(null)).toBeNull();
  });
  it('rejects implausible ordering but tolerates same-day', () => {
    const lost = '2026-01-10T10:00:00Z';
    expect(temporalScore(lost, '2026-01-10T06:00:00Z')).toBe(0.8);
    expect(temporalScore(lost, '2026-01-05T10:00:00Z')).toBe(0.05);
    expect(temporalScore(lost, '2026-01-11T10:00:00Z')).toBeGreaterThan(temporalScore(lost, '2026-02-10T10:00:00Z'));
    expect(temporalScore(null, lost)).toBeNull();
  });
  it('haversine is sane and public coordinates are rounded', () => {
    expect(haversineKm([78.4867, 17.385], [78.4867, 17.385])).toBeCloseTo(0);
    expect(haversineKm([0, 0], [0, 1])).toBeCloseTo(111.19, 0);
    expect(approximate([78.448312, 17.437544])).toEqual([78.45, 17.44]);
  });
});

describe('attribute similarity and explanation', () => {
  it('ignores missing brand/material instead of penalising', () => {
    expect(attributeSimilarity({ category: 'wallet', colors: ['black'] }, { category: 'wallet', colors: ['black'] })).toBe(1);
    expect(attributeSimilarity({}, {})).toBeNull();
    expect(attributeSimilarity({ category: 'wallet', colors: ['black'] }, { category: 'keys', colors: ['red'] })).toBe(0);
  });
  it('always states that the score is not a probability', () => {
    const lines = explain({ image: 0.9, description: 0.2, location: 1, temporal: 0.5 }, { distanceKm: 0.3, imageSource: 'attributes', missing: [] });
    expect(lines.at(-1)).toMatch(/not a probability/);
    expect(lines.join(' ')).toMatch(/strong/);
  });
});
