/**
 * Qualitative physics of the particle model behind the week-4 junction animation (seeded, reproducible).
 * The model is a teaching toy in reduced units; these tests make sure it shows what lecture 4 says:
 * a depletion region with a field pointing n → p forms by itself, no net current flows at 0 V,
 * forward bias gives a large current and a narrower region, reverse bias a small current and a wider region.
 */
import { describe, expect, it } from 'vitest';
import { JunctionSim, SIM } from './junctionSim';

const run = (s: JunctionSim, seconds: number) => {
  const c0 = s.contactEvents;
  const t0 = s.t;
  const n = Math.round(seconds / SIM.dt);
  for (let i = 0; i < n; i++) s.step();
  return (s.contactEvents - c0) / (s.t - t0); // net conventional current p → n, carriers per second
};

describe('junction particle model', () => {
  const s = new JunctionSim({ NA: 140, ND: 140, Va: 0 }, 11);
  run(s, 20);
  const W = (x: JunctionSim) => {
    const e = x.depletionEdges();
    return e.right - e.left;
  };
  const W0 = W(s);
  it('forms a depletion region around the junction with a field pointing from n to p', () => {
    const e = s.depletionEdges();
    expect(e.left).toBeLessThan(0.5);
    expect(e.right).toBeGreaterThan(0.5);
    expect(W0).toBeGreaterThan(0.08);
    expect(s.fieldAvg[SIM.bins / 2]).toBeLessThan(-10); // negative = pointing to −x (towards p)
    expect(s.drop).toBeGreaterThan(3); // n side at higher potential: a built-in voltage
  });
  it('carries (almost) no net current at 0 V', () => {
    expect(Math.abs(run(s, 60))).toBeLessThan(1.2);
  });
  it('forward bias: large current, narrower depletion region', () => {
    const f = new JunctionSim({ NA: 140, ND: 140, Va: 0 }, 12);
    run(f, 20);
    f.setParams({ Va: 4 });
    run(f, 10);
    expect(run(f, 40)).toBeGreaterThan(2.5);
    expect(W(f)).toBeLessThan(W0);
  });
  it('reverse bias: small (negative) current, wider depletion region', () => {
    const r = new JunctionSim({ NA: 140, ND: 140, Va: 0 }, 13);
    run(r, 20);
    r.setParams({ Va: -4 });
    run(r, 10);
    const I = run(r, 40);
    expect(I).toBeLessThan(0.5);
    expect(I).toBeGreaterThan(-2.5);
    expect(W(r)).toBeGreaterThan(W0);
  });
  it('asymmetric doping puts the depletion region mainly in the lightly doped side', () => {
    const a = new JunctionSim({ NA: 140, ND: 350, Va: 0 }, 14);
    run(a, 25);
    const e = a.depletionEdges();
    expect(0.5 - e.left).toBeGreaterThan(2 * (e.right - 0.5));
  });
});
