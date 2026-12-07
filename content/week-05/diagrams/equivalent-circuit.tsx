import { useMemo, useState } from 'react';
import { C, DiagramFrame, Dot, HRule, Legend, Line, Plot, PlotLabel, Readout, Slider, Term, Toggle, VRule, fmt, sample, sci, type Pt } from '@/diagrams/kit';
import type { DiagramMeta } from '@/lib/types';
import { circuitCurrent, circuitParameters, inverseSlope, type CircuitParams } from '@/physics/cell';
import { vT } from '@/physics/junction';

/** Cell like lecture slides 79–80: J_ph = 40 mA/cm², J_0 = 1.5e-13 A/cm² (V_oc ≈ 0.68 V). Area 1 cm², so R in Ω·cm² and currents in A. */
const JPH = 0.04;
const J01 = 1.5e-13;
const J02 = 1e-8;
const V_MAX = 0.8;
const IDEAL: CircuitParams = { diodes: [{ I0: J01, n: 1 }], Iph: JPH, Rs: 0, Rp: Infinity };

function Schematic({ Iph, Id, Ish, I, V, Vj }: { Iph: number; Id: number; Ish: number; I: number; V: number; Vj: number }) {
  const ink = 'var(--dg-ink)';
  const ink2 = 'var(--dg-ink-2)';
  const mA = (x: number) => `${fmt(x * 1e3, 3)} mA`;
  const yT = 26;
  const yB = 124;
  return (
    <svg viewBox="0 0 400 150" width="100%" style={{ maxWidth: 520, display: 'block', margin: '0 auto' }} role="img" aria-label={`Equivalent circuit: photocurrent ${mA(Iph)}, diode ${mA(Id)}, shunt ${mA(Ish)}, to the load ${mA(-I)}`}>
      <g stroke={ink} strokeWidth={1.6} fill="none">
        {/* rails */}
        <path d={`M40,${yT} H262 M300,${yT} H360 M40,${yB} H360`} />
        {/* current source */}
        <path d={`M40,${yT} V61 M40,89 V${yB}`} />
        <circle cx={40} cy={75} r={14} />
        <path d="M40,84 V66 M35,71 L40,65 L45,71" />
        {/* diode: anode top, cathode bottom */}
        <path d={`M120,${yT} V64 M120,86 V${yB}`} />
        <path d="M110,64 H130 L120,84 Z" fill={ink} />
        <path d="M110,86 H130" />
        {/* shunt */}
        <path d={`M195,${yT} V58 M195,92 V${yB}`} />
        <rect x={188} y={58} width={14} height={34} />
        {/* series resistor */}
        <rect x={262} y={19} width={38} height={14} />
        {/* load */}
        <path d={`M360,${yT} V58 M360,92 V${yB}`} />
        <rect x={352} y={58} width={16} height={34} strokeDasharray="4 3" stroke={ink2} />
      </g>
      <circle cx={330} cy={yT} r={3.5} fill={ink} />
      <circle cx={330} cy={yB} r={3.5} fill={ink} />
      <g fontSize={11} fill={ink}>
        <text x={58} y={66}>
          I<tspan dy="0.3em" fontSize="0.8em">ph</tspan>
        </text>
        <text x={58} y={84}>
          {mA(Iph)}
        </text>
        <text x={134} y={66}>
          I<tspan dy="0.3em" fontSize="0.8em">d</tspan>
        </text>
        <text x={134} y={84}>
          {mA(Id)}
        </text>
        <text x={208} y={66}>
          I<tspan dy="0.3em" fontSize="0.8em">sh</tspan> = V<tspan dy="0.3em" fontSize="0.8em">j</tspan>
          <tspan dy="-0.3em">/R</tspan>
          <tspan dy="0.3em" fontSize="0.8em">p</tspan>
        </text>
        <text x={208} y={84}>
          {mA(Ish)}
        </text>
        <text x={270} y={14}>
          R<tspan dy="0.3em" fontSize="0.8em">s</tspan>
        </text>
        <text x={150} y={142} textAnchor="middle" fill={ink2}>
          junction voltage V<tspan dy="0.3em" fontSize="0.8em">j</tspan>
          <tspan dy="-0.3em"> = V − IR</tspan>
          <tspan dy="0.3em" fontSize="0.8em">s</tspan>
          <tspan dy="-0.3em"> = {fmt(Vj, 3)} V</tspan>
        </text>
        <text x={318} y={52} textAnchor="end">
          V = {fmt(V, 3)} V
        </text>
        <text x={318} y={102} textAnchor="end">
          to load
        </text>
        <text x={318} y={116} textAnchor="end">
          {mA(-I)}
        </text>
        <text x={326} y={yT - 8}>+</text>
        <text x={326} y={yB + 16}>−</text>
      </g>
    </svg>
  );
}

export default function EquivalentCircuit({ meta }: { meta: DiagramMeta }) {
  const [Rs, setRs] = useState(0);
  const [logRp, setLogRp] = useState(5);
  const [n, setN] = useState(1);
  const [two, setTwo] = useState(false);
  const [V, setV] = useState(0.55);

  const Rp = 10 ** logRp;
  const params: CircuitParams = useMemo(() => ({ diodes: two ? [{ I0: J01, n }, { I0: J02, n: 2 }] : [{ I0: J01, n }], Iph: JPH, Rs, Rp }), [Rs, Rp, n, two]);
  const rpSlope = inverseSlope(0, params);
  const curve = useMemo(() => sample((v) => circuitCurrent(v, params) * 1e3, 0, V_MAX, 260), [params]);
  const cp = useMemo(() => circuitParameters(params), [params]);
  const ref = useMemo(() => sample((v) => circuitCurrent(v, IDEAL) * 1e3, 0, V_MAX, 260), []);
  const cpIdeal = useMemo(() => circuitParameters(IDEAL), []);
  const I = circuitCurrent(V, params);
  const Vj = V - I * Rs;
  const Id = params.diodes.reduce((s, d) => s + d.I0 * Math.expm1(Vj / (d.n * vT())), 0);
  const Ish = Vj / Rp;
  const yMin = -45;
  const yMax = 20;
  const clip = (pts: Pt[]) => pts.filter(([, y]) => y <= yMax * 1.3);

  return (
    <DiagramFrame
      meta={meta}
      ctx="cell"
      legend={
        <Legend
          items={[
            {
              label: (
                <>
                  cell with R<sub>s</sub>, R<sub>p</sub>, n
                </>
              ),
              color: C.accent,
            },
            { label: 'ideal cell (reference)', color: C.ink2, dash: true },
          ]}
        />
      }
      controls={
        <>
          <Slider
            label={<Term id="series-resistance">
                Series resistance R<sub>s</sub>
              </Term>}
            value={Rs}
            min={0}
            max={10}
            step={0.1}
            unit="Ω·cm²"
            onChange={setRs}
            format={(v) => v.toFixed(1)}
            marks={[
              { value: 0, label: '0' },
              { value: 2.5, label: '2.5' },
              { value: 5, label: '5' },
              { value: 10, label: '10' },
            ]}
          />
          <Slider
            label={<Term id="shunt-resistance">
                Shunt resistance R<sub>p</sub>
              </Term>}
            value={logRp}
            min={0.5}
            max={5}
            step={0.05}
            unit="Ω·cm²"
            onChange={setLogRp}
            format={(v) => fmt(10 ** v, 3)}
            marks={[
              { value: 1, label: '10' },
              { value: 2, label: '100' },
              { value: 5, label: '10⁵' },
            ]}
          />
          <Slider
            label={<Term id="ideality-factor">Ideality factor n</Term>}
            value={n}
            min={1}
            max={2}
            step={0.05}
            onChange={setN}
            format={(v) => v.toFixed(2)}
            marks={[{ value: 1, label: 'ideal' }]}
          />
          <Toggle label={<Term id="two-diode-model">Add a second diode (n = 2, J₀₂ = 10⁻⁸ A/cm²)</Term>} checked={two} onChange={setTwo} />
          <Slider label="Voltage marker V" value={V} min={0} max={V_MAX} step={0.005} unit="V" onChange={setV} format={(v) => v.toFixed(3)} />
        </>
      }
      readouts={
        <>
          <Readout
            label={<Term id="fill-factor">Fill factor FF</Term>}
            value={fmt(cp.FF, 3)}
            emphasis
            note={<>ideal: {fmt(cpIdeal.FF, 3)}</>}
          />
          <Readout label={<Term id="efficiency">Efficiency η (100 mW/cm²)</Term>} value={fmt((cp.Pmax / 0.1) * 100, 3)} unit="%" />
          <Readout
            label={
              <>
                J<sub>sc</sub> · V<sub>oc</sub>
              </>
            }
            value={`${fmt(cp.Isc * 1e3, 3)} mA/cm² · ${fmt(cp.Voc, 3)}`}
            unit="V"
          />
          <Readout
            label={
              <>
                Inverse slope at V<sub>oc</sub>
              </>
            }
            value={fmt(inverseSlope(cp.Voc, params), 3)}
            unit="Ω·cm²"
            note={
              <>
                ≈ R<sub>s</sub> + diode
              </>
            }
          />
          <Readout
            label={
              <>
                Inverse slope at J<sub>sc</sub>
              </>
            }
            value={rpSlope >= 1e4 ? sci(rpSlope, 3) : fmt(rpSlope, 3)}
            unit="Ω·cm²"
            note={
              <>
                ≈ R<sub>p</sub>
              </>
            }
          />
        </>
      }
      formulas={[
        {
          tex: '\\begin{aligned} I &= I_0\\left[\\exp\\left(\\frac{qV_j}{nk_BT}\\right) - 1\\right] \\\\ &\\quad + \\frac{V_j}{R_p} - I_{ph} \\\\ V_j &= V - IR_s \\end{aligned}',
          label: 'One-diode model (slide 78; book eq. 9.10, sheet 9.11)',
        },
      ]}
      caption={
        <>
          J<sub>ph</sub> = 40 mA/cm², J<sub>0</sub> = 1.5 × 10⁻¹³ A/cm² (like slides 79–80), 300 K, area 1 cm², so resistances are in Ω·cm² and currents per cm². The implicit
          equation is solved numerically at every voltage.
        </>
      }
      notice={
        <>
          <p>
            <strong>
              R<sub>s</sub> tilts the curve near V<sub>oc</sub>.
            </strong>{' '}
            At open circuit no current flows, so R<sub>s</sub> drops no voltage and V<sub>oc</sub> stays put. Near the MPP the drop IR<sub>s</sub> eats into the voltage: a few Ω·cm²
            already cost several FF points. Only very large R<sub>s</sub> lowers J<sub>sc</sub> too.
          </p>
          <p>
            <strong>
              A small R<sub>p</sub> tilts it near J<sub>sc</sub>.
            </strong>{' '}
            The shunt is a leak in parallel with the diode: at V = 0 no current goes through it, but at higher voltage it steals more and more photocurrent. Very small R
            <sub>p</sub> also lowers V<sub>oc</sub>. Watch I<sub>sh</sub> in the circuit grow as you move the marker.
          </p>
          <p>
            <strong>Ideality factor and second diode.</strong> Extra recombination (n above 1, or a second diode with n = 2) softens the knee: lower FF and lower V<sub>oc</sub>. A
            good cell has small R<sub>s</sub>, large R<sub>p</sub> and n close to 1.
          </p>
        </>
      }
    >
      <Schematic Iph={JPH} Id={Id} Ish={Ish} I={I} V={V} Vj={Vj} />
      <Plot
        ariaLabel={`J-V curve with series resistance ${Rs.toFixed(1)} and shunt resistance ${Rp.toFixed(0)} ohm square centimetre; fill factor ${cp.FF.toFixed(3)}`}
        x={{ domain: [0, V_MAX], label: 'Voltage V', unit: 'V' }}
        y={{ domain: [yMin, yMax], label: 'Current density J', unit: 'mA/cm²' }}
        aspect={0.62}
        hover={{
          series: [
            { label: 'J', color: C.accent, points: curve, format: (v) => `${fmt(v, 3)} mA/cm²` },
            { label: 'ideal', color: C.ink2, points: ref, format: (v) => `${fmt(v, 3)} mA/cm²` },
          ],
          xFormat: (v) => `${fmt(v, 3)} V`,
        }}
      >
        <HRule y={0} color={C.axis} dash="" width={1} />
        <Line points={clip(ref)} color={C.ink2} width={2} dash="6 4" />
        <Line points={clip(curve)} color={C.accent} width={2} />
        <VRule x={V} />
        {I * 1e3 <= yMax && <Dot x={V} y={I * 1e3} color={C.accent} />}
        <Dot x={cp.Vmpp} y={-cp.Impp * 1e3} color={C.accent} r={4} />
        <PlotLabel x={cp.Vmpp} y={-cp.Impp * 1e3} dx={-6} dy={4} anchor="end" valign="top" className="plot__label--plain">
          MPP
        </PlotLabel>
      </Plot>
    </DiagramFrame>
  );
}
