/**
 * Week 4: the p-n junction in the dark (book Ch. 8 + Appendix B.1, lecture 4).
 * Course units: densities in cm⁻³, lengths in cm, fields in V/cm, potentials in V, energies in eV,
 * currents in A/cm², unless the name says otherwise.
 *
 * Coordinates follow LECTURE 4 (slides 39–42): p-type on the left, metallurgical junction at x = 0,
 * depletion region from −l_p to +l_n, ψ(−l_p) = 0. The book (Fig. 8.6, eqs. 8.3–8.11) mirrors this
 * (n-type on the left); magnitudes are identical.
 */
import { EPS0, KB, Q, SI_300K } from './constants';

/** Relative permittivity of c-Si (book §8.1.2, lecture 4 slide 43). */
export const EPSR_SI = 11.7;
/** Vacuum permittivity in F/cm (the sheet gives SI: 8.854 × 10⁻¹² F/m). */
export const EPS0_CM = EPS0 / 100;

/** Thermal voltage k_BT/q (V). */
export const vT = (T = 300) => (KB * T) / Q;

/** Built-in voltage V_bi = (k_BT/q) ln(N_A N_D / n_i²) (eq. 8.16, on the sheet). */
export const builtInVoltage = (NA: number, ND: number, ni: number, T = 300) => vT(T) * Math.log((NA * ND) / (ni * ni));

/**
 * Built-in voltage from the band diagram: qV_bi = E_G − E1 − E2 with E1 = E_C − E_F (n side) = k_BT ln(N_C/N_D)
 * and E2 = E_F − E_V (p side) = k_BT ln(N_V/N_A) (eqs. 8.14–8.15, lecture 4 slide 38). Returns V.
 */
export function builtInFromBands(NA: number, ND: number, Eg = SI_300K['EG-Si'], Nc = SI_300K['NC-Si'], Nv = SI_300K['NV-Si'], T = 300) {
  const E1 = vT(T) * Math.log(Nc / ND);
  const E2 = vT(T) * Math.log(Nv / NA);
  return { E1, E2, Vbi: Eg - E1 - E2 };
}

/** Total depletion width W = √(2ε_rε_0 V_d (1/N_A + 1/N_D) / q) (eq. 8.18; lecture slide 73 with V_d = V_bi − V_a). cm. */
export const depletionWidth = (Vd: number, NA: number, ND: number, epsr = EPSR_SI) => Math.sqrt(((2 * epsr * EPS0_CM) / Q) * Math.max(Vd, 0) * (1 / NA + 1 / ND));

/** Split of the depletion region: N_A l_p = N_D l_n (eq. 8.8), so l_p = W N_D/(N_A + N_D), l_n = W N_A/(N_A + N_D) (eq. 8.17). */
export function depletionSides(Vd: number, NA: number, ND: number, epsr = EPSR_SI) {
  const W = depletionWidth(Vd, NA, ND, epsr);
  return { W, lp: (W * ND) / (NA + ND), ln: (W * NA) / (NA + ND) };
}

/** Maximum field magnitude at x = 0: ξ_max = √(2qV_d/(ε_rε_0) · N_AN_D/(N_A+N_D)) (eq. 8.19). V/cm. */
export const maxField = (Vd: number, NA: number, ND: number, epsr = EPSR_SI) => Math.sqrt(((2 * Q) / (epsr * EPS0_CM)) * Math.max(Vd, 0) * ((NA * ND) / (NA + ND)));

/** Same field via lecture 4 slide 43: ξ_max = (qW/ε) · N_AN_D/(N_A+N_D). */
export const maxFieldFromW = (W: number, NA: number, ND: number, epsr = EPSR_SI) => ((Q * W) / (epsr * EPS0_CM)) * ((NA * ND) / (NA + ND));

/** Profiles across the depletion region (lecture coordinates). */
export function junctionProfiles(Vd: number, NA: number, ND: number, epsr = EPSR_SI) {
  const { W, lp, ln } = depletionSides(Vd, NA, ND, epsr);
  const eps = epsr * EPS0_CM;
  /** Space-charge density ρ(x) in C/cm³ (eq. 8.3, slide 39). */
  const rho = (x: number) => (x < -lp || x > ln ? 0 : x < 0 ? -Q * NA : Q * ND);
  /** Field ξ(x) in V/cm; negative = pointing from n (right) to p (left), as drawn on slide 40. */
  const field = (x: number) => (x <= -lp || x >= ln ? 0 : x < 0 ? (-Q * NA * (x + lp)) / eps : (-Q * ND * (ln - x)) / eps);
  /** Electrostatic potential ψ(x) in V with ψ(−l_p) = 0 and ψ(l_n) = V_d (slide 41). */
  const psi = (x: number) => (x <= -lp ? 0 : x >= ln ? Vd : x < 0 ? (Q * NA * (x + lp) ** 2) / (2 * eps) : Vd - (Q * ND * (ln - x) ** 2) / (2 * eps));
  return { W, lp, ln, rho, field, psi };
}

/** J_0 = q n_i² (D_N/(L_N N_A) + D_P/(L_P N_D)) (eq. 8.25, on the sheet). A/cm² for cm units. */
export const saturationCurrent = (ni: number, Dn: number, Ln: number, NA: number, Dp: number, Lp: number, ND: number) => Q * ni * ni * (Dn / (Ln * NA) + Dp / (Lp * ND));

/** The two parts of J_0: electrons injected into the p side, holes injected into the n side (lecture slide 77). */
export const saturationParts = (ni: number, Dn: number, Ln: number, NA: number, Dp: number, Lp: number, ND: number) => ({
  Jn0: (Q * ni * ni * Dn) / (Ln * NA),
  Jp0: (Q * ni * ni * Dp) / (Lp * ND),
});

/** Shockley equation J(V_a) = J_0 [exp(qV_a/k_BT) − 1] − J_ph (eqs. 8.23 / 8.33). */
export const shockley = (Va: number, J0: number, T = 300, Jph = 0) => J0 * Math.expm1(Va / vT(T)) - Jph;

/** Voltage that gives current density J in the dark: V = (k_BT/q) ln(J/J_0 + 1) (inverse of eq. 8.23). */
export const shockleyVoltage = (J: number, J0: number, T = 300) => vT(T) * Math.log1p(J / J0);

/** Minority density at the depletion edge under bias: n_p(a) = n_p0 exp(qV_a/k_BT) (eq. B.1, "law of the junction"). */
export const edgeMinority = (eq0: number, Va: number, T = 300) => eq0 * Math.exp(Va / vT(T));

/** Minority profile in a long quasi-neutral region, distance d from the depletion edge (eq. B.8). */
export const minorityProfile = (eq0: number, Va: number, d: number, L: number, T = 300) => eq0 + eq0 * Math.expm1(Va / vT(T)) * Math.exp(-d / L);

/**
 * Voltage that balances diffusion by drift over a density gradient n1 → n2 with local balance everywhere:
 * nμξ = D dn/dx ⇒ V = (D/μ) ln(n1/n2) = (k_BT/q) ln(n1/n2) with Einstein. The same relation that gives V_bi.
 */
export const balanceVoltage = (n1: number, n2: number, D: number, mu: number) => (D / mu) * Math.log(n1 / n2);

/**
 * Energy-band profile of the junction (lecture slides 38, 57–64), energies in eV with E_Fp (p side) = 0.
 * Quasi-Fermi levels are drawn flat through the depletion region (split by qV_a), as in the simulations of
 * slides 57–64 apart from the small bending near the contacts.
 */
export function junctionBands(Va: number, NA: number, ND: number, opts: { Eg?: number; Nc?: number; Nv?: number; T?: number } = {}) {
  const { Eg = SI_300K['EG-Si'], Nc = SI_300K['NC-Si'], Nv = SI_300K['NV-Si'], T = 300 } = opts;
  // V_bi from the bands (eq. 8.15) so that E_Fn lands exactly at qV_a; equals eq. 8.16 with n_i from the same N_C, N_V, E_G.
  const { E1, E2, Vbi } = builtInFromBands(NA, ND, Eg, Nc, Nv, T);
  const Vd = Vbi - Va;
  const prof = junctionProfiles(Vd, NA, ND);
  const Ec = (x: number) => Eg - E2 - prof.psi(x);
  const Ev = (x: number) => Ec(x) - Eg;
  return { ...prof, Vbi, Vd, E1, E2, Ec, Ev, EFp: 0, EFn: Va };
}
