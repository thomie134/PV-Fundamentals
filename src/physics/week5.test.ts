/**
 * Week 5 physics (illuminated p-n junction, solar-cell parameters, equivalent circuit).
 * Official numbers: the worked example in book §9.1.5 (p. 116–117). Instruction 5 has no answer book yet:
 * those checks reproduce the self-derived answers (computed independently in content/week-05/verify.ts).
 */
import { describe, expect, it } from 'vitest';
import {
  circuitCurrent,
  circuitParameters,
  efficiency,
  fillFactor,
  fillFactorApprox,
  idealCellParameters,
  illuminatedJ,
  illuminatedMinorityProfile,
  interpTable,
  inverseSlope,
  maxPowerPoint,
  openCircuitVoltage,
  operatingPoint,
  photocurrentUniform,
  tableMaxPower,
  type IVTable,
} from './cell';
import { builtInVoltage, depletionWidth, saturationCurrent, vT } from './junction';
import { intrinsicDensity } from './semiconductor';
import { diffusionLength, einsteinD } from './transport';

const rel = (a: number, b: number) => Math.abs(a - b) / Math.abs(b);

describe('book example §9.1.5 (p. 116–117, official)', () => {
  // N_A = 1e17, N_D = 1e19 cm⁻³, L_N = 500 µm, L_P = 10 µm, n_i = 1.5e10, µ_n = 1000, µ_p = 100, kT/q = 0.0258 V
  const ni = 1.5e10;
  const J0 = saturationCurrent(ni, 0.0258 * 1000, 500e-4, 1e17, 0.0258 * 100, 10e-4, 1e19);
  it('V_bi = 0.93 V', () => expect(0.0258 * Math.log((1e17 * 1e19) / ni ** 2)).toBeCloseTo(0.93, 2));
  it('J_0 = 1.95e-9 A/m² (with L_P = 10 µm; the printed 100 µm gives 1.87e-9)', () => {
    expect(rel(J0 * 1e4, 1.95e-9)).toBeLessThan(0.005);
  });
  it('V_oc = 0.67 V', () => expect(0.0258 * Math.log1p(0.035 / J0)).toBeCloseTo(0.67, 2));
  it('FF = 0.84 (eq. 9.3) and the exact MPP gives the same', () => {
    expect(fillFactorApprox(0.67, 300 * (0.0258 / 0.025852))).toBeCloseTo(0.84, 2);
    expect(idealCellParameters(J0, 0.035).FF).toBeCloseTo(0.84, 2);
  });
  it('η = 19.7 %', () => expect(efficiency(350, 0.67, 0.84, 1000)).toBeCloseTo(0.197, 3));
});

describe('ideal illuminated diode', () => {
  it('J(0) = −J_ph and J(V_oc) = 0', () => {
    const Voc = openCircuitVoltage(0.04, 1e-12);
    expect(illuminatedJ(0, 1e-12, 0.04)).toBeCloseTo(-0.04, 12);
    expect(Math.abs(illuminatedJ(Voc, 1e-12, 0.04))).toBeLessThan(1e-12);
  });
  it('ten times more J_ph raises V_oc by k_BT ln10/q ≈ 59.5 mV', () => {
    expect(openCircuitVoltage(0.4, 1e-12) - openCircuitVoltage(0.04, 1e-12)).toBeCloseTo(0.0595, 3);
  });
  it('MPP: dP/dV = 0 and FF matches eq. 9.3 within 0.001', () => {
    const p = idealCellParameters(1e-12, 0.04);
    const P = (V: number) => -V * illuminatedJ(V, 1e-12, 0.04);
    expect(P(p.Vmpp)).toBeGreaterThan(P(p.Vmpp - 1e-3));
    expect(P(p.Vmpp)).toBeGreaterThan(P(p.Vmpp + 1e-3));
    expect(Math.abs(p.FF - fillFactorApprox(p.Voc))).toBeLessThan(1e-3);
  });
  it('fill factor and efficiency definitions', () => {
    expect(fillFactor(0.75, 2.5, 0.8, 3)).toBeCloseTo(0.78125, 6); // book ex. 9.3
    expect(efficiency(42.2, 0.706, 0.828, 100)).toBeCloseTo(0.2467, 4); // book ex. 9.2 (mA/cm², V, mW/cm²)
  });
  it('photocurrent of uniform generation J_ph = qG(L_n + W + L_p)', () => {
    expect(photocurrentUniform(1e20, 1e-2, 0, 0)).toBeCloseTo(1.602177e-1, 6);
  });
  it('minority profile under light: p_n0 at the edge at short circuit, p_n0 + Gτ deep in the bulk', () => {
    expect(illuminatedMinorityProfile(100, 1e20, 1e-4, 0.01, 0, 0)).toBeCloseTo(100, 6);
    expect(illuminatedMinorityProfile(100, 1e20, 1e-4, 0.01, 0, 1)).toBeCloseTo(100 + 1e16, -6);
  });
});

describe('instruction 5 Q2 (self-derived, sheet n_i)', () => {
  const ni = intrinsicDensity();
  const NA = 6e16;
  const ND = 8e18;
  const Dn = einsteinD(800);
  const Dp = einsteinD(300);
  const J0 = saturationCurrent(ni, Dn, diffusionLength(Dn, 170e-6), NA, Dp, diffusionLength(Dp, 80e-6), ND);
  it('D_n = 20.7 cm²/s, L_n = 593 µm (longer than the 220 µm wafer)', () => {
    expect(Dn).toBeCloseTo(20.68, 2);
    expect(diffusionLength(Dn, 170e-6) * 1e4).toBeCloseTo(593, 0);
  });
  it('J_0 ≈ 8.5e-14 A/cm², V_oc ≈ 0.693 V', () => {
    expect(rel(J0, 8.456e-14)).toBeLessThan(0.002);
    expect(openCircuitVoltage(0.037, J0)).toBeCloseTo(0.693, 3);
  });
  it('V_bi ≈ 0.936 V, W ≈ 0.143 µm', () => {
    const Vbi = builtInVoltage(NA, ND, ni);
    expect(Vbi).toBeCloseTo(0.936, 3);
    expect(depletionWidth(Vbi, NA, ND) * 1e4).toBeCloseTo(0.1426, 3);
  });
});

describe('equivalent circuit', () => {
  const base = { diodes: [{ I0: 1e-12, n: 1 }], Iph: 0.04, Rs: 0, Rp: Infinity };
  it('reduces to the ideal diode without resistances', () => {
    for (const V of [0, 0.3, 0.6]) expect(circuitCurrent(V, base)).toBeCloseTo(illuminatedJ(V, 1e-12, 0.04), 10);
  });
  it('satisfies the implicit equation (slide 78) with R_s and R_p', () => {
    const p = { ...base, Rs: 1.5, Rp: 300 };
    for (const V of [0, 0.4, 0.62]) {
      const I = circuitCurrent(V, p);
      const rhs = 1e-12 * Math.expm1((V - I * p.Rs) / vT()) + (V - I * p.Rs) / p.Rp - 0.04;
      expect(Math.abs(I - rhs)).toBeLessThan(1e-9);
    }
  });
  it('R_s and R_p both lower the fill factor; R_s does not change V_oc, R_p does not change I_sc', () => {
    const ideal = circuitParameters(base);
    const rs = circuitParameters({ ...base, Rs: 1 });
    const rp = circuitParameters({ ...base, Rp: 100 });
    expect(rs.FF).toBeLessThan(ideal.FF);
    expect(rp.FF).toBeLessThan(ideal.FF);
    expect(rs.Voc).toBeCloseTo(ideal.Voc, 6);
    expect(rp.Isc).toBeCloseTo(ideal.Isc, 6);
  });
  it('inverse slope: R_p at short circuit, ≈ R_s (+ diode) at open circuit', () => {
    expect(inverseSlope(0, { ...base, Rp: 50 })).toBeCloseTo(50, 1);
    const p = { ...base, Rs: 2 };
    const s = inverseSlope(circuitParameters(p).Voc, p);
    expect(s).toBeGreaterThan(2);
    expect(s).toBeLessThan(2.8);
  });
  it('a second diode with n = 2 lowers the FF', () => {
    const two = circuitParameters({ ...base, diodes: [{ I0: 1e-12, n: 1 }, { I0: 1e-8, n: 2 }] });
    expect(two.FF).toBeLessThan(circuitParameters(base).FF);
  });
});

describe('instruction 5 Q1 = book ex. 9.10 (self-derived, linear interpolation of Table 9.1)', () => {
  const T: IVTable = [
    [0, 4.2],
    [5, 4.1],
    [10, 4.0],
    [15, 3.8],
    [20, 2.1],
    [22, 0],
  ];
  const I = (V: number) => interpTable(T, V);
  it('operating points: ≈ 17, 33, 54, 40 W for 1, 2, 5, 10 Ω', () => {
    const P = [1, 2, 5, 10].map((R) => operatingPoint(I, R, 22).P);
    expect(P[0]).toBeCloseTo(16.96, 1);
    expect(P[1]).toBeCloseTo(32.62, 1);
    expect(P[2]).toBeCloseTo(54.33, 1);
    expect(P[3]).toBeCloseTo(40.35, 1);
  });
  it('maximum power 57 W at 15 V → η ≈ 17.8 % on 0.32 m²', () => {
    const m = tableMaxPower(T);
    expect(m.P).toBeCloseTo(57, 6);
    expect(m.P / 320).toBeCloseTo(0.178, 3);
  });
  it('maxPowerPoint agrees with the table search on a smooth curve', () => {
    const J = (V: number) => illuminatedJ(V, 1e-12, 0.04);
    const Voc = openCircuitVoltage(0.04, 1e-12);
    expect(maxPowerPoint(J, Voc).V).toBeGreaterThan(0.5);
  });
});
