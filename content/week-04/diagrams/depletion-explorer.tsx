import { useState } from 'react';
import { Band, C, DiagramFrame, HRule, Line, Plot, PlotLabel, Readout, Segmented, Slider, Term, fmt, sci, usePlot, type Pt } from '@/diagrams/kit';
import type { DiagramMeta } from '@/lib/types';
import { builtInVoltage, junctionProfiles, maxField } from '@/physics/junction';
import { intrinsicDensity } from '@/physics/semiconductor';
import { Q } from '@/physics/constants';

type NiChoice = 'lecture' | 'sheet';
const NI = { lecture: 1.5e10, sheet: intrinsicDensity() };

/**
 * The two charge blocks of slide 39, drawn to scale but with a minimum of 3 px in each direction, so that a
 * thin, tall block (heavily doped side) and a wide, low block (lightly doped side) both stay visible.
 */
function ChargeBlocks({ lp, ln, NA, ND }: { lp: number; ln: number; NA: number; ND: number }) {
  const { x, y } = usePlot();
  const y0 = y(0);
  const blk = (xa: number, xb: number, v: number, fill: string) => {
    let a = x(xa);
    let b = x(xb);
    if (b - a < 3) xa < 0 ? (a = b - 3) : (b = a + 3);
    const yv = y(v);
    const h = Math.max(3, Math.abs(yv - y0));
    return <rect x={a} width={b - a} y={v > 0 ? y0 - h : y0} height={h} fill={fill} fillOpacity={0.85} />;
  };
  return (
    <g>
      {blk(-lp, 0, -NA, C.hole)}
      {blk(0, ln, ND, C.electron)}
    </g>
  );
}

export default function DepletionExplorer({ meta }: { meta: DiagramMeta }) {
  const [logNA, setLogNA] = useState(16);
  const [logND, setLogND] = useState(18);
  const [Va, setVa] = useState(0);
  const [niChoice, setNi] = useState<NiChoice>('lecture');
  const NA = 10 ** logNA;
  const ND = 10 ** logND;
  const ni = NI[niChoice];
  const Vbi = builtInVoltage(NA, ND, ni);
  const Vd = Vbi - Va;
  const P = junctionProfiles(Vd, NA, ND);
  const xiMax = maxField(Vd, NA, ND);

  // x range: fixed per doping (widest case V_a = −2 V), in µm
  const Pw = junctionProfiles(Vbi + 2, NA, ND);
  const X = Math.max(Pw.lp, Pw.ln) * 1.25;
  const Xum = X * 1e4;
  const xs: number[] = [-X, -P.lp - 1e-12, -P.lp];
  for (let i = 1; i < 80; i++) xs.push(-P.lp + (P.lp * i) / 80);
  xs.push(0);
  for (let i = 1; i < 80; i++) xs.push((P.ln * i) / 80);
  xs.push(P.ln, P.ln + 1e-12, X);
  const field: Pt[] = xs.map((x) => [x * 1e4, P.field(x) / 1e4]);
  const psi: Pt[] = xs.map((x) => [x * 1e4, P.psi(x)]);
  const Nmax = Math.max(NA, ND);
  const fieldMin = -maxField(Vbi + 2, NA, ND) / 1e4;
  const xAxis = (label: boolean) => ({
    domain: [-Xum, Xum] as [number, number],
    label: label ? <>Position x (p side left, junction at 0)</> : '',
    unit: label ? 'µm' : undefined,
  });
  const lecture = logNA === 16 && logND === 18 && Va === 0 && niChoice === 'lecture';

  return (
    <DiagramFrame
      meta={meta}
      ctx="junction"
      controls={
        <>
          <Slider
            label={
              <Term id="acceptor">
                Acceptors N<sub>A</sub> (p side)
              </Term>
            }
            value={logNA}
            min={14}
            max={19}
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
          <Slider
            label={
              <>
                Applied voltage V<sub>a</sub>
              </>
            }
            value={Va}
            min={-2}
            max={0.6}
            step={0.01}
            unit="V"
            onChange={setVa}
            format={(v) => v.toFixed(2)}
            marks={[{ value: 0, label: 'equilibrium' }]}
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
              { value: 'lecture', label: '1.5 × 10¹⁰ (ex. 8.1)' },
              { value: 'sheet', label: '9.5 × 10⁹ (sheet)' },
            ]}
          />
        </>
      }
      readouts={
        <>
          <Readout
            label={
              <Term id="built-in-voltage">
                V<sub>bi</sub>
              </Term>
            }
            value={fmt(Vbi, 3)}
            unit="V"
            note={lecture ? 'ex. 8.1: 0.81 V' : undefined}
          />
          <Readout
            label={
              <Term id="depletion-width">
                W = l<sub>p</sub> + l<sub>n</sub>
              </Term>
            }
            value={fmt(P.W * 1e4, 3)}
            unit="µm"
            emphasis
            note={lecture ? 'ex. 8.1: 0.325 µm' : undefined}
          />
          <Readout
            label={
              <>
                l<sub>p</sub> | l<sub>n</sub>
              </>
            }
            value={`${fmt(P.lp * 1e4, 3)} | ${fmt(P.ln * 1e4, 3)}`}
            unit="µm"
            note={`${fmt((100 * P.lp) / P.W, 3)} % on the p side`}
          />
          <Readout
            label={
              <>
                ξ<sub>max</sub> (at x = 0)
              </>
            }
            value={sci(xiMax, 3)}
            unit="V/cm"
            emphasis
            note={lecture ? 'slide 43: 4.99 × 10⁴ V/cm' : undefined}
          />
          <Readout
            label={
              <>
                Charge per area qN<sub>A</sub>l<sub>p</sub> = qN<sub>D</sub>l<sub>n</sub>
              </>
            }
            value={sci(Q * NA * P.lp, 3)}
            unit="C/cm²"
          />
          <Readout
            label={
              <>
                Check: ½ ξ<sub>max</sub>W
              </>
            }
            value={fmt((xiMax * P.W) / 2, 3)}
            unit="V"
            note={
              <>
                = V<sub>bi</sub> − V<sub>a</sub>
              </>
            }
          />
        </>
      }
      formulas={[
        {
          tex: '\\frac{\\mathrm{d}^2\\psi}{\\mathrm{d}x^2} = -\\frac{\\mathrm{d}\\xi}{\\mathrm{d}x} = -\\frac{\\rho}{\\epsilon_r\\epsilon_0}',
          label: "Poisson's equation (eq. 8.4, slide 40)",
        },
        { tex: 'N_Al_p = N_Dl_n', label: 'Charge balance (eq. 8.8)' },
        {
          tex: 'W = \\sqrt{\\frac{2\\epsilon_r\\epsilon_0}{q}V_{bi}\\left(\\frac{1}{N_A} + \\frac{1}{N_D}\\right)}',
          label: (
            <>
              Eq. 8.18 (V<sub>bi</sub> → V<sub>bi</sub> − V<sub>a</sub> under bias)
            </>
          ),
        },
        {
          tex: '\\xi_{\\max} = \\sqrt{\\frac{2q}{\\epsilon_r\\epsilon_0}V_{bi}\\frac{N_AN_D}{N_A + N_D}}',
          label: 'Eq. 8.19',
        },
      ]}
      caption={
        <>
          Depletion approximation, step junction, ε<sub>r</sub> = 11.7. The charge blocks are drawn to scale but at least 3 px wide and tall. The x range is fixed per doping so you
          can see the region grow and shrink with V<sub>a</sub>.
        </>
      }
      notice={
        <>
          <p>
            <strong>Integrate twice.</strong> Constant charge → straight-line field → parabolic potential. The field is a triangle with its peak at the junction, and the potential
            step equals the triangle's area, ½ ξ<sub>max</sub>W.
          </p>
          <p>
            <strong>Equal charge, unequal width.</strong> The two blocks hold the same charge per area. With N<sub>D</sub> = 100 N<sub>A</sub> the n block is 100 times taller and
            100 times narrower: 99 % of W lies in the lightly doped p side. Make both sides equal and the region becomes symmetric.
          </p>
          <p>
            <strong>Doping both sides up</strong> makes the region thinner and the field stronger: 10¹⁷/10¹⁷ cm⁻³ gives the same V<sub>bi</sub> (0.81 V) as the lecture junction but
            W = 0.14 µm and ξ<sub>max</sub> = 1.1 × 10⁵ V/cm. Reverse bias widens the region, forward bias narrows it.
          </p>
        </>
      }
    >
      <div>
        <Plot
          ariaLabel={`Space-charge density: minus q N A on the p side, plus q N D on the n side`}
          x={xAxis(false)}
          y={{
            domain: [-1.15 * Nmax, 1.15 * Nmax],
            label: 'Charge density ρ/q',
            unit: 'cm⁻³',
            format: (v) => (v === 0 ? '0' : sci(v, 1)),
            tickCount: 3,
          }}
          aspect={0.3}
          minHeight={150}
          maxHeight={190}
          margin={{ left: 74, bottom: 16 }}
        >
          <Band x0={-P.lp * 1e4} x1={P.ln * 1e4} fill={C.wash} />
          <HRule y={0} color={C.axis} dash="" width={1} />
          <ChargeBlocks lp={P.lp * 1e4} ln={P.ln * 1e4} NA={NA} ND={ND} />
          <PlotLabel x={-P.lp * 1e4} y={-NA} dx={-4} dy={2} anchor="end" valign="top" className="plot__label--plain">
            −qN<sub>A</sub>
          </PlotLabel>
          <PlotLabel x={P.ln * 1e4} y={ND} dx={6} dy={-2} valign="top" className="plot__label--plain">
            +qN<sub>D</sub>
          </PlotLabel>
          <PlotLabel x={-Xum} y={1.15 * Nmax} dx={4} dy={4} valign="top">
            <Term id="p-type">p-type</Term>
          </PlotLabel>
          <PlotLabel x={Xum} y={-1.15 * Nmax} dx={-4} dy={-4} anchor="end" valign="bottom">
            <Term id="n-type">n-type</Term>
          </PlotLabel>
        </Plot>
        <Plot
          ariaLabel={`Electric field: triangle with maximum magnitude ${xiMax.toExponential(2)} volt per centimetre at the junction`}
          x={xAxis(false)}
          y={{
            domain: [fieldMin * 1.1, -fieldMin * 0.12],
            label: <Term id="electric-field">Field ξ</Term>,
            unit: '10⁴ V/cm',
            tickCount: 4,
          }}
          aspect={0.34}
          minHeight={160}
          maxHeight={210}
          margin={{ left: 74, bottom: 16 }}
          hover={{
            series: [
              {
                label: 'ξ',
                color: C.accent,
                points: field,
                format: (v) => `${fmt(v * 1e4, 3)} V/cm`,
              },
            ],
            xFormat: (v) => `${fmt(v, 3)} µm`,
          }}
        >
          <Band x0={-P.lp * 1e4} x1={P.ln * 1e4} fill={C.wash} />
          <HRule y={0} color={C.axis} dash="" width={1} />
          <Line points={field} color={C.accent} width={2} />
          <PlotLabel x={0} y={-xiMax / 1e4} dx={6} dy={4} valign="top" className="plot__label--plain">
            ξ<sub>max</sub>
          </PlotLabel>
        </Plot>
        <Plot
          ariaLabel={`Electrostatic potential rising from 0 to ${Vd.toFixed(2)} volt across the depletion region`}
          x={xAxis(true)}
          y={{
            domain: [-0.1, Vbi + 2.1],
            label: <Term id="electrostatic-potential">Potential ψ</Term>,
            unit: 'V',
            tickCount: 4,
          }}
          aspect={0.34}
          minHeight={170}
          maxHeight={220}
          margin={{ left: 74 }}
          hover={{
            series: [
              {
                label: 'ψ',
                color: C.aux,
                points: psi,
                format: (v) => `${fmt(v, 3)} V`,
              },
            ],
            xFormat: (v) => `${fmt(v, 3)} µm`,
          }}
        >
          <Band x0={-P.lp * 1e4} x1={P.ln * 1e4} fill={C.wash} />
          <HRule y={Vd} />
          <Line points={psi} color={C.aux} width={2} />
          <PlotLabel x={Xum} y={Vd} dx={-4} dy={-4} anchor="end" valign="bottom" className="plot__label--plain">
            V<sub>bi</sub> − V<sub>a</sub> = {fmt(Vd, 3)} V
          </PlotLabel>
        </Plot>
      </div>
    </DiagramFrame>
  );
}
