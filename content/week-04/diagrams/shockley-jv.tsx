import { useState } from 'react';
import { C, DiagramFrame, Dot, HRule, Legend, Line, Plot, PlotLabel, Readout, Segmented, Slider, Term, VRule, fmt, sample, sci } from '@/diagrams/kit';
import type { DiagramMeta } from '@/lib/types';
import { saturationParts, shockley, shockleyVoltage, vT } from '@/physics/junction';
import { intrinsicDensityAt } from '@/physics/semiconductor';
import { diffusionLength } from '@/physics/transport';

type Axis = 'lin' | 'log';
/** n side fixed at book ex. 8.6 values: N_D = 9e18 cm⁻³, D_p = 6 cm²/s, τ_p = 70 µs; D_n = 18 cm²/s (ex. 8.6). */
const ND = 9e18;
const DP = 6;
const TAUP = 70e-6;
const DN = 18;

export default function ShockleyJV({ meta }: { meta: DiagramMeta }) {
  const [axis, setAxis] = useState<Axis>('lin');
  const [logNA, setLogNA] = useState(Math.log10(5e16));
  const [logTau, setLogTau] = useState(Math.log10(150)); // µs
  const [T, setT] = useState(300);
  const [Va, setVa] = useState(0.6);

  const NA = 10 ** logNA;
  const tauN = 10 ** logTau * 1e-6;
  const ni = intrinsicDensityAt(T);
  const Ln = diffusionLength(DN, tauN);
  const Lp = diffusionLength(DP, TAUP);
  const { Jn0, Jp0 } = saturationParts(ni, DN, Ln, NA, DP, Lp, ND);
  const J0 = Jn0 + Jp0;
  const J = shockley(Va, J0, T);
  const decade = vT(T) * Math.log(10);
  const V1mA = shockleyVoltage(1e-3, J0, T);

  const vMin = -0.3;
  const vMax = 0.8;
  const pts = sample((v) => shockley(v, J0, T) * 1e3, vMin, vMax, 300); // mA/cm²
  const ptsLog = sample((v) => Math.max(Math.abs(shockley(v, J0, T)), 1e-30), vMin, vMax, 300).filter(([v]) => Math.abs(v) > 1e-4);
  const ptsNeg = ptsLog.filter(([v]) => v < 0);
  const ptsPos = ptsLog.filter(([v]) => v > 0);

  return (
    <DiagramFrame
      meta={meta}
      ctx="junction"
      legend={
        axis === 'log' ? (
          <Legend
            items={[
              { label: 'forward bias |J|', color: C.accent },
              { label: 'reverse bias |J| → J₀', color: C.accent, dash: true },
            ]}
          />
        ) : undefined
      }
      controls={
        <>
          <Segmented
            label="Current axis"
            value={axis}
            onChange={setAxis}
            options={[
              { value: 'lin', label: 'Linear (mA/cm²)' },
              { value: 'log', label: 'Logarithmic |J|' },
            ]}
          />
          <Slider
            label={
              <>
                Applied voltage V<sub>a</sub> (marker)
              </>
            }
            value={Va}
            min={vMin}
            max={vMax}
            step={0.005}
            unit="V"
            onChange={setVa}
            format={(v) => v.toFixed(3)}
          />
          <Slider
            label={
              <Term id="acceptor">
                p-side doping N<sub>A</sub>
              </Term>
            }
            value={logNA}
            min={15}
            max={18}
            step={0.05}
            unit="cm⁻³"
            onChange={setLogNA}
            format={(v) => sci(10 ** v, 2)}
            marks={[{ value: Math.log10(5e16), label: 'ex. 8.6' }]}
          />
          <Slider
            label={
              <Term id="minority-carrier-lifetime">
                Electron lifetime τ<sub>n</sub> (p side)
              </Term>
            }
            value={logTau}
            min={0}
            max={3}
            step={0.05}
            unit="µs"
            onChange={setLogTau}
            format={(v) => fmt(10 ** v, 3)}
            marks={[{ value: Math.log10(150), label: 'ex. 8.6' }]}
          />
          <Slider label="Temperature T" value={T} min={250} max={350} step={1} unit="K" onChange={setT} format={(v) => v.toFixed(0)} marks={[{ value: 300, label: '300 K' }]} />
        </>
      }
      readouts={
        <>
          <Readout
            label={
              <Term id="saturation-current-density">
                Saturation current J<sub>0</sub>
              </Term>
            }
            value={sci(J0, 3)}
            unit="A/cm²"
            emphasis
            note={`${fmt((100 * Jn0) / J0, 3)} % from electrons in the p side`}
          />
          <Readout
            label={
              <>
                Current density J(V<sub>a</sub>)
              </>
            }
            value={sci(J, 3)}
            unit="A/cm²"
            emphasis
          />
          <Readout
            label={
              <>
                Diffusion length L<sub>n</sub>
              </>
            }
            value={fmt(Ln * 1e4, 3)}
            unit="µm"
          />
          <Readout label="Voltage for 1 mA/cm²" value={fmt(V1mA, 3)} unit="V" />
          <Readout
            label="Slope (log axis)"
            value={fmt(decade * 1000, 3)}
            unit="mV/decade"
            note={
              <>
                k<sub>B</sub>T ln10 / q
              </>
            }
          />
          <Readout
            label={
              <Term id="intrinsic-carrier-density">
                n<sub>i</sub>(T)
              </Term>
            }
            value={sci(ni, 3)}
            unit="cm⁻³"
          />
        </>
      }
      formulas={[
        {
          tex: 'J(V_a) = J_0\\left[\\exp\\left(\\frac{qV_a}{k_BT}\\right) - 1\\right]',
          label: 'Shockley equation (eq. 8.23, slide 77)',
        },
        {
          tex: 'J_0 = qn_i^2\\left(\\frac{D_n}{L_nN_A} + \\frac{D_p}{L_pN_D}\\right)',
          label: 'Saturation current density (eq. 8.25, on the sheet)',
        },
        {
          tex: 'L_n = \\sqrt{D_n\\tau_n}',
          label: 'Diffusion length (eq. 7.28)',
        },
      ]}
      caption={
        <>
          Book ex. 8.6 junction: D<sub>n</sub> = 18 cm²/s; n side fixed at N<sub>D</sub> = 9 × 10¹⁸ cm⁻³, D<sub>p</sub> = 6 cm²/s, τ<sub>p</sub> = 70 µs. n<sub>i</sub>(T) from the
          sheet's N<sub>C</sub>, N<sub>V</sub> (∝ T³ᐟ²) and E<sub>G</sub> = 1.12 eV; D and τ kept constant with temperature. Ideal diode in the dark.
        </>
      }
      notice={
        <>
          <p>
            <strong>A one-way valve.</strong> On the linear axis nothing seems to happen until about 0.5 V, then the current shoots up. In reverse bias it saturates at −J
            <sub>0</sub>, about 10⁻¹³ A/cm², invisible on this scale.
          </p>
          <p>
            <strong>A straight line on the log axis.</strong> In forward bias ln|J| rises linearly with V<sub>a</sub>: 60 mV per decade at 300 K. Below about 3k<sub>B</sub>T/q the
            −1 in the Shockley equation matters and the curve bends; in reverse bias |J| flattens at J<sub>0</sub>.
          </p>
          <p>
            <strong>
              J<sub>0</sub> is set by the minority carriers.
            </strong>{' '}
            Almost all of it comes from the lightly doped p side. A shorter lifetime (shorter L<sub>n</sub>) or a lower doping raises J<sub>0</sub> and shifts the whole curve to
            lower voltage. Warming the cell does the same, strongly, through n<sub>i</sub>². Next week this J<sub>0</sub> sets the open-circuit voltage.
          </p>
        </>
      }
    >
      {axis === 'lin' ? (
        <Plot
          ariaLabel={`Linear J-V curve; J0 ${J0.toExponential(1)} ampere per square centimetre`}
          x={{
            domain: [vMin, vMax],
            label: (
              <>
                Applied voltage V<sub>a</sub>
              </>
            ),
            unit: 'V',
          }}
          y={{ domain: [-10, 100], label: 'Current density J', unit: 'mA/cm²' }}
          aspect={0.68}
          hover={{
            series: [
              {
                label: 'J',
                color: C.accent,
                points: pts,
                format: (v) => `${fmt(v, 3)} mA/cm²`,
              },
            ],
            xFormat: (v) => `${fmt(v, 3)} V`,
          }}
        >
          <HRule y={0} color={C.axis} dash="" width={1} />
          <VRule x={0} color={C.axis} dash="" width={1} />
          <Line points={pts} color={C.accent} width={2} />
          <Dot x={Va} y={Math.min(J * 1e3, 1e6)} color={C.accent} />
          <PlotLabel x={vMin} y={0} dx={6} dy={-4} valign="bottom">
            <Term id="reverse-bias">reverse</Term>
          </PlotLabel>
          <PlotLabel x={0.05} y={60} dx={0} valign="middle">
            <Term id="forward-bias">forward bias</Term>
          </PlotLabel>
        </Plot>
      ) : (
        <Plot
          ariaLabel={`Semi-logarithmic J-V curve; slope ${(decade * 1000).toFixed(0)} millivolt per decade`}
          x={{
            domain: [vMin, vMax],
            label: (
              <>
                Applied voltage V<sub>a</sub>
              </>
            ),
            unit: 'V',
          }}
          y={{
            domain: [1e-16, 10],
            log: true,
            label: 'Current density |J|',
            unit: 'A/cm²',
          }}
          aspect={0.68}
          hover={{
            series: [
              {
                label: '|J|',
                color: C.accent,
                points: ptsLog,
                format: (v) => `${sci(v, 3)} A/cm²`,
              },
            ],
            xFormat: (v) => `${fmt(v, 3)} V`,
          }}
        >
          <HRule y={J0} />
          <VRule x={0} color={C.axis} dash="" width={1} />
          <Line points={ptsNeg} color={C.accent} width={2} dash="6 4" />
          <Line points={ptsPos} color={C.accent} width={2} />
          {Math.abs(Va) > 1e-4 && <Dot x={Va} y={Math.abs(J)} color={C.accent} />}
          <PlotLabel x={vMin} y={J0} dx={6} dy={-4} valign="bottom" className="plot__label--plain">
            J<sub>0</sub> = {sci(J0, 2)} A/cm²
          </PlotLabel>
        </Plot>
      )}
    </DiagramFrame>
  );
}
