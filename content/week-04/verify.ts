/**
 * Independent computation of every numeric answer in week-04/questions.json.
 * Keys: "<qid>", "<qid>#<part>", "<key>@<i>".
 * Book ex. 8.1 matches the official numbers on lecture 4 slide 43 / book p. 93–94.
 * Book ex. 8.5–8.9 checked against the official answer book ch. 8 (added 7 Dec 2026): all match.
 * Self-derived extras: J_0 in ex. 8.6 and the local-balance reading of ex. 8.7(d) (#g).
 */
import { Q } from '@/physics/constants';
import { builtInVoltage, depletionSides, depletionWidth, edgeMinority, EPS0_CM, EPSR_SI, maxField, balanceVoltage, saturationCurrent, shockley, vT } from '@/physics/junction';
import { ecMinusEf } from '@/physics/semiconductor';
import { diffusionCurrentN, diffusionLength, driftCurrent, einsteinD, excessDecay } from '@/physics/transport';

/* ex. 8.1 / lecture slide 43 */
const NA = 1e16;
const ND = 1e18;
const ni = 1.5e10;
const Vbi = builtInVoltage(NA, ND, ni);
const s81 = depletionSides(Vbi, NA, ND);
const um = (cm: number) => cm * 1e4;

/* ex. 8.7 (official answers match) */
const ni7 = 1.1e10;
const NA7 = 3e16;
const n7 = (ni7 * ni7) / NA7;
const grad7 = (2.7e16 - 1e15) / 2e-4; // cm⁻⁴ (magnitude)
const J7 = diffusionCurrentN(36, grad7);
const D7 = einsteinD(1250);

/* ex. 8.6 (no n_i given; the answer book uses 1.5e10) */
const ni6 = 1.5e10;
const NA6 = 5e16;
const ND6 = 9e18;
const Ln6 = diffusionLength(18, 150e-6);
const Lp6 = diffusionLength(6, 70e-6);
const Vbi6 = builtInVoltage(NA6, ND6, ni6);
const W6 = depletionWidth(Vbi6, NA6, ND6);

/* ex. 8.9 (official answers match): Cu on n-Si */
const phiBn = 4.65 - 4.01;
const phin = ecMinusEf(1e16);

const v: Record<string, () => number> = {
  // numeric
  'w4-book-8-1-np0': () => (ni * ni) / NA,
  'w4-book-8-1-np0@0': () => (ni * ni) / ND,
  'w4-book-8-1-np0@1': () => ni / NA,
  'w4-book-8-1-vbi': () => Vbi,
  'w4-book-8-1-vbi@0': () => vT() * Math.log10((NA * ND) / (ni * ni)),
  'w4-book-8-1-vbi@1': () => vT() * Math.log((NA * ND) / ni),
  'w4-book-8-1-w': () => um(s81.W),
  'w4-book-8-1-w@0': () => um(depletionWidth(Vbi, NA, ND, EPSR_SI * 100)), // ε₀ in F/m with cm densities
  'w4-ximax': () => maxField(Vbi, NA, ND),
  'w4-ximax@0': () => Vbi / s81.W, // assumed a uniform field
  'w4-ln': () => s81.ln * 1e7, // nm
  'w4-ln@0': () => s81.lp * 1e7,
  'w4-w-forward': () => um(depletionWidth(Vbi - 0.5, NA, ND)),
  'w4-w-forward@0': () => um(depletionWidth(Vbi + 0.5, NA, ND)),
  'w4-w-forward@1': () => um(s81.W),
  'w4-shockley-ratio': () => shockley(0.6, 1e-13) / shockley(0.5, 1e-13),
  'w4-shockley-ratio@0': () => 10,
  'w4-shockley-ratio@1': () => 0.6 / 0.5,
  'w4-book-8-7e': () => um(diffusionLength(D7, 1e-6)),
  'w4-book-8-7e@0': () => um(diffusionLength(1250, 1e-6)),
  'w4-book-8-7f': () => 120 / driftCurrent(0, 1, 0, 480, 20),
  'w4-book-8-7f@0': () => 120 / driftCurrent(0, 1, 0, 1250, 20),
  'w4-book-8-7g': () => excessDecay(1e15, 4e-6, 10e-6),
  'w4-book-8-7g@0': () => 1e15 * (1 - 4 / 10),
  'w4-book-8-7g@1': () => excessDecay(1e15, 4e-6, 1e-6),
  'w4-schottky': () => phiBn - phin,
  'w4-schottky@0': () => phiBn,

  // M1: book ex. 8.1 (official numbers: lecture slide 43, book p. 93–94)
  'w4-exam-81#a': () => (ni * ni) / NA,
  'w4-exam-81#a@0': () => ni / NA,
  'w4-exam-81#b': () => (ni * ni) / ND,
  'w4-exam-81#c': () => Vbi,
  'w4-exam-81#c@0': () => vT() * Math.log10((NA * ND) / (ni * ni)),
  'w4-exam-81#d': () => um(s81.W),
  'w4-exam-81#d@0': () => um(depletionWidth(Vbi, NA, ND, EPSR_SI * 100)),
  'w4-exam-81#e': () => um(s81.lp),
  'w4-exam-81#e@0': () => um(s81.ln),
  'w4-exam-81#f': () => maxField(Vbi, NA, ND),
  'w4-exam-81#f@0': () => Vbi / s81.W,

  // M2: book ex. 8.7 (official; #g self-derived extra)
  'w4-exam-87#a': () => n7,
  'w4-exam-87#a@0': () => ni7 / NA7,
  'w4-exam-87#b': () => -ecMinusEf(n7),
  'w4-exam-87#c': () => n7 + 1e14,
  'w4-exam-87#c@0': () => n7,
  'w4-exam-87#d': () => J7,
  'w4-exam-87#d@0': () => diffusionCurrentN(36, (2.7e16 - 1e15) / 2), // µm not converted
  'w4-exam-87#f': () => (J7 / (Q * 1e15 * 1350)) * 2e-4,
  'w4-exam-87#f@0': () => J7 / (Q * 1e15 * 1350), // gave the field in V/cm
  'w4-exam-87#g': () => balanceVoltage(2.7e16, 1e15, 36, 1350),
  'w4-exam-87#g@0': () => (J7 / (Q * 1e15 * 1350)) * 2e-4,
  'w4-exam-87#h': () => um(diffusionLength(D7, 1e-6)),
  'w4-exam-87#h@0': () => um(diffusionLength(1250, 1e-6)),
  'w4-exam-87#i': () => 120 / driftCurrent(0, 1, 0, 480, 20),
  'w4-exam-87#j': () => excessDecay(1e15, 1e-6, 10e-6),
  'w4-exam-87#k': () => excessDecay(1e15, 4e-6, 10e-6),
  'w4-exam-87#l': () => excessDecay(1e15, 4e-6, 10e-6) / 10e-6,
  'w4-exam-87#l@0': () => excessDecay(1e15, 4e-6, 10e-6) * 10e-6,

  // M3: book ex. 8.6 (official n_i = 1.5e10; #f self-derived)
  'w4-exam-86#a': () => (ni6 * ni6) / NA6,
  'w4-exam-86#b': () => -ecMinusEf((ni6 * ni6) / NA6),
  'w4-exam-86#c': () => Vbi6,
  'w4-exam-86#d': () => um(W6),
  'w4-exam-86#e': () => (W6 / 180e-4) * 100,
  'w4-exam-86#f': () => saturationCurrent(ni6, 18, Ln6, NA6, 6, Lp6, ND6),
  'w4-exam-86#f@0': () => saturationCurrent(ni6, 18, 18 * 150e-6, NA6, 6, 6 * 70e-6, ND6), // L = Dτ, no root

  // M4: the lecture junction under bias
  'w4-exam-bias#a': () => Vbi - 0.5,
  'w4-exam-bias#a@0': () => Vbi + 0.5,
  'w4-exam-bias#b': () => um(depletionWidth(Vbi - 0.5, NA, ND)),
  'w4-exam-bias#c': () => edgeMinority((ni * ni) / NA, 0.5),
  'w4-exam-bias#c@0': () => (ni * ni) / NA,
  'w4-exam-bias#d': () => um(depletionWidth(Vbi + 2, NA, ND)),
  'w4-exam-bias#e': () => shockley(0.6, 1e-12) / 1e-12,
};

/** ε₀ in F/cm, for solution text. */
export const eps0cm = EPS0_CM;
export default v;
