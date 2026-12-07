import { useState } from 'react';
import { Band, C, DiagramFrame, Dot, Legend, Line, Plot, PlotLabel, Readout, Slider, Term, fmt, sci, type Pt } from '@/diagrams/kit';
import type { DiagramMeta } from '@/lib/types';
import { SI_300K } from '@/physics/constants';
import { illuminatedJ, illuminatedMinorityProfile, openCircuitVoltage, photocurrentUniform } from '@/physics/cell';
import { builtInVoltage, junctionProfiles, saturationCurrent, vT } from '@/physics/junction';
import { intrinsicDensity } from '@/physics/semiconductor';
import { diffusionLength, einsteinD } from '@/physics/transport';

/** Lecture 5 example junction (slides 29–33): N_A = 1e16, N_D = 1e18 cm⁻³; sheet n_i and mobilities. */
const NA = 1e16;
const ND = 1e18;
const NI = intrinsicDensity();
const DN = einsteinD(SI_300K['mun-Si']);
const DP = einsteinD(SI_300K['mup-Si']);
/** Schematic x axis as in week 4: p region u ∈ [−4, −1] (distance in L_n), depletion region u ∈ [−1, 1] (stretched), n region u ∈ [1, 4] (in L_p). */
const U_EDGE = 1;
const U_END = 4;

function profiles(Va: number, G: number, tau: number) {
  const Vbi = builtInVoltage(NA, ND, NI);
  const P = junctionProfiles(Vbi - Va, NA, ND);
  const Ln = diffusionLength(DN, tau);
  const Lp = diffusionLength(DP, tau);
  const np0 = (NI * NI) / NA;
  const pn0 = (NI * NI) / ND;
  const npa = np0 * Math.exp(Va / vT());
  const pnb = pn0 * Math.exp(Va / vT());
  const n: Pt[] = [];
  const p: Pt[] = [];
  for (let i = 0; i <= 80; i++) {
    const u = -U_END + ((U_END - U_EDGE) * i) / 80;
    const nn = illuminatedMinorityProfile(np0, G, tau, Ln, Va, (-U_EDGE - u) * Ln);
    n.push([u, nn]);
    p.push([u, NA + (nn - np0)]);
  }
  // depletion region: flat quasi-Fermi levels → ln n and ln p linear in ψ
  const nR = ND + (pnb - pn0);
  const pL = NA + (npa - np0);
  for (let i = 1; i < 80; i++) {
    const u = -U_EDGE + (2 * U_EDGE * i) / 80;
    const xr = -P.lp + ((u + U_EDGE) / (2 * U_EDGE)) * P.W;
    const s = P.psi(xr) / (Vbi - Va);
    n.push([u, npa * (nR / npa) ** s]);
    p.push([u, pL * (pnb / pL) ** s]);
  }
  for (let i = 0; i <= 80; i++) {
    const u = U_EDGE + ((U_END - U_EDGE) * i) / 80;
    const pp = illuminatedMinorityProfile(pn0, G, tau, Lp, Va, (u - U_EDGE) * Lp);
    p.push([u, pp]);
    n.push([u, ND + (pp - pn0)]);
  }
  return { n, p, np0, pn0, npa, pnb, Ln, Lp, W: P.W, lp: P.lp };
}

export default function IlluminatedProfiles({ meta }: { meta: DiagramMeta }) {
  const [Va, setVa] = useState(0);
  const [logG, setLogG] = useState(19);
  const [logTau, setLogTau] = useState(1); // µs

  const G = 10 ** logG;
  const tau = 10 ** logTau * 1e-6;
  const d = profiles(Va, G, tau);
  const eq = profiles(0, 0, tau);
  const J0 = saturationCurrent(NI, DN, d.Ln, NA, DP, d.Lp, ND);
  const Jph = photocurrentUniform(G, d.Ln, d.W, d.Lp);
  const Voc = openCircuitVoltage(Jph, J0);
  const J = illuminatedJ(Va, J0, Jph);
  const lowInj = (G * tau) / NA;
  const state = Va < 0.005 ? 'short circuit' : Math.abs(J) < 0.02 * Jph ? 'open circuit' : J < 0 ? 'delivering power' : 'beyond open circuit: consuming power';
  const juncU = -U_EDGE + (2 * U_EDGE * d.lp) / d.W;

  return (
    <DiagramFrame
      meta={meta}
      ctx="junction"
      layout="below"
      legend={
        <Legend
          items={[
            { label: 'electrons n (under light)', color: C.electron },
            { label: 'holes p (under light)', color: C.hole },
            { label: 'dark, 0 V', color: C.ink2, dash: true },
            {
              label: (
                <>
                  collection region L<sub>n</sub> + W + L<sub>p</sub>
                </>
              ),
              color: C.washPhoton,
              kind: 'area',
            },
          ]}
        />
      }
      controls={
        <>
          <Slider
            label={
              <>
                Voltage V<sub>a</sub> (set by the load)
              </>
            }
            value={Va}
            min={0}
            max={0.75}
            step={0.005}
            unit="V"
            onChange={setVa}
            format={(v) => v.toFixed(3)}
            marks={[
              { value: 0, label: 'short circuit' },
              { value: Math.min(Voc, 0.75), label: 'open circuit' },
            ]}
          />
          <Slider
            label={<Term id="generation-rate">Generation rate G (uniform)</Term>}
            value={logG}
            min={17}
            max={20.5}
            step={0.05}
            unit="cm⁻³s⁻¹"
            onChange={setLogG}
            format={(v) => sci(10 ** v, 2)}
            marks={[{ value: 20, label: 'slide 31' }]}
          />
          <Slider
            label={<Term id="minority-carrier-lifetime">Lifetime τ (both sides)</Term>}
            value={logTau}
            min={-1}
            max={2}
            step={0.05}
            unit="µs"
            onChange={setLogTau}
            format={(v) => fmt(10 ** v, 3)}
          />
        </>
      }
      readouts={
        <>
          <Readout
            label={
              <Term id="photocurrent-density">
                Photocurrent J<sub>ph</sub>
              </Term>
            }
            value={fmt(Jph * 1e3, 3)}
            unit="mA/cm²"
            emphasis
            note={
              <>
                = qG(L<sub>n</sub> + W + L<sub>p</sub>)
              </>
            }
          />
          <Readout
            label={
              <>
                Collection region L<sub>n</sub> + W + L<sub>p</sub>
              </>
            }
            value={fmt((d.Ln + d.W + d.Lp) * 1e4, 3)}
            unit="µm"
            note={
              <>
                L<sub>n</sub> = {fmt(d.Ln * 1e4, 3)} µm, L<sub>p</sub> = {fmt(d.Lp * 1e4, 3)} µm, W = {fmt(d.W * 1e4, 2)} µm
              </>
            }
          />
          <Readout label="Excess deep in the bulk Gτ" value={sci(G * tau, 3)} unit="cm⁻³" note={
              <>
                dark: n<sub>p0</sub> = {sci(d.np0, 2)} cm⁻³
              </>
            } />
          <Readout
            label={<Term id="low-injection">Low injection?</Term>}
            value={lowInj < 0.1 ? 'yes' : 'no'}
            note={
              <>
                Gτ / N<sub>A</sub> = {sci(lowInj, 2)}
                {lowInj >= 0.1 ? ': beyond the model (like slide 31)' : ''}
              </>
            }
          />
          <Readout
            label={
              <Term id="open-circuit-voltage">
                Open-circuit voltage V<sub>oc</sub>
              </Term>
            }
            value={fmt(Voc, 3)}
            unit="V"
            note={
              <>
                J<sub>0</sub> = {sci(J0, 2)} A/cm²
              </>
            }
          />
          <Readout
            label={
              <>
                Current density J(V<sub>a</sub>)
              </>
            }
            value={fmt(J * 1e3, 3)}
            unit="mA/cm²"
            note={state}
          />
        </>
      }
      formulas={[
        {
          tex: '\\begin{aligned} p_n(x) &= p_{n0} + G\\tau_p \\\\ &\\quad + \\left[p_{na} - p_{n0} - G\\tau_p\\right] \\\\ &\\qquad \\times e^{-x/L_p} \\end{aligned}',
          label: 'Minority profile under light (slide 49, App. B.2)',
        },
        {
          tex: 'p_{na} = p_{n0}\\exp\\left(\\frac{qV_a}{k_BT}\\right)',
          label: 'Edge value: law of the junction (slides 12–14)',
        },
        {
          tex: 'J_{ph} = qG\\left(L_n + W + L_p\\right)',
          label: 'Photocurrent for uniform generation (eq. 8.34, slide 51)',
        },
      ]}
      caption={
        <>
          Lecture junction N<sub>A</sub> = 10¹⁶, N<sub>D</sub> = 10¹⁸ cm⁻³; sheet n<sub>i</sub>, D from the sheet mobilities (D<sub>n</sub> = {fmt(DN, 3)}, D<sub>p</sub> ={' '}
          {fmt(DP, 3)} cm²/s); long quasi-neutral regions. Schematic position axis as in week 4: three diffusion lengths per side, depletion region stretched. Log density axis.
        </>
      }
      notice={
        <>
          <p>
            <strong>Light lifts the minorities, not the majorities.</strong> Deep in the bulk the minority density rises to Gτ, many orders of magnitude above the dark value;
            the majority density barely moves. That is low injection, as long as Gτ stays well below the doping.
          </p>
          <p>
            <strong>The dip at the edges drives the photocurrent.</strong> At short circuit the minority density at each depletion edge stays at its equilibrium value: the field
            removes every carrier that arrives. The slope of the profile within about one diffusion length is the diffusion flow towards the junction. Carriers generated further
            away recombine before they get there, so only the shaded region L<sub>n</sub> + W + L<sub>p</sub> contributes.
          </p>
          <p>
            <strong>At V<sub>oc</sub> the profiles go flat.</strong> Raising the voltage raises the edge densities (law of the junction). At V<sub>oc</sub> they reach the bulk
            level: no gradient, no net flow, no current. Beyond V<sub>oc</sub> the edges lie above the bulk and carriers are injected, as in the dark diode.
          </p>
        </>
      }
    >
      <Plot
        ariaLabel={`Carrier densities in an illuminated junction at ${Va.toFixed(2)} volt; photocurrent ${(Jph * 1e3).toFixed(1)} milliampere per square centimetre`}
        x={{
          domain: [-U_END, U_END],
          label: <>Position (in diffusion lengths, L<sub>n</sub> left, L<sub>p</sub> right)</>,
          ticks: [-4, -3, -2, -1, 1, 2, 3, 4],
          format: (v) => (Math.abs(v) === 1 ? 'edge' : `${Math.abs(v) - 1} L`),
        }}
        y={{ domain: [1, 1e20], log: true, label: <>Density n, p</>, unit: 'cm⁻³' }}
        aspect={0.5}
        minHeight={280}
      >
        <Band x0={-U_EDGE - 1} x1={U_EDGE + 1} fill={C.washPhoton} />
        <Band x0={-U_EDGE} x1={U_EDGE} fill={C.wash} />
        <Line points={eq.n} color={C.electron} width={1.5} dash="5 4" opacity={0.6} />
        <Line points={eq.p} color={C.hole} width={1.5} dash="5 4" opacity={0.6} />
        <Line points={d.n} color={C.electron} width={2} />
        <Line points={d.p} color={C.hole} width={2} />
        <Dot x={-U_EDGE} y={d.npa} color={C.electron} r={5} />
        <Dot x={U_EDGE} y={d.pnb} color={C.hole} r={5} />
        <PlotLabel x={-U_END} y={1e20} dx={4} dy={4} valign="top">
          <Term id="p-type">p side</Term>
        </PlotLabel>
        <PlotLabel x={U_END} y={1e20} dx={-4} dy={4} anchor="end" valign="top">
          <Term id="n-type">n side</Term>
        </PlotLabel>
        <PlotLabel x={juncU} y={1} dy={-4} anchor="middle" valign="bottom">
          <Term id="space-charge-region">depletion</Term>
        </PlotLabel>
        <PlotLabel x={-U_END} y={d.np0 + G * tau} dx={4} dy={-4} valign="bottom" className="plot__label--plain">
          n ≈ Gτ<sub>n</sub>
        </PlotLabel>
        <PlotLabel x={U_END} y={d.pn0 + G * tau} dx={-4} dy={-4} anchor="end" valign="bottom" className="plot__label--plain">
          p ≈ Gτ<sub>p</sub>
        </PlotLabel>
      </Plot>
    </DiagramFrame>
  );
}
