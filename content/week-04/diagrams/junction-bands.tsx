import { useMemo, useState } from 'react';
import { Area, C, DiagramFrame, Legend, Line, Plot, PlotLabel, Readout, Slider, Term, VRule, fmt, sci, type Pt } from '@/diagrams/kit';
import type { DiagramMeta } from '@/lib/types';
import { SI_300K } from '@/physics/constants';
import { depletionSides, junctionBands, maxField } from '@/physics/junction';

const EG = SI_300K['EG-Si'];
const VA_MIN = -1;

/** Sample a function of x (cm) on the regions [−X, −l_p], [−l_p, 0], [0, l_n], [l_n, X]; returns µm. */
function sampleJunction(f: (xcm: number) => number, lp: number, ln: number, X: number): Pt[] {
  const xs: number[] = [-X, -lp];
  for (let i = 1; i < 60; i++) xs.push(-lp + (lp * i) / 60);
  xs.push(0);
  for (let i = 1; i < 60; i++) xs.push((ln * i) / 60);
  xs.push(ln, X);
  return xs.map((x) => [x * 1e4, f(x)] as const);
}

export default function JunctionBands({ meta }: { meta: DiagramMeta }) {
  const [Va, setVa] = useState(0);
  const [logNA, setLogNA] = useState(16);
  const [logND, setLogND] = useState(18);
  const NA = 10 ** logNA;
  const ND = 10 ** logND;

  const b = junctionBands(Va, NA, ND);
  // Fixed x range per doping (from the widest case, V_a = −1 V), so the picture does not rescale while biasing.
  const X = useMemo(() => {
    const s = depletionSides(b.Vbi - VA_MIN, NA, ND);
    return Math.max(s.lp, s.ln) * 1.35;
  }, [NA, ND, b.Vbi]);
  const Xum = X * 1e4;

  const ec = sampleJunction(b.Ec, b.lp, b.ln, X);
  const ev = sampleJunction(b.Ev, b.lp, b.ln, X);
  const top = EG - b.E2 + 0.2;
  const bottom = -b.E2 - (b.Vbi - VA_MIN) - 0.15;
  const efp: Pt[] = [
    [-Xum, 0],
    [b.ln * 1e4, 0],
  ];
  const efn: Pt[] = [
    [-b.lp * 1e4, Va],
    [Xum, Va],
  ];
  const regime = Va > 0.02 ? 'forward' : Va < -0.02 ? 'reverse' : 'equilibrium';

  return (
    <DiagramFrame
      meta={meta}
      ctx="junction"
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
              label:
                regime === 'equilibrium' ? (
                  <>
                    Fermi level E<sub>F</sub>
                  </>
                ) : (
                  <>
                    quasi-Fermi level of electrons E<sub>Fn</sub>
                  </>
                ),
              color: C.electron,
              dash: true,
            },
            ...(regime === 'equilibrium'
              ? []
              : [
                  {
                    label: (
                      <>
                        quasi-Fermi level of holes E<sub>Fp</sub>
                      </>
                    ),
                    color: C.hole,
                    dash: true,
                  },
                ]),
            {
              label: (
                <>
                  edges of the <Term id="space-charge-region">depletion region</Term>
                </>
              ),
              color: C.ink2,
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
                Applied voltage V<sub>a</sub>
              </>
            }
            value={Va}
            min={VA_MIN}
            max={0.7}
            step={0.01}
            unit="V"
            onChange={setVa}
            format={(v) => v.toFixed(2)}
            marks={[
              { value: -1, label: '−1 V' },
              { value: 0, label: '0' },
              { value: 0.5, label: '0.5 V' },
            ]}
          />
          <Slider
            label={
              <Term id="acceptor">
                Acceptors N<sub>A</sub> (p side)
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
                Donors N<sub>D</sub> (n side)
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
        </>
      }
      readouts={
        <>
          <Readout
            label={
              <Term id="built-in-voltage">
                Built-in voltage V<sub>bi</sub>
              </Term>
            }
            value={fmt(b.Vbi, 3)}
            unit="V"
            note={
              <>
                E<sub>G</sub> − {fmt(b.E1, 3)} − {fmt(b.E2, 3)} eV
              </>
            }
          />
          <Readout
            label={
              <>
                Barrier q(V<sub>bi</sub> − V<sub>a</sub>)
              </>
            }
            value={fmt(b.Vd, 3)}
            unit="eV"
            emphasis
            note={regime === 'forward' ? 'lowered: diffusion wins' : regime === 'reverse' ? 'raised: only minority drift' : 'drift and diffusion balance'}
          />
          <Readout
            label={<Term id="depletion-width">Depletion width W</Term>}
            value={fmt(b.W * 1e4, 3)}
            unit="µm"
            note={
              <>
                l<sub>p</sub> = {fmt(b.lp * 1e4, 3)} µm, l<sub>n</sub> = {fmt(b.ln * 1e4, 3)} µm
              </>
            }
          />
          <Readout
            label={
              <>
                Maximum field ξ<sub>max</sub>
              </>
            }
            value={sci(maxField(b.Vd, NA, ND), 3)}
            unit="V/cm"
          />
          <Readout
            label={
              <>
                E<sub>Fn</sub> − E<sub>Fp</sub>
              </>
            }
            value={fmt(Va, 2)}
            unit="eV"
            note={
              <>
                = qV<sub>a</sub>
              </>
            }
          />
        </>
      }
      formulas={[
        {
          tex: '\\begin{aligned} qV_{bi} &= E_G - (E_C - E_F)_n \\\\ &\\quad - (E_F - E_V)_p \\end{aligned}',
          label: 'From the band diagram (eq. 8.14, slide 38)',
        },
        {
          tex: 'V_{bi} = \\frac{k_BT}{q}\\ln\\left(\\frac{N_AN_D}{n_i^2}\\right)',
          label: 'Eq. 8.16 (on the sheet)',
        },
        {
          tex: '\\begin{aligned} W &= \\sqrt{\\frac{2\\epsilon_r\\epsilon_0}{q}V_d\\left(\\frac{1}{N_A} + \\frac{1}{N_D}\\right)} \\\\ V_d &= V_{bi} - V_a \\end{aligned}',
          label: (
            <>
              Eq. 8.18 with V<sub>d</sub> = V<sub>bi</sub> − V<sub>a</sub> (slide 73)
            </>
          ),
        },
      ]}
      caption={
        <>
          Energies relative to E<sub>Fp</sub> on the p side; sheet constants (E
          <sub>G</sub> = 1.12 eV, N<sub>C</sub>, N<sub>V</sub>), so V<sub>bi</sub> = 0.836 V for the lecture doping (0.81 V with n<sub>i</sub> = 1.5 × 10¹⁰). Depletion
          approximation; quasi-Fermi levels drawn flat through the depletion region (the lecture's simulations, slides 57–64, show the same apart from small bends near the
          contacts).
        </>
      }
      notice={
        <>
          <p>
            <strong>One level, then two.</strong> At 0 V the Fermi level is one flat line through the whole device: thermal equilibrium. Under bias it splits into E<sub>Fn</sub>{' '}
            and E<sub>Fp</sub>, exactly qV
            <sub>a</sub> apart. The voltage you apply <em>is</em> the quasi-Fermi-level splitting.
          </p>
          <p>
            <strong>The barrier carries the voltage.</strong> The band step shrinks to q(V<sub>bi</sub> − V<sub>a</sub>) in forward bias and grows in reverse bias; the flat
            quasi-neutral parts do not change. That is why the applied voltage appears across the depletion region only.
          </p>
          <p>
            <strong>Width follows the square root.</strong> W ∝ √(V<sub>bi</sub> − V<sub>a</sub>): reverse bias of about 2.4 V doubles it, forward bias shrinks it. Make one side
            much more heavily doped and nearly all of the bending (and the width) moves to the lightly doped side.
          </p>
        </>
      }
    >
      <Plot
        ariaLabel={`Band diagram of a p-n junction at ${Va.toFixed(2)} volt: barrier ${b.Vd.toFixed(2)} electronvolt, depletion width ${(b.W * 1e4).toFixed(2)} micrometre`}
        x={{
          domain: [-Xum, Xum],
          label: <>Position x (p side left, junction at 0)</>,
          unit: 'µm',
        }}
        y={{ domain: [bottom, top], label: 'Energy', unit: 'eV' }}
        aspect={0.7}
        hover={{
          series: [
            {
              label: 'E_C',
              color: C.ink,
              points: ec,
              format: (v) => `${fmt(v, 3)} eV`,
            },
            {
              label: 'E_V',
              color: C.ink,
              points: ev,
              format: (v) => `${fmt(v, 3)} eV`,
            },
          ],
          xFormat: (v) => `${fmt(v, 3)} µm`,
        }}
      >
        <Area points={ec} fill={C.cb} baseline={top} />
        <Area points={ev} fill={C.vb} baseline={bottom} />
        <VRule x={-b.lp * 1e4} />
        <VRule x={b.ln * 1e4} />
        <Line points={ec} color={C.ink} width={2} />
        <Line points={ev} color={C.ink} width={2} />
        <Line points={efp} color={regime === 'equilibrium' ? C.electron : C.hole} width={2} dash="7 4" />
        <Line points={efn} color={C.electron} width={2} dash="7 4" />
        <PlotLabel x={-Xum} y={b.Ec(-X)} dx={6} dy={-4} valign="bottom" className="plot__label--plain">
          E<sub>C</sub>
        </PlotLabel>
        <PlotLabel x={-Xum} y={b.Ev(-X)} dx={6} dy={4} valign="top" className="plot__label--plain">
          E<sub>V</sub>
        </PlotLabel>
        <PlotLabel x={-Xum} y={0} dx={6} dy={-3} valign="bottom" className="plot__label--plain">
          {regime === 'equilibrium' ? (
            <>
              E<sub>F</sub>
            </>
          ) : (
            <>
              E<sub>Fp</sub>
            </>
          )}
        </PlotLabel>
        {regime !== 'equilibrium' && (
          <PlotLabel x={Xum} y={Va} dx={-6} dy={-3} anchor="end" valign="bottom" className="plot__label--plain">
            E<sub>Fn</sub>
          </PlotLabel>
        )}
        <PlotLabel x={-Xum * 0.6} y={top} dy={6} anchor="middle" valign="top">
          <Term id="p-type">p-type</Term>
        </PlotLabel>
        <PlotLabel x={Xum * 0.6} y={top} dy={6} anchor="middle" valign="top">
          <Term id="n-type">n-type</Term>
        </PlotLabel>
      </Plot>
    </DiagramFrame>
  );
}
