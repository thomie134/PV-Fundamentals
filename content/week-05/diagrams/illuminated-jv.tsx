import { useMemo, useState } from 'react';
import { Area, C, DiagramFrame, Dot, HRule, Legend, Line, Plot, PlotLabel, Readout, Slider, Term, Toggle, VRule, fmt, sample, sci, type Pt } from '@/diagrams/kit';
import type { DiagramMeta } from '@/lib/types';
import { efficiency, fillFactorApprox, idealCellParameters, illuminatedJ } from '@/physics/cell';

/** Instruction 5 Q2 (self-derived): J_ph = 37 mA/cm², J_0 = 8.46e-14 A/cm² (sheet n_i). */
const Q2_JPH = 37;
const Q2_LOGJ0 = Math.log10(8.4558e-14);
const V_MAX = 0.8;

export default function IlluminatedJV({ meta }: { meta: DiagramMeta }) {
  const [jph, setJph] = useState(Q2_JPH); // mA/cm²
  const [logJ0, setLogJ0] = useState(Q2_LOGJ0);
  const [T, setT] = useState(300);
  const [n, setN] = useState(1);
  const [showDark, setShowDark] = useState(true);
  const [showP, setShowP] = useState(true);

  const J0 = 10 ** logJ0; // A/cm²
  const Jph = jph * 1e-3; // A/cm²
  const p = idealCellParameters(J0, Jph, T, n);
  const FFapprox = fillFactorApprox(p.Voc, T, n);
  const eta = efficiency(p.Jsc, p.Voc, p.FF, 0.1); // I_in = 100 mW/cm² = 0.1 W/cm²

  const light = useMemo(() => sample((v) => illuminatedJ(v, J0, Jph, T, n) * 1e3, 0, V_MAX, 320), [J0, Jph, T, n]);
  const dark = useMemo(() => sample((v) => illuminatedJ(v, J0, 0, T, n) * 1e3, 0, V_MAX, 320), [J0, T, n]);
  const power = useMemo(() => sample((v) => -v * illuminatedJ(v, J0, Jph, T, n) * 1e3, 0, Math.min(p.Voc, V_MAX), 200), [J0, Jph, T, n, p.Voc]);
  const yMin = -50;
  const yMax = 30;
  const clip = (pts: Pt[]) => pts.filter(([, y]) => y <= yMax * 1.2);
  const box: Pt[] = [
    [0, -p.Jsc * 1e3],
    [p.Voc, -p.Jsc * 1e3],
    [p.Voc, 0],
  ];

  return (
    <DiagramFrame
      meta={meta}
      ctx="cell"
      legend={
        <Legend
          items={[
            { label: 'illuminated J(V)', color: C.accent },
            ...(showDark ? [{ label: 'dark J(V), the same diode', color: C.ink2, dash: true }] : []),
            ...(showP ? [{ label: 'delivered power density P = −JV (mW/cm²)', color: C.aux }] : []),
            { label: 'maximum-power rectangle', color: C.wash, kind: 'area' as const },
          ]}
        />
      }
      controls={
        <>
          <Slider
            label={
              <Term id="photocurrent-density">
                Photocurrent J<sub>ph</sub> (light)
              </Term>
            }
            value={jph}
            min={2}
            max={45}
            step={0.5}
            unit="mA/cm²"
            onChange={setJph}
            format={(v) => v.toFixed(1)}
            marks={[{ value: Q2_JPH, label: 'instr. Q2' }]}
          />
          <Slider
            label={
              <Term id="saturation-current-density">
                Saturation current J<sub>0</sub>
              </Term>
            }
            value={logJ0}
            min={-15}
            max={-9}
            step={0.05}
            unit="A/cm²"
            onChange={setLogJ0}
            format={(v) => sci(10 ** v, 2)}
            marks={[{ value: Q2_LOGJ0, label: 'instr. Q2' }]}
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
          <Slider label="Temperature T" value={T} min={270} max={350} step={1} unit="K" onChange={setT} format={(v) => v.toFixed(0)} marks={[{ value: 300, label: '300 K' }]} />
          <Toggle label="Show the dark curve (superposition)" checked={showDark} onChange={setShowDark} />
          <Toggle label="Show the power curve" checked={showP} onChange={setShowP} />
        </>
      }
      readouts={
        <>
          <Readout
            label={
              <Term id="short-circuit-current">
                J<sub>sc</sub> = J<sub>ph</sub>
              </Term>
            }
            value={fmt(p.Jsc * 1e3, 3)}
            unit="mA/cm²"
          />
          <Readout
            label={
              <Term id="open-circuit-voltage">
                Open-circuit voltage V<sub>oc</sub>
              </Term>
            }
            value={fmt(p.Voc, 3)}
            unit="V"
            emphasis
          />
          <Readout
            label={<Term id="maximum-power-point">Maximum power point</Term>}
            value={`${fmt(p.Vmpp, 3)} V · ${fmt(p.Jmpp * 1e3, 3)}`}
            unit="mA/cm²"
            note={
              <>
                P<sub>max</sub> = {fmt(p.Pmax * 1e3, 3)} mW/cm²
              </>
            }
          />
          <Readout
            label={<Term id="fill-factor">Fill factor FF</Term>}
            value={fmt(p.FF, 3)}
            emphasis
            note={<>eq. 9.3 estimate: {fmt(FFapprox, 3)}</>}
          />
          <Readout label={<Term id="efficiency">Efficiency η at STC</Term>} value={fmt(eta * 100, 3)} unit="%" note={
              <>
                I<sub>in</sub> = 100 mW/cm²
              </>
            } />
        </>
      }
      formulas={[
        { tex: 'J = J_0\\left[\\exp\\left(\\frac{qV}{nk_BT}\\right) - 1\\right] - J_{ph}', label: 'Illuminated diode (eq. 8.33, slide 51; n = 1 ideal)' },
        { tex: 'V_{oc} = \\frac{nk_BT}{q}\\ln\\left(\\frac{J_{ph}}{J_0} + 1\\right)', label: 'Open-circuit voltage (eq. 9.1)' },
        { tex: '\\mathit{FF} = \\frac{J_{mpp}V_{mpp}}{J_{sc}V_{oc}}, \\qquad \\eta = \\frac{J_{sc}V_{oc}\\mathit{FF}}{I_{in}}', label: 'Eqs. 9.2 and 9.5 (sheet 9.6)' },
      ]}
      caption={
        <>
          Ideal diode with ideality factor n, no series or shunt resistance. The MPP is found numerically (maximum of −JV). Sign convention of the lecture: the delivered
          current is negative. J<sub>0</sub> is kept fixed when T changes (in a real cell it rises steeply with n<sub>i</sub>²).
        </>
      }
      notice={
        <>
          <p>
            <strong>Superposition.</strong> The illuminated curve is the dark diode curve shifted down by J<sub>ph</sub>. The cell delivers power between 0 and V<sub>oc</sub>,
            where J is negative and V positive.
          </p>
          <p>
            <strong>
              V<sub>oc</sub> is logarithmic.
            </strong>{' '}
            Halving the light lowers V<sub>oc</sub> by only k<sub>B</sub>T ln2/q = 18 mV. A ten times larger J<sub>0</sub> (more recombination) costs 60 mV: V<sub>oc</sub>{' '}
            measures how much the cell recombines.
          </p>
          <p>
            <strong>The fill factor is a shape.</strong> FF is the share of the J<sub>sc</sub> × V<sub>oc</sub> box covered by the shaded MPP rectangle, about 0.84 for an ideal
            silicon cell. A higher V<sub>oc</sub> makes the knee sharper (higher FF); an ideality factor above 1 softens it, lowering FF, V<sub>oc</sub> and efficiency.
          </p>
        </>
      }
    >
      <Plot
        ariaLabel={`Illuminated J-V curve: Jsc ${(p.Jsc * 1e3).toFixed(1)} milliampere per square centimetre, Voc ${p.Voc.toFixed(3)} volt, fill factor ${p.FF.toFixed(3)}`}
        x={{ domain: [0, V_MAX], label: 'Voltage V', unit: 'V' }}
        y={{ domain: [yMin, yMax], label: showP ? 'J, P' : 'Current density J', unit: showP ? 'mA/cm², mW/cm²' : 'mA/cm²' }}
        aspect={0.72}
        hover={{
          series: [
            { label: 'J', color: C.accent, points: light, format: (v) => `${fmt(v, 3)} mA/cm²` },
            ...(showP ? [{ label: 'P', color: C.aux, points: power, format: (v: number) => `${fmt(v, 3)} mW/cm²` }] : []),
          ],
          xFormat: (v) => `${fmt(v, 3)} V`,
        }}
      >
        <Area
          points={[
            [0, -p.Jmpp * 1e3],
            [p.Vmpp, -p.Jmpp * 1e3],
          ]}
          fill={C.wash}
          baseline={0}
        />
        <Line points={box} color={C.ink2} width={1.5} dash="4 4" />
        <HRule y={0} color={C.axis} dash="" width={1} />
        {showDark && <Line points={clip(dark)} color={C.ink2} width={2} dash="6 4" />}
        {showP && <Line points={power} color={C.aux} width={2} />}
        <Line points={clip(light)} color={C.accent} width={2} />
        <VRule x={p.Vmpp} />
        <Dot x={p.Vmpp} y={-p.Jmpp * 1e3} color={C.accent} />
        {showP && <Dot x={p.Vmpp} y={p.Pmax * 1e3} color={C.aux} />}
        <Dot x={0} y={-p.Jsc * 1e3} color={C.accent} />
        <Dot x={p.Voc} y={0} color={C.accent} />
        <PlotLabel x={0} y={-p.Jsc * 1e3} dx={8} dy={4} valign="top" className="plot__label--plain">
          J<sub>sc</sub>
        </PlotLabel>
        <PlotLabel x={p.Voc} y={0} dx={6} dy={-4} valign="bottom" className="plot__label--plain">
          V<sub>oc</sub>
        </PlotLabel>
        <PlotLabel x={p.Vmpp / 2} y={(-p.Jmpp * 1e3) / 2} anchor="middle" valign="middle">
          <Term id="maximum-power-point">
            P<sub>max</sub>
          </Term>
        </PlotLabel>
      </Plot>
    </DiagramFrame>
  );
}
