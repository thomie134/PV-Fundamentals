/**
 * Week 5: the illuminated p-n junction and the solar cell (lecture 5, book §8.1.4, Ch. 9, App. B.2).
 * Course units for the junction functions: densities in cm⁻³, lengths in cm, currents in A/cm², potentials in V.
 * Circuit functions (equivalent circuit, load lines) work in whatever consistent units you pass (A, V, Ω).
 *
 * Sign convention: the lecture's (slides 42–44, 67): J = J_0[exp(qV/k_BT) − 1] − J_ph, so the current of an
 * illuminated cell in its power quadrant is NEGATIVE; J_sc = J_ph is quoted as a positive magnitude.
 */
import { Q } from './constants';
import { vT } from './junction';

/* ---------------- Illuminated ideal diode ---------------- */

/** Photocurrent density for uniform generation G (cm⁻³ s⁻¹): J_ph = qG(L_n + W + L_p) (eq. 8.34, slide 51). A/cm². */
export const photocurrentUniform = (G: number, Ln: number, W: number, Lp: number) => Q * G * (Ln + W + Lp);

/** Illuminated ideal-diode current density, with ideality factor n: J = J_0[exp(qV/nk_BT) − 1] − J_ph (eq. 8.33). */
export const illuminatedJ = (V: number, J0: number, Jph: number, T = 300, n = 1) => J0 * Math.expm1(V / (n * vT(T))) - Jph;

/** Open-circuit voltage V_oc = (nk_BT/q) ln(J_ph/J_0 + 1) (eq. 9.1, on the sheet). Works with I or J (same units). */
export const openCircuitVoltage = (Jph: number, J0: number, T = 300, n = 1) => n * vT(T) * Math.log1p(Jph / J0);

/** The sheet's approximation V_oc ≈ (k_BT/q) ln(J_ph/J_0) (eq. 9.1, right-hand side). */
export const openCircuitVoltageApprox = (Jph: number, J0: number, T = 300, n = 1) => n * vT(T) * Math.log(Jph / J0);

/** Normalised voltage v_oc = V_oc / (nk_BT/q) (eq. 9.4). */
export const normalisedVoc = (Voc: number, T = 300, n = 1) => Voc / (n * vT(T));

/** Empirical ideal fill factor FF = (v_oc − ln(v_oc + 0.72)) / (v_oc + 1) (eq. 9.3, good for v_oc > 10). Not on the sheet. */
export function fillFactorApprox(Voc: number, T = 300, n = 1) {
  const v = normalisedVoc(Voc, T, n);
  return (v - Math.log(v + 0.72)) / (v + 1);
}

/** Fill factor from the maximum power point: FF = J_mpp V_mpp / (J_sc V_oc) (eq. 9.2). Pass magnitudes. */
export const fillFactor = (Vmpp: number, Jmpp: number, Voc: number, Jsc: number) => (Vmpp * Jmpp) / (Voc * Jsc);

/** Conversion efficiency η = J_sc V_oc FF / I_in (eq. 9.5 in the book, 9.6 on the sheet). Fraction (0–1). */
export const efficiency = (Jsc: number, Voc: number, FF: number, Iin: number) => (Jsc * Voc * FF) / Iin;

/** Standard test conditions (book §9.1.1, slide 43): AM1.5, 1000 W/m², 25 °C. */
export const STC = { irradiance: 1000, irradianceWcm2: 0.1, T: 298.15 } as const;

/**
 * Maximum power point of a curve J(V) (power-quadrant current NEGATIVE, as in the lecture) on [0, Voc]:
 * golden-section search on P(V) = −V·J(V). Returns magnitudes { V, J, P }.
 */
export function maxPowerPoint(J: (V: number) => number, Voc: number, tol = 1e-9) {
  const P = (V: number) => -V * J(V);
  let a = 0;
  let b = Voc;
  const g = (Math.sqrt(5) - 1) / 2;
  let c = b - g * (b - a);
  let d = a + g * (b - a);
  let Pc = P(c);
  let Pd = P(d);
  while (b - a > tol * Math.max(1, Voc)) {
    if (Pc > Pd) {
      b = d;
      d = c;
      Pd = Pc;
      c = b - g * (b - a);
      Pc = P(c);
    } else {
      a = c;
      c = d;
      Pc = Pd;
      d = a + g * (b - a);
      Pd = P(d);
    }
  }
  const V = (a + b) / 2;
  return { V, J: -J(V), P: P(V) };
}

/** Find V_oc of any monotonic curve J(V) (J(0) < 0 < J(Vmax)) by bisection. */
export function findVoc(J: (V: number) => number, Vmax = 2) {
  let a = 0;
  let b = Vmax;
  for (let i = 0; i < 200; i++) {
    const m = (a + b) / 2;
    if (J(m) < 0) a = m;
    else b = m;
  }
  return (a + b) / 2;
}

/** All external parameters of an ideal illuminated diode (magnitudes; J in the units of J0/Jph, P per area). */
export function idealCellParameters(J0: number, Jph: number, T = 300, n = 1) {
  const Voc = openCircuitVoltage(Jph, J0, T, n);
  const mpp = maxPowerPoint((V) => illuminatedJ(V, J0, Jph, T, n), Voc);
  return { Jsc: Jph, Voc, Vmpp: mpp.V, Jmpp: mpp.J, Pmax: mpp.P, FF: fillFactor(mpp.V, mpp.J, Voc, Jph) };
}

/* ---------------- Carrier profiles under light ---------------- */

/**
 * Minority density in a long quasi-neutral region under uniform generation G and voltage V_a (lecture slide 49,
 * book App. B.2): p_n(d) = p_n0 + Gτ + [p_n0(exp(qV_a/k_BT) − 1) − Gτ] exp(−d/L), d = distance from the depletion edge.
 */
export const illuminatedMinorityProfile = (eq0: number, G: number, tau: number, L: number, Va: number, d: number, T = 300) =>
  eq0 + G * tau + (eq0 * Math.expm1(Va / vT(T)) - G * tau) * Math.exp(-d / L);

/* ---------------- Equivalent circuit (one- and two-diode model) ---------------- */

export interface DiodeTerm {
  /** Saturation current (or current density) of this diode. */
  I0: number;
  /** Ideality factor (1 = ideal). */
  n: number;
}

export interface CircuitParams {
  diodes: DiodeTerm[];
  Iph: number;
  /** Series resistance (Ω, or Ω·area if the currents are densities). */
  Rs: number;
  /** Shunt (parallel) resistance; Infinity = no shunt. */
  Rp: number;
  T?: number;
}

/**
 * Current of the one/two-diode equivalent circuit at terminal voltage V (slide 78, book eqs. 9.10–9.11):
 * I = Σ I_0k[exp(q(V − IR_s)/(n_k k_BT)) − 1] + (V − IR_s)/R_p − I_ph. Implicit in I: solved by bisection
 * (the right-hand side minus I is strictly decreasing in I, so the root is unique).
 */
export function circuitCurrent(V: number, p: CircuitParams) {
  const T = p.T ?? 300;
  const vt = vT(T);
  const f = (I: number) => {
    const Vj = V - I * p.Rs;
    let s = -p.Iph - I;
    for (const d of p.diodes) s += d.I0 * Math.expm1(Math.min(Vj / (d.n * vt), 700));
    if (Number.isFinite(p.Rp)) s += Vj / p.Rp;
    return s;
  };
  // Bracket: f is decreasing in I.
  let lo = -p.Iph - 1;
  let hi = 1;
  let k = 0;
  while (f(lo) < 0 && k++ < 200) lo = lo * 2 - 1;
  k = 0;
  while (f(hi) > 0 && k++ < 200) hi = hi * 2 + 1;
  for (let i = 0; i < 200; i++) {
    const m = (lo + hi) / 2;
    if (f(m) > 0) lo = m;
    else hi = m;
  }
  return (lo + hi) / 2;
}

/** External parameters of the equivalent-circuit curve (magnitudes). */
export function circuitParameters(p: CircuitParams) {
  const I = (V: number) => circuitCurrent(V, p);
  const Isc = -I(0);
  const Voc = findVoc(I, 3);
  const mpp = maxPowerPoint(I, Voc);
  return { Isc, Voc, Vmpp: mpp.V, Impp: mpp.J, Pmax: mpp.P, FF: fillFactor(mpp.V, mpp.J, Voc, Isc) };
}

/** Local slope dV/dI of the curve (Ω): near V_oc ≈ R_s, near I_sc ≈ R_p (book ex. 9.5b, lecture slides 79–80). */
export function inverseSlope(V: number, p: CircuitParams, dV = 1e-5) {
  return (2 * dV) / (circuitCurrent(V + dV, p) - circuitCurrent(V - dV, p));
}

/* ---------------- Operating point with a resistive load ---------------- */

/** A measured I-V table with the current as a positive magnitude (book Table 9.1). */
export type IVTable = readonly (readonly [number, number])[];

/** Piecewise-linear interpolation of a measured I-V table. */
export function interpTable(table: IVTable, V: number) {
  if (V <= table[0][0]) return table[0][1];
  for (let i = 1; i < table.length; i++) {
    const [v0, i0] = table[i - 1];
    const [v1, i1] = table[i];
    if (V <= v1) return i0 + ((i1 - i0) * (V - v0)) / (v1 - v0);
  }
  return table[table.length - 1][1];
}

/**
 * Operating point of a module (current magnitude I(V), decreasing) on a resistor R: the intersection of the
 * module curve with the load line I = V/R (book Fig. 9.6). Bisection on I(V) − V/R.
 */
export function operatingPoint(I: (V: number) => number, R: number, Vmax: number) {
  let a = 0;
  let b = Vmax;
  for (let i = 0; i < 200; i++) {
    const m = (a + b) / 2;
    if (I(m) - m / R > 0) a = m;
    else b = m;
  }
  const V = (a + b) / 2;
  return { V, I: V / R, P: (V * V) / R };
}

/** Maximum power of a tabulated curve with linear interpolation between the points (checks every segment). */
export function tableMaxPower(table: IVTable) {
  let best = { V: 0, I: table[0][1], P: 0 };
  for (let i = 1; i < table.length; i++) {
    const [v0, i0] = table[i - 1];
    const [v1, i1] = table[i];
    const s = (i1 - i0) / (v1 - v0);
    // P(V) = V (i0 + s(V − v0)) on [v0, v1]; stationary point V* = (s v0 − i0) / (2s)
    const cands = [v0, v1];
    if (s !== 0) {
      const vs = (s * v0 - i0) / (2 * s);
      if (vs > v0 && vs < v1) cands.push(vs);
    }
    for (const V of cands) {
      const P = V * interpTable(table, V);
      if (P > best.P) best = { V, I: interpTable(table, V), P };
    }
  }
  return best;
}
