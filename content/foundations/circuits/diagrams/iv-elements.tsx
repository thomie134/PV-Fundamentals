import { useMemo, useState } from 'react';
import { C, DiagramFrame, Dot, HRule, Line, Plot, Readout, Segmented, Slider, Term, VRule, fmt, sample } from '@/diagrams/kit';
import type { DiagramMeta } from '@/lib/types';
import { illuminatedJ } from '@/physics/cell';

type Element = 'resistor' | 'diode' | 'source' | 'cell';
/** A 1 cm² cell: I_0 = 1e-12 A, I_ph = 40 mA. */
const I0 = 1e-12;
const IPH = 0.04;
const V_MIN = -0.2;
const V_MAX = 0.8;

export default function IvElements({ meta }: { meta: DiagramMeta }) {
  const [el, setEl] = useState<Element>('resistor');
  const [R, setR] = useState(10);
  const [V, setV] = useState(0.4);

  const I = useMemo(() => (v: number) => (el === 'resistor' ? v / R : el === 'diode' ? illuminatedJ(v, I0, 0) : el === 'source' ? -IPH : illuminatedJ(v, I0, IPH)), [el, R]);
  const pts = useMemo(() => sample((v) => I(v) * 1e3, V_MIN, V_MAX, 300).filter(([, y]) => Math.abs(y) < 90), [I]);
  const i = I(V);
  const P = V * i;
  const role = Math.abs(P) < 1e-6 ? 'no power' : P > 0 ? 'absorbs power (consumer)' : 'delivers power (source)';

  return (
    <DiagramFrame
      meta={meta}
      ctx="cell"
      controls={
        <>
          <Segmented
            label="Element"
            value={el}
            onChange={setEl}
            options={[
              { value: 'resistor', label: 'Resistor' },
              { value: 'diode', label: 'Diode' },
              { value: 'source', label: 'Current source' },
              { value: 'cell', label: 'Solar cell' },
            ]}
          />
          {el === 'resistor' && <Slider label="Resistance R" value={R} min={2} max={50} step={0.5} unit="Ω" onChange={setR} format={(v) => v.toFixed(1)} />}
          <Slider label="Voltage V" value={V} min={V_MIN} max={V_MAX} step={0.005} unit="V" onChange={setV} format={(v) => v.toFixed(3)} />
        </>
      }
      readouts={
        <>
          <Readout label="Current I" value={fmt(i * 1e3, 3)} unit="mA" emphasis />
          <Readout label="Power P = VI" value={fmt(P * 1e3, 3)} unit="mW" note={role} />
        </>
      }
      formulas={[
        { tex: 'I = \\frac{V}{R}', label: <Term id="ohms-law">Resistor (Ohm's law)</Term> },
        { tex: 'I = I_0\\left[\\exp\\left(\\frac{qV}{k_BT}\\right) - 1\\right] - I_{ph}', label: (
            <>
              Diode (I<sub>ph</sub> = 0), current source, solar cell
            </>
          ),
        },
        { tex: 'P = VI' },
      ]}
      caption={<>Diode: I₀ = 10⁻¹² A at 300 K. Current source and solar cell: 40 mA (a 1 cm² cell under one sun). Sign convention: positive P = the element absorbs power.</>}
      notice={
        <>
          <p>
            <strong>Three shapes.</strong> A resistor is a straight line through the origin, a diode stays near zero until about 0.5 V and then shoots up, a current source is a
            horizontal line: it gives the same current whatever the voltage.
          </p>
          <p>
            <strong>The solar cell is the sum.</strong> A current source and a diode in parallel share the voltage, so their currents add: the diode curve shifted down by 40 mA.
            Between 0 V and the open-circuit voltage, V is positive and I negative: P is negative, the cell delivers power. This is week 5's illuminated J-V curve.
          </p>
        </>
      }
    >
      <Plot
        ariaLabel={`I-V curve of a ${el}; at ${V.toFixed(2)} volt the current is ${(i * 1e3).toFixed(1)} milliampere`}
        x={{ domain: [V_MIN, V_MAX], label: 'Voltage V', unit: 'V' }}
        y={{ domain: [-60, 60], label: 'Current I', unit: 'mA' }}
        aspect={0.62}
        hover={{ series: [{ label: 'I', color: C.accent, points: pts, format: (v) => `${fmt(v, 3)} mA` }], xFormat: (v) => `${fmt(v, 3)} V` }}
      >
        <HRule y={0} color={C.axis} dash="" width={1} />
        <VRule x={0} color={C.axis} dash="" width={1} />
        <Line points={pts} color={C.accent} width={2} />
        {Math.abs(i * 1e3) < 60 && <Dot x={V} y={i * 1e3} color={C.accent} />}
      </Plot>
    </DiagramFrame>
  );
}
