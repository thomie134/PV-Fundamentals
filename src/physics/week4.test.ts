/**
 * Week 4 physics (p-n junction in the dark), checked against lecture 4 slide 43 and the book example on
 * p. 93–94 (both are book ex. 8.1 with official numbers). Instruction 4 (ex. 8.1, 8.7) has no answer book yet;
 * the 8.7 checks reproduce the official answers of the identical parts of ex. 6.14/6.15 and 7.6(h)-style problems.
 */
import { describe, expect, it } from 'vitest';
import {
  balanceVoltage,
  builtInFromBands,
  builtInVoltage,
  depletionSides,
  depletionWidth,
  edgeMinority,
  junctionBands,
  junctionProfiles,
  maxField,
  maxFieldFromW,
  minorityProfile,
  saturationCurrent,
  shockley,
  shockleyVoltage,
  vT,
} from './junction';
import { intrinsicDensity } from './semiconductor';
import { diffusionCurrentN, driftCurrent, einsteinD, diffusionLength, excessDecay } from './transport';

const rel = (a: number, b: number) => Math.abs(a - b) / Math.abs(b);
const NA = 1e16;
const ND = 1e18;
const ni = 1.5e10;

describe('book ex. 8.1 = lecture 4 slide 43 = book example p. 93–94', () => {
  it('minority densities 2.25e4 (p side) and 2.25e2 cm⁻³ (n side)', () => {
    expect((ni * ni) / NA).toBeCloseTo(2.25e4, -1);
    expect((ni * ni) / ND).toBeCloseTo(225, 3);
  });
  it('V_bi = 0.81 V', () => {
    expect(builtInVoltage(NA, ND, ni)).toBeCloseTo(0.81, 2);
  });
  it('W = 0.325 µm (book) ≈ 0.33 µm (slide 43)', () => {
    expect(rel(depletionWidth(0.81, NA, ND), 3.25e-5)).toBeLessThan(0.005);
  });
  it('ξ_max = 4.99e4 V/cm (slide 43), ≈ 5e4 (book); both formulas agree', () => {
    const Vbi = builtInVoltage(NA, ND, ni);
    const { W } = depletionSides(Vbi, NA, ND);
    expect(rel(maxField(Vbi, NA, ND), 4.99e4)).toBeLessThan(0.005);
    expect(rel(maxFieldFromW(W, NA, ND), maxField(Vbi, NA, ND))).toBeLessThan(1e-9);
  });
  it('N_A l_p = N_D l_n and l_p + l_n = W', () => {
    const s = depletionSides(0.81, NA, ND);
    expect(rel(NA * s.lp, ND * s.ln)).toBeLessThan(1e-12);
    expect(rel(s.lp + s.ln, s.W)).toBeLessThan(1e-12);
  });
  it('book example: E_F − E_C = −0.09 eV (n side) and −0.90 eV (p side)', () => {
    const { E1 } = builtInFromBands(NA, ND);
    expect(-E1).toBeCloseTo(-0.09, 2);
    expect(-vT() * Math.log(3.22e19 / 2.25e4)).toBeCloseTo(-0.9, 2);
  });
});

describe('depletion-region profiles (lecture slides 39–42)', () => {
  const Vbi = 0.81;
  const P = junctionProfiles(Vbi, NA, ND);
  it('ψ runs from 0 at −l_p to V_bi at l_n and is continuous at 0', () => {
    expect(P.psi(-P.lp)).toBeCloseTo(0, 12);
    expect(P.psi(P.ln)).toBeCloseTo(Vbi, 12);
    expect(P.psi(-1e-12)).toBeCloseTo(P.psi(1e-12), 6);
  });
  it('field is continuous at 0, zero at both edges, |ξ(0)| = ξ_max', () => {
    expect(rel(-P.field(-1e-14), maxField(Vbi, NA, ND))).toBeLessThan(1e-4);
    expect(rel(-P.field(1e-14), maxField(Vbi, NA, ND))).toBeLessThan(1e-4);
    expect(P.field(-P.lp)).toBe(0);
    expect(P.field(P.ln)).toBe(0);
  });
  it('area under |ξ| equals V_bi (triangle: ξ_max W / 2)', () => {
    expect(rel((maxField(Vbi, NA, ND) * P.W) / 2, Vbi)).toBeLessThan(1e-9);
  });
});

describe('V_bi from the bands (eq. 8.15) equals eq. 8.16 with sheet n_i', () => {
  it('both give 0.836 V for 1e16 / 1e18 with E_G = 1.12 eV', () => {
    expect(rel(builtInFromBands(NA, ND).Vbi, builtInVoltage(NA, ND, intrinsicDensity()))).toBeLessThan(1e-9);
  });
  it('band profile: E_Fn sits qV_a above E_Fp, E_C(n side) − E_Fn = E1', () => {
    const b = junctionBands(0.4, NA, ND);
    expect(b.EFn).toBe(0.4);
    expect(b.Ec(1e-3) - b.EFn).toBeCloseTo(b.E1, 9);
    expect(b.Ec(-1e-3) - b.Ev(-1e-3)).toBeCloseTo(1.12, 9);
  });
});

describe('bias and the Shockley equation (slides 73–77, eqs. 8.23, 8.25, B.1, B.8)', () => {
  it('forward bias narrows, reverse bias widens the depletion region (W ∝ √(V_bi − V_a))', () => {
    const W0 = depletionWidth(0.81, NA, ND);
    expect(depletionWidth(0.81 - 0.5, NA, ND)).toBeLessThan(W0);
    expect(rel(depletionWidth(0.81 + 2.43, NA, ND), 2 * W0)).toBeLessThan(1e-9);
  });
  it('J(0) = 0, J → −J_0 in reverse, 60 mV per decade in forward bias', () => {
    expect(shockley(0, 1e-12)).toBe(0);
    expect(rel(shockley(-1, 1e-12), -1e-12)).toBeLessThan(1e-12);
    expect(rel(shockley(0.6 + vT() * Math.log(10), 1e-12) / shockley(0.6, 1e-12), 10)).toBeLessThan(1e-6);
  });
  it('shockleyVoltage inverts shockley', () => {
    expect(rel(shockleyVoltage(shockley(0.62, 3e-13), 3e-13), 0.62)).toBeLessThan(1e-12);
  });
  it('law of the junction and profile: n_p(a) = n_p0 e^{qV/kT}, decaying to n_p0 over L', () => {
    const np0 = (ni * ni) / NA;
    expect(minorityProfile(np0, 0.5, 0, 1e-2)).toBeCloseTo(edgeMinority(np0, 0.5), -2);
    expect(rel(minorityProfile(np0, 0.5, 1, 1e-2), np0)).toBeLessThan(1e-9);
  });
  it('book ex. 8.6 (self-derived): J_0 ≈ 1.0e-13 A/cm² with sheet n_i, dominated by the lightly doped p side', () => {
    const ni6 = intrinsicDensity();
    const J0 = saturationCurrent(ni6, 18, diffusionLength(18, 150e-6), 5e16, 6, diffusionLength(6, 70e-6), 9e18);
    expect(rel(J0, 1.006e-13)).toBeLessThan(0.005);
  });
});

describe('instruction 4, book ex. 8.7 (self-derived; parts c, d, f repeat official answers of 6.14/6.15)', () => {
  it('(c) |J| = 749 A/cm² as in official ex. 6.14', () => {
    expect(rel(Math.abs(diffusionCurrentN(36, -(2.7e16 - 1e15) / 2e-4)), 749)).toBeLessThan(0.005);
  });
  it('(d) uniform-field reading: 3468 V/cm × 2 µm = 0.69 V; local balance: (D/μ) ln 27 = 0.088 V', () => {
    const J = diffusionCurrentN(36, (2.7e16 - 1e15) / 2e-4);
    expect(rel((J / driftCurrent(1e15, 0, 1350, 0, 1)) * 2e-4, 0.6936)).toBeLessThan(0.005);
    expect(balanceVoltage(2.7e16, 1e15, 36, 1350)).toBeCloseTo(0.0879, 4);
  });
  it('(e) L_n = √(μ k_BT/q · τ) = 56.8 µm', () => {
    expect(diffusionLength(einsteinD(1250), 1e-6) * 1e4).toBeCloseTo(56.8, 1);
  });
  it('(f) N_A = 120/(q · 480 · 20) = 7.8e16 cm⁻³', () => {
    expect(rel(120 / driftCurrent(0, 1, 0, 480, 20), 7.8e16)).toBeLessThan(0.005);
  });
  it('(g)(h) Δn(4 µs) = 6.70e14 cm⁻³, R = 6.70e19 cm⁻³s⁻¹', () => {
    expect(rel(excessDecay(1e15, 4e-6, 1e-5), 6.703e14)).toBeLessThan(0.001);
    expect(rel(excessDecay(1e15, 4e-6, 1e-5) / 1e-5, 6.703e19)).toBeLessThan(0.001);
  });
});
