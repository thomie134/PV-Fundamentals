import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Arrow, C, DiagramFrame, Readout, Segmented, Term, Toggle, fmt, useMeasure } from '@/diagrams/kit';
import type { DiagramMeta } from '@/lib/types';
import { JunctionSim, SIM, type Carrier } from '@/physics/junctionSim';

type Bias = 'rev' | 'zero' | 'fwd';
type Doping = 'sym' | 'asym';
type Speed = '0.5' | '1' | '2' | '4';
const VA: Record<Bias, number> = { rev: -4, zero: 0, fwd: 5 };
const I_NOISE = 1.5;
const DOPING: Record<Doping, { NA: number; ND: number }> = {
  sym: { NA: 140, ND: 140 },
  asym: { NA: 140, ND: 350 },
};
const TRAIL = 240;
/** Layout styles (design tokens only). */
const S = {
  buttons: { display: 'flex', flexWrap: 'wrap', gap: 'var(--space-2)' },
  flux: {
    marginTop: 'var(--space-4)',
    padding: 'var(--space-3) var(--space-4)',
    background: 'var(--surface-2)',
    borderRadius: 'var(--radius-md)',
    fontSize: 'var(--text-sm)',
  },
  fluxTitle: { color: 'var(--text-secondary)', marginBottom: 'var(--space-2)' },
  fluxRow: {
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--space-3)',
  },
  fluxLabel: { flex: '0 0 9.5em' },
  fluxNote: {
    color: 'var(--text-muted)',
    fontSize: 'var(--text-xs)',
    marginTop: 'var(--space-2)',
  },
  status: {
    fontFamily: 'var(--font-sans)',
    fontSize: 'var(--text-sm)',
    fontWeight: 'var(--weight-regular)',
    lineHeight: 'var(--leading-snug)',
  },
} as const satisfies Record<string, CSSProperties>;

/**
 * Many glyphs as a few <path>s (hundreds of separate SVG groups per frame are too slow). Shapes match the kit Glyphs:
 * electron = filled circle with −, hole = hollow circle with +, ions = small hollow circles with their sign.
 */
const circ = (x: number, y: number, r: number) => `M${(x - r).toFixed(1)},${y.toFixed(1)}a${r},${r} 0 1,0 ${2 * r},0a${r},${r} 0 1,0 ${-2 * r},0`;
const minus = (x: number, y: number, r: number) => `M${(x - r * 0.5).toFixed(1)},${y.toFixed(1)}h${r.toFixed(1)}`;
const plus = (x: number, y: number, r: number) => `${minus(x, y, r)}M${x.toFixed(1)},${(y - r * 0.5).toFixed(1)}v${r.toFixed(1)}`;

/** Horizontal flux bar for the slide-27 balance panel: an arrow whose length is the time-averaged flux. */
function FluxRow({ label, value, scale, color, dash }: { label: ReactNode; value: number; scale: number; color: string; dash?: string }) {
  const w = 260;
  const mid = w / 2;
  const len = Math.max(-mid + 10, Math.min(mid - 10, value * scale));
  return (
    <div style={S.fluxRow}>
      <span style={S.fluxLabel}>{label}</span>
      <svg viewBox={`0 0 ${w} 18`} width="100%" height={18} preserveAspectRatio="xMidYMid meet" style={{ maxWidth: w, flex: 1 }} aria-hidden>
        <line x1={mid} x2={mid} y1={1} y2={17} stroke="var(--dg-axis)" />
        {Math.abs(len) > 3 && <Arrow x1={mid} y1={9} x2={mid + len} y2={9} color={color} width={3} dash={dash} head={7} />}
      </svg>
    </div>
  );
}

export default function JunctionAnimation({ meta }: { meta: DiagramMeta }) {
  const [bias, setBias] = useState<Bias>('zero');
  const [doping, setDoping] = useState<Doping>('sym');
  const [speed, setSpeed] = useState<Speed>('1');
  const [showField, setShowField] = useState(true);
  const [follow, setFollow] = useState(false);
  const reduced = useMemo(() => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches, []);
  const [playing, setPlaying] = useState(!reduced);
  const [visible, setVisible] = useState(false);
  const [, setFrame] = useState(0);
  const [resets, setResets] = useState(0);

  const simRef = useRef<JunctionSim | null>(null);
  if (!simRef.current) simRef.current = new JunctionSim({ ...DOPING.sym, Va: 0 }, 7);
  const sim = simRef.current;
  const followId = useRef<number | null>(null);
  const trail = useRef<[number, number][]>([]);
  const lostNote = useRef(0);
  const flux = useRef({ eDiff: 0, eDrift: 0, hDiff: 0, hDrift: 0 });
  const [ref, { width }] = useMeasure<HTMLDivElement>();
  const boxRef = useRef<HTMLDivElement | null>(null);

  // pause when scrolled out of view
  useEffect(() => {
    const el = boxRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }
    const io = new IntersectionObserver((es) => setVisible(es[0]?.isIntersecting ?? false), { threshold: 0.05 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const advance = (seconds: number) => {
    const n = Math.max(1, Math.round(seconds / SIM.dt));
    for (let i = 0; i < n; i++) {
      sim.step();
      if (follow) {
        let c: Carrier | undefined = sim.carriers.find((k) => k.id === followId.current);
        if (!c) {
          if (followId.current !== null) lostNote.current = sim.t;
          const cands = sim.carriers.filter((k) => k.kind === 'e' && k.x > 0.6 && k.x < 0.75);
          c = cands[0] ?? sim.carriers.find((k) => k.kind === 'e');
          followId.current = c?.id ?? null;
          trail.current = [];
        }
        if (c) {
          trail.current.push([c.x, c.y]);
          if (trail.current.length > TRAIL) trail.current.shift();
        }
      }
    }
    // averaged flux balance over the depletion region (slide 27)
    const { left, right } = sim.depletionEdges();
    const xs = [];
    for (let k = 0; k <= 4; k++) xs.push(left + ((right - left) * k) / 4);
    const f = xs.map((x) => sim.fluxesAt(x));
    const avg = (key: keyof (typeof f)[number]) => f.reduce((s, v) => s + v[key], 0) / f.length;
    const a = Math.min(1, seconds / 3);
    for (const key of ['eDiff', 'eDrift', 'hDiff', 'hDrift'] as const) flux.current[key] += a * (avg(key) - flux.current[key]);
  };

  // animation loop
  useEffect(() => {
    if (!playing || !visible) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dtReal = Math.min(0.05, (now - last) / 1000);
      last = now;
      advance(dtReal * Number(speed));
      setFrame((f) => (f + 1) % 1_000_000);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, visible, speed, follow]);

  const setBiasAndSim = (b: Bias) => {
    setBias(b);
    sim.setParams({ Va: VA[b] });
    setFrame((f) => f + 1);
  };
  const setDopingAndSim = (d: Doping) => {
    setDoping(d);
    sim.setParams({ ...DOPING[d] });
    setResets((r) => r + 1);
    trail.current = [];
    followId.current = null;
    setFrame((f) => f + 1);
  };
  const restart = () => {
    sim.reset(true);
    trail.current = [];
    followId.current = null;
    flux.current = { eDiff: 0, eDrift: 0, hDiff: 0, hDrift: 0 };
    setResets((r) => r + 1);
    setFrame((f) => f + 1);
  };

  // ---------- geometry ----------
  const Wpx = Math.max(width, 300);
  const narrow = Wpx < 520;
  const padX = narrow ? 14 : 26;
  const fieldStrip = showField ? 34 : 0;
  const top = 22 + fieldStrip;
  const devW = Wpx - 2 * padX;
  const devH = Math.min(320, devW * 0.5);
  const totalH = top + devH + 46;
  const px = (x: number) => padX + x * devW;
  const py = (y: number) => top + (y / SIM.H) * devH;
  const r = narrow ? 3.6 : 5;

  const ionLayer = useMemo(() => {
    let c = '';
    let sg = '';
    const ri = r * 0.75;
    for (const ion of sim.ions) {
      const x = px(ion.x);
      const y = py(ion.y);
      c += circ(x, y, ri);
      sg += ion.kind === 'A' ? minus(x, y, ri) : plus(x, y, ri);
    }
    return (
      <g aria-hidden opacity={0.6}>
        <path d={c} fill="none" stroke="var(--dg-ink-2)" strokeWidth={1} />
        <path d={sg} stroke="var(--dg-ink-2)" strokeWidth={1} />
      </g>
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resets, sim, Wpx, devH, top, r]);
  const { left, right } = sim.depletionEdges();
  const formed = sim.t > 2;
  const I = sim.current;
  const fieldMax = Math.max(1, ...sim.fieldAvg.map((e) => Math.abs(e)));

  // field arrows: from the instantaneous-but-smoothed field
  const nArrows = narrow ? 14 : 22;
  const arrows = [];
  for (let k = 0; k < nArrows; k++) {
    const x = (k + 0.5) / nArrows;
    const i = Math.round(x * SIM.bins);
    const E = sim.fieldAvg[i];
    const len = (E / 30) * (devW / nArrows) * 1.6;
    if (Math.abs(len) > 2)
      arrows.push({
        x,
        len: Math.max(-devW / nArrows, Math.min(devW / nArrows, len)),
      });
  }

  const contactSign = bias === 'fwd' ? ['+', '−'] : bias === 'rev' ? ['−', '+'] : ['', ''];
  const status =
    sim.t < 3 && bias === 'zero'
      ? 'Just after contact: electrons and holes diffuse across and recombine; fixed ions are uncovered.'
      : sim.t < 12 && bias === 'zero'
        ? 'The field is building up and starts pushing carriers back (drift).'
        : bias === 'zero'
          ? 'Equilibrium: across the junction drift and diffusion cancel, for electrons and for holes.'
          : bias === 'fwd'
            ? 'Forward bias: lower barrier, diffusion wins; carriers are injected and recombine; current flows.'
            : 'Reverse bias: higher barrier, wider region; only the few minority carriers drift across.';
  const lostRecently = follow && sim.t - lostNote.current < 1.5 && lostNote.current > 0;
  const fScale = 120 / Math.max(30, Math.abs(flux.current.eDiff), Math.abs(flux.current.eDrift), Math.abs(flux.current.hDiff), Math.abs(flux.current.hDrift));

  return (
    <DiagramFrame
      meta={meta}
      ctx="junction"
      controls={
        <>
          <div style={S.buttons}>
            <button type="button" className="btn btn--primary btn--small" onClick={() => setPlaying((p) => !p)} aria-pressed={playing}>
              {playing ? 'Pause' : 'Play'}
            </button>
            <button
              type="button"
              className="btn btn--small"
              onClick={() => {
                advance(0.5);
                setFrame((f) => f + 1);
              }}
            >
              Step 0.5 s
            </button>
            <button type="button" className="btn btn--ghost btn--small" onClick={restart}>
              Restart from contact
            </button>
          </div>
          <Segmented
            label={<>Applied voltage</>}
            value={bias}
            onChange={setBiasAndSim}
            options={[
              { value: 'rev', label: 'Reverse' },
              { value: 'zero', label: '0 V' },
              { value: 'fwd', label: 'Forward' },
            ]}
          />
          <Segmented
            label="Doping"
            value={doping}
            onChange={setDopingAndSim}
            options={[
              {
                value: 'sym',
                label: (
                  <>
                    N<sub>A</sub> = N<sub>D</sub>
                  </>
                ),
              },
              {
                value: 'asym',
                label: (
                  <>
                    N<sub>D</sub> = 2.5 N<sub>A</sub>
                  </>
                ),
              },
            ]}
          />
          <Segmented
            label="Speed"
            value={speed}
            onChange={setSpeed}
            options={[
              { value: '0.5', label: '½×' },
              { value: '1', label: '1×' },
              { value: '2', label: '2×' },
              { value: '4', label: '4×' },
            ]}
          />
          <Toggle
            label={
              <>
                Show the <Term id="electric-field">field</Term> arrows
              </>
            }
            checked={showField}
            onChange={setShowField}
          />
          <Toggle
            label="Follow one electron"
            checked={follow}
            onChange={(v) => {
              setFollow(v);
              followId.current = null;
              trail.current = [];
            }}
          />
        </>
      }
      readouts={
        <>
          <Readout label="What is happening now" value={<span style={S.status}>{status}</span>} />
          <Readout label="Time since contact" value={fmt(sim.t, 3)} unit="s" />
          <Readout
            label={<Term id="space-charge-region">Depletion region</Term>}
            value={formed ? fmt(right - left, 2) : '–'}
            unit="of the length"
            note={formed ? `${fmt((100 * (0.5 - left)) / Math.max(right - left, 1e-6), 2)} % on the p side` : undefined}
          />
          <Readout
            label={<Term id="built-in-voltage">Potential step</Term>}
            value={formed ? fmt(sim.dropAvgDisplay, 2) : '–'}
            unit={
              <>
                k<sub>B</sub>T/q
              </>
            }
            note={
              bias === 'zero' ? (
                <>
                  V<sub>bi</sub> of this toy junction
                </>
              ) : (
                <>
                  V<sub>bi</sub> − V<sub>a</sub>, with V<sub>a</sub> = {VA[bias]} k<sub>B</sub>T/q
                </>
              )
            }
          />
          <Readout
            label="Net current, p → n (time-averaged)"
            value={fmt(I, 2)}
            unit="carriers/s"
            emphasis
            note={bias === 'rev' ? 'tiny reverse current (≈ −J₀)' : Math.abs(I) < I_NOISE ? '≈ 0 within the noise' : I > 0 ? 'forward current' : 'small reverse current'}
          />
          <Readout label={<Term id="recombination">Recombination</Term>} value={fmt(sim.recombRate, 2)} unit="pairs/s" />
        </>
      }
      formulas={[
        { tex: 'J_n = qn\\mu_n\\xi + qD_n\\frac{\\mathrm{d}n}{\\mathrm{d}x}', label: 'Electrons: drift + diffusion (slide 27)' },
        { tex: 'J_p = qp\\mu_p\\xi - qD_p\\frac{\\mathrm{d}p}{\\mathrm{d}x}', label: 'Holes: drift + diffusion' },
        {
          tex: '\\frac{\\mathrm{d}\\xi}{\\mathrm{d}x} = \\frac{\\rho}{\\epsilon_r\\epsilon_0}',
          label: 'Field from the charge, recomputed every step (Poisson, eq. 8.4)',
        },
        {
          tex: '\\frac{D}{\\mu} = \\frac{k_BT}{q}',
          label: 'Random motion and drift linked (Einstein, eq. 6.28)',
        },
      ]}
      caption={
        <>
          A particle model in reduced units (a teaching toy, not to scale): every hole and electron moves randomly (diffusion) and drifts in the local field (holes along ξ,
          electrons against it); an electron and hole that meet recombine (fading ring); pairs are generated thermally. The field is not drawn by hand: it is calculated from the
          net charge of carriers and ions every step. The contacts keep the majority density at the doping level. Real devices have ~10¹⁶ cm⁻³ carriers and a depletion region of
          ~0.3 µm.
          {reduced && <> Animation paused because your system asks for reduced motion: use Play or Step.</>}
        </>
      }
      notice={
        <>
          <p>
            <strong>1. Diffusion starts it.</strong> Right after contact, electrons wander from the crowded n side into the p side and holes the other way. There they meet majority
            carriers and recombine. Watch the junction region empty out: the fixed ions (⊖ acceptors, ⊕ donors) stay behind, uncovered.
          </p>
          <p>
            <strong>2. The uncovered ions make a field.</strong> ⊕ on the n side, ⊖ on the p side: the field arrows point from n to p. That field pushes electrons back to the n
            side and holes back to the p side: drift, opposite to diffusion.
          </p>
          <p>
            <strong>3. Equilibrium is busy, not quiet.</strong> Carriers keep diffusing into the region and drifting back. The four flux arrows under the picture show it: electron
            diffusion and electron drift are equally long and opposite, and so are the hole ones. The net current stays at zero (within the noise of a few hundred particles).
          </p>
          <p>
            <strong>4. Bias tips the balance.</strong> Forward bias lowers the potential step: the region shrinks, diffusion beats drift, carriers cross, recombine on the other
            side, and the contacts keep supplying new ones: a steady current. Reverse bias raises the step: the region widens, diffusion stops, and only the rare minority carriers
            (made by thermal generation) are swept across: a tiny current. Switch on “Follow one electron” to see a single carrier's random path.
          </p>
        </>
      }
    >
      <div ref={boxRef}>
        <div ref={ref} className="schematic" style={{ height: totalH }}>
          {width > 0 && (
            <svg
              width={Wpx}
              height={totalH}
              role="img"
              aria-label={`Animated p-n junction: ${status} Depletion region ${fmt(right - left, 2)} of the length, net current ${fmt(I, 2)} carriers per second.`}
            >
              {/* region labels */}
              <text x={px(0.25)} y={14} textAnchor="middle" className="label-strong">
                p-type
              </text>
              <text x={px(0.75)} y={14} textAnchor="middle" className="label-strong">
                n-type
              </text>
              {/* field strip */}
              {showField && (
                <g>
                  <text x={px(0)} y={top - fieldStrip + 12} className="label-strong" style={{ fill: C.aux }}>
                    field ξ
                  </text>
                  {arrows.map((a, k) => (
                    <Arrow key={k} x1={px(a.x) - a.len / 2} y1={top - 12} x2={px(a.x) + a.len / 2} y2={top - 12} color={C.aux} width={2.5} head={6} />
                  ))}
                </g>
              )}
              {/* device */}
              <rect x={px(0)} y={top} width={devW} height={devH} fill="var(--dg-surface)" stroke="var(--dg-axis)" />
              {formed && <rect x={px(left)} y={top} width={Math.max(0, px(right) - px(left))} height={devH} fill={C.wash} />}
              <line x1={px(0.5)} x2={px(0.5)} y1={top} y2={top + devH} stroke="var(--dg-ink-2)" strokeDasharray="4 4" />
              {/* contacts */}
              <rect x={px(0) - 8} y={top} width={8} height={devH} fill="var(--dg-ink-2)" opacity={0.5} />
              <rect x={px(1)} y={top} width={8} height={devH} fill="var(--dg-ink-2)" opacity={0.5} />
              {contactSign[0] && (
                <>
                  <text x={px(0) - 4} y={top - 4} textAnchor="middle" className="label-strong">
                    {contactSign[0]}
                  </text>
                  <text x={px(1) + 4} y={top - 4} textAnchor="middle" className="label-strong">
                    {contactSign[1]}
                  </text>
                </>
              )}
              {/* fixed ions (static per reset: memoised element) */}
              {ionLayer}
              {/* recombination flashes */}
              {sim.flashes.map((f, k) => (
                <circle key={k} cx={px(f.x)} cy={py(f.y)} r={r + 14 * f.age * 2} fill="none" stroke="var(--dg-ink-2)" strokeWidth={1.5} opacity={Math.max(0, 1 - f.age * 2)} />
              ))}
              {/* trail of the followed electron */}
              {follow && trail.current.length > 1 && (
                <polyline
                  points={trail.current.map(([x, y]) => `${px(x).toFixed(1)},${py(y).toFixed(1)}`).join(' ')}
                  fill="none"
                  stroke={C.electron}
                  strokeWidth={1.5}
                  opacity={0.7}
                />
              )}
              {/* carriers */}
              {(() => {
                let eC = '';
                let eM = '';
                let hC = '';
                let hP = '';
                for (const c of sim.carriers) {
                  const x = px(c.x);
                  const y = py(c.y);
                  if (c.kind === 'e') {
                    eC += circ(x, y, r);
                    eM += minus(x, y, r);
                  } else {
                    hC += circ(x, y, r);
                    hP += plus(x, y, r);
                  }
                }
                return (
                  <g aria-hidden>
                    <path d={hC} fill="var(--dg-surface)" stroke={C.hole} strokeWidth={1.8} />
                    <path d={hP} stroke={C.hole} strokeWidth={1.5} strokeLinecap="round" />
                    <path d={eC} fill={C.electron} stroke="var(--dg-surface)" strokeWidth={1} />
                    <path d={eM} stroke="var(--dg-surface)" strokeWidth={1.5} strokeLinecap="round" />
                  </g>
                );
              })()}
              {follow &&
                (() => {
                  const c = sim.carriers.find((k) => k.id === followId.current);
                  return c ? <circle cx={px(c.x)} cy={py(c.y)} r={r + 5} fill="none" stroke={C.electron} strokeWidth={2} /> : null;
                })()}
              {lostRecently && (
                <text x={px(0.5)} y={top + devH - 8} textAnchor="middle" className="label-strong">
                  It recombined. Following a new electron.
                </text>
              )}
              {/* net current arrow */}
              <text x={px(0.5)} y={top + devH + 18} textAnchor="middle" style={{ fill: C.ink2 }}>
                net current {Math.abs(I) < I_NOISE ? '≈ 0' : I > 0 ? '(p → n)' : '(n → p)'}
              </text>
              {Math.abs(I) >= I_NOISE && (
                <Arrow
                  x1={px(0.5) - (Math.sign(I) * Math.min(devW * 0.4, 20 + Math.abs(I) * 12)) / 2}
                  x2={px(0.5) + (Math.sign(I) * Math.min(devW * 0.4, 20 + Math.abs(I) * 12)) / 2}
                  y1={top + devH + 32}
                  y2={top + devH + 32}
                  color={C.ink}
                  width={Math.min(5, 1.5 + Math.abs(I) / 3)}
                />
              )}
            </svg>
          )}
        </div>
      </div>
      <div style={S.flux} role="group" aria-label="Time-averaged particle fluxes in the depletion region">
        <div style={S.fluxTitle}>
          Flux balance in the depletion region (time-averaged; arrows point the way the <em>particles</em> move)
        </div>
        <FluxRow
          label={
            <>
              electrons, <Term id="diffusion">diffusion</Term>
            </>
          }
          value={flux.current.eDiff}
          scale={fScale}
          color={C.electron}
        />
        <FluxRow
          label={
            <>
              electrons, <Term id="drift">drift</Term>
            </>
          }
          value={flux.current.eDrift}
          scale={fScale}
          color={C.electron}
          dash="5 3"
        />
        <FluxRow label="holes, diffusion" value={flux.current.hDiff} scale={fScale} color={C.hole} />
        <FluxRow label="holes, drift" value={flux.current.hDrift} scale={fScale} color={C.hole} dash="5 3" />
        <div style={S.fluxNote}>Max field ≈ {fmt(fieldMax, 2)} (reduced units). Solid: diffusion; dashed: drift.</div>
      </div>
    </DiagramFrame>
  );
}
