import { useState } from 'react';
import { C, DiagramFrame, Dot, Legend, Line, Plot, PlotLabel, Readout, Slider, Term, Toggle, fmt, sample, type Pt } from '@/diagrams/kit';
import type { DiagramMeta } from '@/lib/types';
import { interpTable, operatingPoint, tableMaxPower, type IVTable } from '@/physics/cell';

/** Instruction 5 Q1 = book ex. 9.10, Table 9.1: module 40 × 80 cm² at STC. */
const TABLE: IVTable = [
  [0, 4.2],
  [5, 4.1],
  [10, 4.0],
  [15, 3.8],
  [20, 2.1],
  [22, 0],
];
const AREA = 0.4 * 0.8; // m²
const PIN = AREA * 1000; // W at STC
const V_MAX = 24;
const I_MAX = 4.8;
const FOUR = [1, 2, 5, 10];
const MPP = tableMaxPower(TABLE);
const moduleI = (V: number) => interpTable(TABLE, V);

/** Load line I = V/R, clipped to the plot. */
const loadLine = (R: number): Pt[] => [
  [0, 0],
  [Math.min(V_MAX, I_MAX * R), Math.min(V_MAX, I_MAX * R) / R],
];

export default function LoadLine({ meta }: { meta: DiagramMeta }) {
  const [logR, setLogR] = useState(Math.log10(5));
  const [showFour, setShowFour] = useState(true);
  const R = 10 ** logR;
  const op = operatingPoint(moduleI, R, 22);
  const four = FOUR.map((r) => ({ r, ...operatingPoint(moduleI, r, 22) }));
  const iso = sample((v) => MPP.P / v, MPP.P / I_MAX, V_MAX, 120);

  const best = four.reduce((a, b) => (b.P > a.P ? b : a));
  return (
    <DiagramFrame
      meta={meta}
      ctx="cell"
      legend={
        <Legend
          items={[
            { label: 'module I-V (table, straight lines between points)', color: C.accent },
            { label: `load line I = V/R (R = ${fmt(R, 3)} Ω)`, color: C.electron },
            ...(showFour ? [{ label: '1, 2, 5, 10 Ω (instruction Q1)', color: C.ink2, dash: true }] : []),
            { label: `constant power ${fmt(MPP.P, 3)} W (touches the MPP)`, color: C.aux, dash: true },
          ]}
        />
      }
      controls={
        <>
          <Slider
            label={<Term id="load-line">Load resistance R</Term>}
            value={logR}
            min={Math.log10(0.5)}
            max={Math.log10(50)}
            step={0.005}
            unit="Ω"
            onChange={setLogR}
            format={(v) => fmt(10 ** v, 3)}
            marks={FOUR.map((r) => ({ value: Math.log10(r), label: `${r} Ω` }))}
          />
          <Toggle label="Show the four resistors of instruction Q1" checked={showFour} onChange={setShowFour} />
        </>
      }
      readouts={
        <>
          <Readout label={<Term id="operating-point">Operating point</Term>} value={`${fmt(op.V, 3)} V · ${fmt(op.I, 3)}`} unit="A" />
          <Readout label="Power in the resistor P = V²/R" value={fmt(op.P, 3)} unit="W" emphasis note={`${fmt((100 * op.P) / MPP.P, 3)} % of the maximum`} />
          <Readout
            label={<Term id="maximum-power-point">Maximum power point</Term>}
            value={`${fmt(MPP.P, 3)} W`}
            note={`at ${fmt(MPP.V, 3)} V, ${fmt(MPP.I, 3)} A → best R = ${fmt(MPP.V / MPP.I, 3)} Ω`}
          />
          <Readout label={<Term id="efficiency">Module efficiency</Term>} value={fmt((100 * op.P) / PIN, 3)} unit="%" note={
              <>
                at this R; at the MPP {fmt((100 * MPP.P) / PIN, 3)} % (P<sub>in</sub> = {fmt(PIN, 3)} W)
              </>
            } />
          {showFour && (
            <Readout
              label="Best of the four resistors"
              value={`${best.r} Ω`}
              note={four.map((f) => `${f.r} Ω: ${fmt(f.P, 2)} W`).join(', ')}
            />
          )}
        </>
      }
      formulas={[
        { tex: 'I = \\frac{V}{R}, \\qquad P = VI = \\frac{V^2}{R}', label: "Ohm's law: the load line" },
        { tex: '\\eta = \\frac{P_{\\max}}{I_{in}A}', label: (
            <>
              Module efficiency at STC (I<sub>in</sub> = 1000 W/m²)
            </>
          ),
        },
      ]}
      caption={
        <>
          Book Table 9.1 (instruction 5 Q1), module 40 × 80 cm² = 0.32 m², STC. Between the six measured points the curve is drawn as straight lines; a hand sketch with a
          rounded knee gives slightly different readings. Current plotted positive (book Fig. 9.6).
        </>
      }
      notice={
        <>
          <p>
            <strong>Where the lines cross.</strong> Module and resistor carry the same current at the same voltage, so the operating point is the intersection. A steep line
            (small R) crosses near short circuit: lots of current, little voltage. A flat line (large R) crosses near open circuit.
          </p>
          <p>
            <strong>Only one resistance is right.</strong> The power V²/R peaks when the load line passes through the maximum power point, here R ≈ 3.9 Ω. Of the four
            resistors, 5 Ω comes closest (≈ 54 W); 1 Ω gives only ≈ 17 W.
          </p>
          <p>
            <strong>Why trackers exist.</strong> The MPP moves with irradiance and temperature, so a fixed load is almost never optimal. An MPP tracker keeps adjusting the
            effective load.
          </p>
        </>
      }
    >
      <Plot
        ariaLabel={`Module I-V curve and load line for ${R.toFixed(1)} ohm: ${op.P.toFixed(1)} watt`}
        x={{ domain: [0, V_MAX], label: 'Voltage V', unit: 'V' }}
        y={{ domain: [0, I_MAX], label: 'Current I', unit: 'A' }}
        aspect={0.62}
        hover={{ series: [{ label: 'module', color: C.accent, points: sample(moduleI, 0, 22, 221), format: (v) => `${fmt(v, 3)} A` }], xFormat: (v) => `${fmt(v, 3)} V` }}
      >
        <Line points={iso} color={C.aux} width={1.5} dash="5 4" />
        {showFour && FOUR.map((r) => <Line key={r} points={loadLine(r)} color={C.ink2} width={1.5} dash="4 4" />)}
        {showFour &&
          four.map((f) => (
            <PlotLabel key={f.r} x={loadLine(f.r)[1][0]} y={loadLine(f.r)[1][1]} dx={-4} dy={4} anchor="end" valign="top" className="plot__label--plain">
              {f.r} Ω
            </PlotLabel>
          ))}
        <Line points={TABLE as Pt[]} color={C.accent} width={2} />
        {TABLE.map(([v, i]) => (
          <Dot key={v} x={v} y={i} color={C.accent} r={4} />
        ))}
        <Line points={loadLine(R)} color={C.electron} width={2} />
        <Dot x={op.V} y={op.I} color={C.electron} r={6} />
        <Dot x={MPP.V} y={MPP.I} color={C.aux} r={5} />
        <PlotLabel x={MPP.V} y={MPP.I} dx={6} dy={-4} valign="bottom" className="plot__label--plain">
          MPP
        </PlotLabel>
      </Plot>
    </DiagramFrame>
  );
}
