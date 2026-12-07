import { useMemo, useState } from 'react';
import { Area, Band, C, DiagramFrame, Dot, HRule, Legend, Line, Plot, PlotLabel, Readout, Slider, Term, VRule, fmt, sample, sci, type Pt } from '@/diagrams/kit';
import type { DiagramMeta } from '@/lib/types';
import { SI_300K } from '@/physics/constants';
import { idealCellParameters, illuminatedJ, illuminatedMinorityProfile, photocurrentUniform } from '@/physics/cell';
import { junctionBands, saturationCurrent, vT } from '@/physics/junction';
import { intrinsicDensity } from '@/physics/semiconductor';
import { diffusionLength, einsteinD } from '@/physics/transport';

/** Lecture junction (N_A = 1e16, N_D = 1e18 cm⁻³), sheet constants, τ = 10 µs on both sides, long quasi-neutral regions. */
const NA = 1e16;
const ND = 1e18;
const NI = intrinsicDensity();
const EG = SI_300K['EG-Si'];
const TAU = 10e-6;
const LN = diffusionLength(einsteinD(SI_300K['mun-Si']), TAU);
const LP = diffusionLength(einsteinD(SI_300K['mup-Si']), TAU);
const DN = einsteinD(SI_300K['mun-Si']);
const DP = einsteinD(SI_300K['mup-Si']);
const NP0 = (NI * NI) / NA;
const PN0 = (NI * NI) / ND;
const J0 = saturationCurrent(NI, DN, LN, NA, DP, LP, ND);
/** G that gives J_ph ≈ 35 mA/cm² (a typical c-Si cell under one sun). */
const G_SUN = 0.035 / photocurrentUniform(1, LN, 0, LP);
const V_MAX = 0.75;

/** Schematic x: p region u ∈ [−4, −1] (3 L_n), depletion region u ∈ [−1, 1] (stretched), n region u ∈ [1, 4] (3 L_p). */
function bands(V: number, G: number) {
  const b = junctionBands(V, NA, ND);
  const ec: Pt[] = [];
  const efn: Pt[] = [];
  const efp: Pt[] = [];
  const ecP = b.Ec(-1);
  const ecN = b.Ec(1);
  for (let i = 0; i <= 60; i++) {
    const u = -4 + (3 * i) / 60;
    const n = illuminatedMinorityProfile(NP0, G, TAU, LN, V, (-1 - u) * LN);
    ec.push([u, ecP]);
    efn.push([u, vT() * Math.log(n / NP0)]);
    efp.push([u, 0]);
  }
  for (let i = 1; i < 80; i++) {
    const u = -1 + (2 * i) / 80;
    const x = -b.lp + ((u + 1) / 2) * b.W;
    ec.push([u, b.Ec(x)]);
    efn.push([u, V]);
    efp.push([u, 0]);
  }
  for (let i = 0; i <= 60; i++) {
    const u = 1 + (3 * i) / 60;
    const p = illuminatedMinorityProfile(PN0, G, TAU, LP, V, (u - 1) * LP);
    ec.push([u, ecN]);
    efn.push([u, V]);
    efp.push([u, V - vT() * Math.log(p / PN0)]);
  }
  const ev: Pt[] = ec.map(([u, e]) => [u, e - EG] as const);
  return { b, ec, ev, efn, efp, ecP, ecN };
}

export default function LightBands({ meta }: { meta: DiagramMeta }) {
  const [V, setV] = useState(0);
  const [logSuns, setLogSuns] = useState(0);
  const G = G_SUN * 10 ** logSuns;
  const Jph = photocurrentUniform(G, LN, 0, LP);
  const cell = idealCellParameters(J0, Jph);
  const { b, ec, ev, efn, efp, ecP } = bands(V, G);
  const J = illuminatedJ(V, J0, Jph);
  const top = ecP + 0.18;
  const bottom = ecP - EG - b.Vbi - 0.12;
  const [state, stateNote] =
    V < 0.004
      ? ['short circuit', 'full photocurrent, no power']
      : Math.abs(V - cell.Voc) < 0.006
        ? ['open circuit', 'flat quasi-Fermi levels, no current']
        : Math.abs(V - cell.Vmpp) < 0.006
          ? ['maximum power', 'the largest J·V']
          : V < cell.Voc
            ? ['load', 'the cell delivers power']
            : ['beyond Voc', 'a power supply drives current in (LED-like)'];
  const jv = useMemo(() => sample((v) => illuminatedJ(v, J0, Jph) * 1e3, 0, V_MAX + 0.05, 240), [Jph]);
  const pv = useMemo(() => sample((v) => -v * illuminatedJ(v, J0, Jph) * 1e3, 0, cell.Voc, 160), [Jph, cell.Voc]);
  const jMax = Math.max(40, cell.Jsc * 1e3 * 1.15);

  return (
    <DiagramFrame
      meta={meta}
      ctx="junction"
      layout="below"
      legend={
        <Legend
          items={[
            {
              label: (
                <>
                  band edges E<sub>C</sub>, E<sub>V</sub>
                </>
              ),
              color: C.ink,
            },
            {
              label: (
                <>
                  quasi-Fermi level of electrons E<sub>Fn</sub>
                </>
              ),
              color: C.electron,
              dash: true,
            },
            {
              label: (
                <>
                  quasi-Fermi level of holes E<sub>Fp</sub>
                </>
              ),
              color: C.hole,
              dash: true,
            },
          ]}
        />
      }
      controls={
        <>
          <Slider
            label={
              <>
                Load voltage V<sub>load</sub>
              </>
            }
            value={V}
            min={0}
            max={V_MAX}
            step={0.002}
            unit="V"
            onChange={setV}
            format={(v) => v.toFixed(3)}
            marks={[
              { value: 0, label: 'short circuit' },
              { value: cell.Vmpp, label: 'MPP' },
              { value: cell.Voc, label: 'open circuit' },
            ]}
          />
          <Slider
            label={<Term id="irradiance">Light intensity</Term>}
            value={logSuns}
            min={-2}
            max={1}
            step={0.05}
            unit="suns"
            onChange={setLogSuns}
            format={(v) => fmt(10 ** v, 2)}
            marks={[{ value: 0, label: '1 sun' }]}
          />
        </>
      }
      readouts={
        <>
          <Readout label="Operating point" value={state} note={stateNote} />
          <Readout
            label={
              <>
                Barrier q(V<sub>bi</sub> − V<sub>load</sub>)
              </>
            }
            value={fmt(b.Vbi - V, 3)}
            unit="eV"
            emphasis
            note={
              <>
                <Term id="built-in-voltage">
                  V<sub>bi</sub>
                </Term>{' '}
                = {fmt(b.Vbi, 3)} V
              </>
            }
          />
          <Readout
            label={
              <>
                E<sub>Fn</sub> − E<sub>Fp</sub> at the contacts
              </>
            }
            value={fmt(V, 3)}
            unit="eV"
            note={
              <>
                = qV<sub>load</sub>; at open circuit = qV<sub>oc</sub> = {fmt(cell.Voc, 3)} eV
              </>
            }
          />
          <Readout
            label={
              <>
                Current J and power P
              </>
            }
            value={`${fmt(J * 1e3, 3)} mA/cm²`}
            note={`P = ${fmt(-V * J * 1e3, 3)} mW/cm² delivered`}
          />
          <Readout
            label={<Term id="photocurrent-density">Photocurrent</Term>}
            value={fmt(Jph * 1e3, 3)}
            unit="mA/cm²"
            note={`G = ${sci(G, 2)} cm⁻³s⁻¹`}
          />
        </>
      }
      formulas={[
        { tex: 'qV_{oc} = E_{FN\\text{-}n} - E_{FP\\text{-}p}', label: 'Open circuit: the splitting of the quasi-Fermi levels (slide 72)' },
        { tex: 'E_{Fn} - E_{Fp} = k_BT\\ln\\left(\\frac{np}{n_i^2}\\right)', label: 'Local splitting from the densities (week 2)' },
        { tex: 'J_n = \\mu_nn\\frac{\\mathrm{d}E_{Fn}}{\\mathrm{d}x}', label: 'A sloped quasi-Fermi level carries current (eq. 8.30)' },
      ]}
      caption={
        <>
          Lecture doping N<sub>A</sub> = 10¹⁶, N<sub>D</sub> = 10¹⁸ cm⁻³, τ = 10 µs, sheet constants (J<sub>0</sub> = {sci(J0, 2)} A/cm²); 1 sun ≈ 35 mA/cm². Energies relative to E
          <sub>Fp</sub> at the p contact. Schematic position axis: three diffusion lengths per side (L<sub>n</sub> = {fmt(LN * 1e4, 3)} µm, L<sub>p</sub> = {fmt(LP * 1e4, 3)} µm),
          depletion region stretched. Quasi-Fermi levels from the long-base minority profiles (App. B.2), flat across the depletion region. The lecture's simulation (slides
          57–65) uses a thin 2 µm device, so its levels look flatter.
        </>
      }
      notice={
        <>
          <p>
            <strong>Short circuit: the barrier is untouched.</strong> The step in E<sub>C</sub> is still qV<sub>bi</sub>. But the minority quasi-Fermi levels split away in the
            bulk (light!) and bend back towards the junction: that slope is the photocurrent flowing out.
          </p>
          <p>
            <strong>A load lowers the barrier.</strong> The load voltage works like a forward bias: the step shrinks to q(V<sub>bi</sub> − V<sub>load</sub>) and the
            quasi-Fermi levels at the contacts separate by qV<sub>load</sub>. More carriers recombine, less current flows.
          </p>
          <p>
            <strong>Open circuit: flat and split by qV<sub>oc</sub>.</strong> With no current, nothing may slope: E<sub>Fn</sub> and E<sub>Fp</sub> are flat and qV
            <sub>oc</sub> apart. The voltmeter reads this splitting. Beyond V<sub>oc</sub> the bulk splitting is smaller than at the junction: carriers are injected, and the
            cell consumes power.
          </p>
        </>
      }
    >
      <Plot
        ariaLabel={`Band diagram of the illuminated junction at ${V.toFixed(2)} volt: barrier ${(b.Vbi - V).toFixed(2)} electronvolt`}
        x={{
          domain: [-4, 4],
          label: <>Position (in diffusion lengths, p side left)</>,
          ticks: [-4, -3, -2, -1, 1, 2, 3, 4],
          format: (v) => (Math.abs(v) === 1 ? 'edge' : `${Math.abs(v) - 1} L`),
        }}
        y={{ domain: [bottom, top], label: 'Energy', unit: 'eV' }}
        aspect={0.55}
        minHeight={280}
        hover={{
          series: [
            { label: 'E_Fn', color: C.electron, points: efn, format: (v) => `${fmt(v, 3)} eV` },
            { label: 'E_Fp', color: C.hole, points: efp, format: (v) => `${fmt(v, 3)} eV` },
          ],
          xFormat: (v) => (Math.abs(v) <= 1 ? 'depletion region' : `${fmt(Math.abs(v) - 1, 2)} L from the edge`),
        }}
      >
        <Area points={ec} fill={C.cb} baseline={top} />
        <Area points={ev} fill={C.vb} baseline={bottom} />
        <Band x0={-1} x1={1} fill={C.wash} />
        <Line points={ec} color={C.ink} width={2} />
        <Line points={ev} color={C.ink} width={2} />
        <Line points={efp} color={C.hole} width={2} dash="7 4" />
        <Line points={efn} color={C.electron} width={2} dash="7 4" />
        <PlotLabel x={-4} y={ec[0][1]} dx={6} dy={-4} valign="bottom" className="plot__label--plain">
          E<sub>C</sub>
        </PlotLabel>
        <PlotLabel x={-4} y={ev[0][1]} dx={6} dy={4} valign="top" className="plot__label--plain">
          E<sub>V</sub>
        </PlotLabel>
        <PlotLabel x={-4} y={efn[0][1]} dx={6} dy={-3} valign="bottom" className="plot__label--plain">
          E<sub>Fn</sub>
        </PlotLabel>
        <PlotLabel x={-4} y={0} dx={6} dy={3} valign="top" className="plot__label--plain">
          E<sub>Fp</sub>
        </PlotLabel>
        <PlotLabel x={-2.5} y={top} dy={6} anchor="middle" valign="top">
          <Term id="p-type">p-type</Term>
        </PlotLabel>
        <PlotLabel x={2.5} y={top} dy={6} anchor="middle" valign="top">
          <Term id="n-type">n-type</Term>
        </PlotLabel>
      </Plot>
      <Plot
        ariaLabel={`Operating point on the J-V curve: ${V.toFixed(2)} volt, ${(J * 1e3).toFixed(1)} milliampere per square centimetre`}
        x={{ domain: [0, V_MAX + 0.05], label: 'Voltage V', unit: 'V' }}
        y={{ domain: [-jMax, jMax * 0.6], label: 'J, P', unit: 'mA/cm², mW/cm²' }}
        aspect={0.32}
        minHeight={170}
        maxHeight={230}
      >
        <HRule y={0} color={C.axis} dash="" width={1} />
        <Line points={pv} color={C.aux} width={2} />
        <Line points={jv.filter(([, y]) => y < jMax)} color={C.accent} width={2} />
        <VRule x={V} />
        <Dot x={V} y={J * 1e3} color={C.accent} />
        {V <= cell.Voc && <Dot x={V} y={-V * J * 1e3} color={C.aux} />}
        <PlotLabel x={0.02} y={-jMax} dy={-4} valign="bottom" className="plot__label--plain">
          J(V)
        </PlotLabel>
        <PlotLabel x={cell.Vmpp} y={cell.Pmax * 1e3} dx={-6} dy={-4} anchor="end" valign="bottom" className="plot__label--plain">
          P(V)
        </PlotLabel>
      </Plot>
    </DiagramFrame>
  );
}
