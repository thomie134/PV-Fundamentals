/**
 * Independent computation of every numeric answer in week-05/questions.json.
 * Keys: "<qid>", "<qid>#<part>", "<key>@<i>".
 * Official numbers: book example §9.1.5 (p. 116–117). Everything from instruction 5 (book ex. 9.5a, 9.10 and
 * the variant of 9.12) and the other book exercises is self-derived: there is no answer book for chapter 9 yet.
 */
import { Q } from '@/physics/constants';
import { efficiency, fillFactor, fillFactorApprox, idealCellParameters, interpTable, openCircuitVoltage, operatingPoint, photocurrentUniform, tableMaxPower, type IVTable } from '@/physics/cell';
import { builtInVoltage, depletionWidth, EPSR_SI, saturationCurrent, vT } from '@/physics/junction';
import { ecMinusEf, intrinsicDensity } from '@/physics/semiconductor';
import { diffusionLength, einsteinD } from '@/physics/transport';

const um = (cm: number) => cm * 1e4;

/* ---- Instruction 5 Q2 (self-derived; sheet n_i) ---- */
const ni = intrinsicDensity();
const NA = 6e16;
const ND = 8e18;
const Dn = einsteinD(800); // µ_n = 0.08 m²/Vs = 800 cm²/Vs
const Dp = einsteinD(300);
const Ln = diffusionLength(Dn, 170e-6);
const Lp = diffusionLength(Dp, 80e-6);
const J0 = saturationCurrent(ni, Dn, Ln, NA, Dp, Lp, ND);
const Jph = 0.037; // A/cm² on 1 cm²
const Voc = openCircuitVoltage(Jph, J0);
const Vbi = builtInVoltage(NA, ND, ni);
const J0noEinstein = saturationCurrent(ni, 800, diffusionLength(800, 170e-6), NA, 300, diffusionLength(300, 80e-6), ND);
const J0LisDtau = saturationCurrent(ni, Dn, Dn * 170e-6, NA, Dp, Dp * 80e-6, ND);

/* ---- Instruction 5 Q1 = book ex. 9.10 (self-derived) ---- */
const TABLE: IVTable = [
  [0, 4.2],
  [5, 4.1],
  [10, 4.0],
  [15, 3.8],
  [20, 2.1],
  [22, 0],
];
const opP = (R: number) => operatingPoint((V) => interpTable(TABLE, V), R, 22).P;
const Pin1 = 0.4 * 0.8 * 1000;
const Pmax1 = tableMaxPower(TABLE).P;

/* ---- Book ex. 9.5a, read from the graph (self-derived) ---- */
const JSC95 = 350; // A/m²
const VOC95 = 0.52;
const ideal95 = { V: 0.45, J: 333 };
const non95 = { V: 0.37, J: 313 };

/* ---- Book example p. 116–117 (official) ---- */
const niB = 1.5e10;
const J0B = saturationCurrent(niB, 0.0258 * 1000, 500e-4, 1e17, 0.0258 * 100, 10e-4, 1e19); // A/cm²
const VocB = 0.0258 * Math.log1p(0.035 / J0B);
const FFB = fillFactorApprox(VocB, (300 * 0.0258) / vT());

const v: Record<string, () => number> = {
  // ---------- numeric ----------
  'w5-voc-calc': () => openCircuitVoltage(0.038, 1e-13),
  'w5-voc-calc@0': () => vT() * Math.log10(0.038 / 1e-13),
  'w5-voc-calc@1': () => vT() * Math.log(38 / 1e-13),
  'w5-ff-91': () => fillFactor(1, 1.5, 0.6, 2.8),
  'w5-ff-91@0': () => (0.6 * 2.8) / 1.5,
  'w5-eta-92': () => efficiency(42.2, 0.706, 0.828, 100) * 100,
  'w5-eta-92@0': () => efficiency(42.2, 0.706, 1, 100) * 100,
  'w5-ex93-ff': () => fillFactor(0.75, 2.5, 0.8, 3),
  'w5-ex93-ff@0': () => (0.8 * 3) / (0.75 * 2.5),
  'w5-ex93-eta': () => ((0.75 * 2.5) / (0.12 * 0.12 * 1000)) * 100,
  'w5-ex93-eta@0': () => ((0.8 * 3) / (0.12 * 0.12 * 1000)) * 100,
  'w5-jph-uniform': () => photocurrentUniform(1e19, 200e-4, 0.3e-4, 10e-4) * 1e3,
  'w5-jph-uniform@0': () => photocurrentUniform(1e19, 200e-4, 0, 0) * 1e3,
  'w5-jph-uniform@1': () => photocurrentUniform(1e19, 200, 0.3, 10) * 1e3,
  'w5-voc-j0': () => vT() * Math.log(10) * 1e3,
  'w5-voc-j0@0': () => vT() * 1e3,
  'w5-ff-approx': () => fillFactorApprox(0.65),
  'w5-ff-approx@0': () => (0.65 - Math.log(0.65 + 0.72)) / (0.65 + 1),
  'w5-q1-eta': () => (Pmax1 / Pin1) * 100,
  'w5-q1-eta@0': () => ((22 * 4.2) / Pin1) * 100,
  'w5-rs-drop': () => 0.5 * 0.035 * 1e3,
  'w5-rs-drop@0': () => 0.5 * 35 * 1e3,
  'w5-slide31': () => 1e20 * 1e-4,
  'w5-slide31@0': () => 1e20 / 1e-4,

  // ---------- M1: instruction 5 Q2 ----------
  'w5-exam-q2#a': () => (ni * ni) / NA,
  'w5-exam-q2#a@0': () => ni / NA,
  'w5-exam-q2#b': () => (ni * ni) / ND,
  'w5-exam-q2#c': () => -ecMinusEf((ni * ni) / NA),
  'w5-exam-q2#c@0': () => -(1.12 + -ecMinusEf((ni * ni) / NA)), // gave E_F − E_V with a minus sign
  'w5-exam-q2#d': () => -ecMinusEf(ND),
  'w5-exam-q2#e': () => J0,
  'w5-exam-q2#e@0': () => J0noEinstein,
  'w5-exam-q2#e@1': () => J0LisDtau,
  'w5-exam-q2#f': () => Voc,
  'w5-exam-q2#f@0': () => vT() * Math.log10(Jph / J0),
  'w5-exam-q2#f@1': () => openCircuitVoltage(Jph, J0noEinstein),
  'w5-exam-q2#g': () => Vbi,
  'w5-exam-q2#g@0': () => vT() * Math.log10((NA * ND) / (ni * ni)),
  'w5-exam-q2#i': () => um(depletionWidth(Vbi, NA, ND)),
  'w5-exam-q2#i@0': () => um(depletionWidth(Vbi, NA, ND, EPSR_SI * 100)),
  'w5-exam-q2#j': () => Vbi - Voc,
  'w5-exam-q2#j@0': () => Vbi,
  'w5-exam-q2#l': () => fillFactorApprox(Voc),

  // ---------- M2: instruction 5 Q1 = book ex. 9.10 ----------
  'w5-exam-q1#b1': () => opP(1),
  'w5-exam-q1#b2': () => opP(2),
  'w5-exam-q1#b3': () => opP(5),
  'w5-exam-q1#b3@0': () => 4.2 * 4.2 * 5,
  'w5-exam-q1#b4': () => opP(10),
  'w5-exam-q1#b4@0': () => (22 * 22) / 10,
  'w5-exam-q1#c': () => (Pmax1 / Pin1) * 100,
  'w5-exam-q1#c@0': () => ((22 * 4.2) / Pin1) * 100,
  'w5-exam-q1#c@1': () => (Pmax1 / (40 * 80 * 1000)) * 100,

  // ---------- M3: book ex. 9.5a ----------
  'w5-exam-95#a': () => fillFactor(ideal95.V, ideal95.J, VOC95, JSC95),
  'w5-exam-95#b': () => fillFactor(non95.V, non95.J, VOC95, JSC95),
  'w5-exam-95#c': () => ((ideal95.V * ideal95.J) / 1000) * 100,
  'w5-exam-95#c@0': () => ((VOC95 * JSC95) / 1000) * 100,
  'w5-exam-95#d': () => ((non95.V * non95.J) / 1000) * 100,

  // ---------- M4: book example p. 116–117 (official) ----------
  'w5-exam-bookex#a': () => 0.0258 * Math.log((1e17 * 1e19) / (niB * niB)),
  'w5-exam-bookex#a@0': () => 0.0258 * Math.log10((1e17 * 1e19) / (niB * niB)),
  'w5-exam-bookex#b': () => J0B * 1e4, // A/m²
  'w5-exam-bookex#b@0': () => saturationCurrent(niB, 0.0258 * 1000, 500e-4, 1e17, 0.0258 * 100, 100e-4, 1e19) * 1e4,
  'w5-exam-bookex#c': () => VocB,
  'w5-exam-bookex#c@0': () => 0.0258 * Math.log(35 / (J0B * 1e4)), // mA/cm² against A/m²
  'w5-exam-bookex#d': () => FFB,
  'w5-exam-bookex#e': () => efficiency(350, 0.67, 0.84, 1000) * 100,
  'w5-exam-bookex#e@0': () => efficiency(350, 0.67, 1, 1000) * 100,
};

/** Extra numbers quoted in solution texts (not answers). */
export const extras = {
  Dn,
  Dp,
  Ln: um(Ln),
  Lp: um(Lp),
  q2cell: idealCellParameters(J0, Jph),
  Wvoc: um(depletionWidth(Vbi - Voc, NA, ND)),
  q: Q,
};
export default v;
