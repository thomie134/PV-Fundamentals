import { useState } from 'react';
import { Band, C, DiagramFrame, Dot, Legend, Line, Plot, PlotLabel, Readout, Segmented, Slider, Term, fmt, sci, type Pt } from '@/diagrams/kit';
import type { DiagramMeta } from '@/lib/types';
import { builtInVoltage, edgeMinority, junctionProfiles, minorityProfile, vT } from '@/physics/junction';
import { intrinsicDensity } from '@/physics/semiconductor';

type NiChoice = 'lecture' | 'sheet';
const NI = { lecture: 1.5e10, sheet: intrinsicDensity() };
/** Schematic x axis: p quasi-neutral region u ∈ [−4, −1] (distance in L_n), depletion region u ∈ [−1, 1] (not to scale), n region u ∈ [1, 4] (distance in L_p). */
const U_EDGE = 1;
const U_END = 4;

function profiles(Va: number, NA: number, ND: number, ni: number) {
  const Vbi = builtInVoltage(NA, ND, ni);
  const P = junctionProfiles(Vbi - Va, NA, ND);
  const np0 = (ni * ni) / NA;
  const pn0 = (ni * ni) / ND;
  const npa = edgeMinority(np0, Va);
  const pnb = edgeMinority(pn0, Va);
  const n: Pt[] = [];
  const p: Pt[] = [];
  // p side: d = −1 − u diffusion lengths from the depletion edge
  for (let i = 0; i <= 60; i++) {
    const u = -U_END + ((U_END - U_EDGE) * i) / 60;
    const dn = minorityProfile(np0, Va, -U_EDGE - u, 1) - np0;
    n.push([u, np0 + dn]);
    p.push([u, NA + Math.max(dn, 0)]);
  }
  // depletion region: with flat quasi-Fermi levels ln n and ln p are linear in ψ (n = n_i exp((E_Fn − E_i)/kT))
  const nR = ND + (pnb - pn0 > 0 ? pnb - pn0 : 0);
  const pL = NA + (npa - np0 > 0 ? npa - np0 : 0);
  for (let i = 1; i < 80; i++) {
    const u = -U_EDGE + (2 * U_EDGE * i) / 80;
    const xr = -P.lp + ((u + U_EDGE) / (2 * U_EDGE)) * P.W;
    const s = P.psi(xr) / (Vbi - Va);
    n.push([u, npa * (nR / npa) ** s]);
    p.push([u, pL * (pnb / pL) ** s]);
  }
  // n side
  for (let i = 0; i <= 60; i++) {
    const u = U_EDGE + ((U_END - U_EDGE) * i) / 60;
    const dp = minorityProfile(pn0, Va, u - U_EDGE, 1) - pn0;
    p.push([u, pn0 + dp]);
    n.push([u, ND + Math.max(dp, 0)]);
  }
  return { n, p, npa, pnb, np0, pn0, Vbi, P };
}

export default function InjectionProfiles({ meta }: { meta: DiagramMeta }) {
  const [Va, setVa] = useState(0.4);
  const [logNA, setLogNA] = useState(16);
  const [logND, setLogND] = useState(18);
  const [niChoice, setNi] = useState<NiChoice>('lecture');
  const NA = 10 ** logNA;
  const ND = 10 ** logND;
  const ni = NI[niChoice];
  const bias = profiles(Va, NA, ND, ni);
  const eq = profiles(0, NA, ND, ni);
  const factor = Math.exp(Va / vT());
  const lowInj = Math.max((bias.npa - bias.np0) / NA, (bias.pnb - bias.pn0) / ND);
  const juncU = -U_EDGE + (2 * U_EDGE * bias.P.lp) / bias.P.W;

  return (
    <DiagramFrame
      meta={meta}
      ctx="junction"
      layout="below"
      legend={
        <Legend
          items={[
            { label: 'electrons n (applied bias)', color: C.electron },
            { label: 'holes p (applied bias)', color: C.hole },
            { label: 'equilibrium (0 V)', color: C.ink2, dash: true },
          ]}
        />
      }
      controls={
        <>
          <Slider
            label={
              <>
                Applied voltage V<sub>a</sub>
              </>
            }
            value={Va}
            min={-0.3}
            max={0.75}
            step={0.01}
            unit="V"
            onChange={setVa}
            format={(v) => v.toFixed(2)}
            marks={[
              { value: 0, label: '0' },
              { value: 0.36, label: '0.36' },
              { value: 0.42, label: '0.42' },
              { value: 0.6, label: '0.6' },
            ]}
          />
          <Slider
            label={
              <Term id="acceptor">
                Acceptors N<sub>A</sub>
              </Term>
            }
            value={logNA}
            min={14}
            max={18}
            step={0.1}
            unit="cm⁻³"
            onChange={setLogNA}
            format={(v) => sci(10 ** v, 2)}
            marks={[{ value: 16, label: 'lecture' }]}
          />
          <Slider
            label={
              <Term id="donor">
                Donors N<sub>D</sub>
              </Term>
            }
            value={logND}
            min={14}
            max={19}
            step={0.1}
            unit="cm⁻³"
            onChange={setLogND}
            format={(v) => sci(10 ** v, 2)}
            marks={[{ value: 18, label: 'lecture' }]}
          />
          <Segmented
            label={
              <Term id="intrinsic-carrier-density">
                n<sub>i</sub>
              </Term>
            }
            value={niChoice}
            onChange={setNi}
            options={[
              { value: 'lecture', label: '1.5 × 10¹⁰' },
              { value: 'sheet', label: '9.5 × 10⁹ (sheet)' },
            ]}
          />
        </>
      }
      readouts={
        <>
          <Readout
            label={
              <>
                Boltzmann factor e
                <sup>
                  qV<sub>a</sub>/k<sub>B</sub>T
                </sup>
              </>
            }
            value={sci(factor, 3)}
          />
          <Readout
            label={
              <>
                Electrons at the p-side edge n<sub>p</sub>(−l<sub>p</sub>)
              </>
            }
            value={sci(bias.npa, 3)}
            unit="cm⁻³"
            emphasis
            note={
              <>
                equilibrium n<sub>p0</sub> = {sci(bias.np0, 3)}
              </>
            }
          />
          <Readout
            label={
              <>
                Holes at the n-side edge p<sub>n</sub>(l<sub>n</sub>)
              </>
            }
            value={sci(bias.pnb, 3)}
            unit="cm⁻³"
            emphasis
            note={
              <>
                equilibrium p<sub>n0</sub> = {sci(bias.pn0, 3)}
              </>
            }
          />
          <Readout
            label="Injected electrons : injected holes"
            value={fmt(bias.npa / bias.pnb, 3)}
            note={
              <>
                = N<sub>D</sub>/N<sub>A</sub>: the lightly doped side receives most
              </>
            }
          />
          <Readout
            label={<Term id="low-injection">Low injection?</Term>}
            value={lowInj < 0.1 ? 'yes' : 'no'}
            note={
              <>
                largest excess / majority = {sci(Math.max(lowInj, 1e-30), 2)}
                {lowInj >= 0.1 ? ': the simple model fails here' : ''}
              </>
            }
          />
        </>
      }
      formulas={[
        {
          tex: 'n_p(-l_p) = n_{p0}\\exp\\left(\\frac{qV_a}{k_BT}\\right)',
          label: 'Minority density at the depletion edge (eq. B.1)',
        },
        {
          tex: '\\Delta n_p(d) = \\Delta n_p(0)\\,e^{-d/L_n}',
          label: 'The excess decays into the quasi-neutral region (eq. B.8)',
        },
      ]}
      caption={
        <>
          Schematic position axis like slide 76 and book Fig. B.1: the <Term id="quasi-neutral-region">quasi-neutral regions</Term> are shown over three diffusion lengths, the
          depletion region (really ≈ 0.3 µm against L ≈ 100 µm) is stretched. Inside it n and p follow from flat quasi-Fermi levels. Log density axis.
        </>
      }
      notice={
        <>
          <p>
            <strong>Ten times per 60 mV.</strong> The minority densities at both depletion edges grow with e
            <sup>
              qV<sub>a</sub>/k<sub>B</sub>T
            </sup>
            : one decade for every 60 mV (marks at 0.36 and 0.42 V). The majority densities hardly move: low injection.
          </p>
          <p>
            <strong>Injection, then recombination.</strong> The injected excess decays over one diffusion length (e<sup>−1</sup> at the first grid step): the carriers recombine
            with majority carriers. The slope of that decay is a diffusion current, and the sum of both slopes at the edges is the diode current (next diagram).
          </p>
          <p>
            <strong>Reverse bias</strong> pulls the edge densities <em>below</em> equilibrium: the field sweeps away every minority carrier that diffuses to the edge. Their supply
            is tiny, so the reverse current is tiny.
          </p>
        </>
      }
    >
      <Plot
        ariaLabel={`Carrier densities across the junction at ${Va.toFixed(2)} volt: ${bias.npa.toExponential(1)} electrons at the p-side edge, ${bias.pnb.toExponential(1)} holes at the n-side edge`}
        x={{
          domain: [-U_END, U_END],
          label: <>Position (in diffusion lengths L)</>,
          ticks: [-4, -3, -2, -1, 1, 2, 3, 4],
          format: (v) => (Math.abs(v) === 1 ? 'edge' : `${Math.abs(v) - 1} L`),
        }}
        y={{
          domain: [1, 1e20],
          log: true,
          label: <>Density n, p</>,
          unit: 'cm⁻³',
        }}
        aspect={0.5}
        minHeight={280}
      >
        <Band x0={-U_EDGE} x1={U_EDGE} fill={C.wash} />
        <Line points={eq.n} color={C.electron} width={1.5} dash="5 4" opacity={0.6} />
        <Line points={eq.p} color={C.hole} width={1.5} dash="5 4" opacity={0.6} />
        <Line points={bias.n} color={C.electron} width={2} />
        <Line points={bias.p} color={C.hole} width={2} />
        <Dot x={-U_EDGE} y={bias.npa} color={C.electron} r={5} />
        <Dot x={U_EDGE} y={bias.pnb} color={C.hole} r={5} />
        <PlotLabel x={-U_END} y={1e20} dx={4} dy={4} valign="top">
          <Term id="p-type">p side</Term>
        </PlotLabel>
        <PlotLabel x={U_END} y={1e20} dx={-4} dy={4} anchor="end" valign="top">
          <Term id="n-type">n side</Term>
        </PlotLabel>
        <PlotLabel x={juncU} y={1} dy={-4} anchor="middle" valign="bottom">
          <Term id="space-charge-region">depletion</Term>
        </PlotLabel>
        <PlotLabel x={-U_EDGE} y={bias.npa} dx={-8} dy={-4} anchor="end" valign="bottom" className="plot__label--plain">
          n<sub>p</sub>(−l<sub>p</sub>)
        </PlotLabel>
        <PlotLabel x={U_EDGE} y={bias.pnb} dx={8} dy={-4} valign="bottom" className="plot__label--plain">
          p<sub>n</sub>(l<sub>n</sub>)
        </PlotLabel>
      </Plot>
    </DiagramFrame>
  );
}
