/**
 * Particle model of a p-n junction for the week-4 animation (a teaching toy in reduced units, not a device simulator).
 *
 * What is modelled, per carrier:
 *  - random thermal motion (a random walk with diffusion coefficient D)        → diffusion emerges
 *  - drift in the local field: holes along ξ, electrons against it (μ = D/kT)  → Einstein relation, kT = 1
 *  - recombination when an electron meets a hole; thermal pair generation      → np ≈ constant in the bulk
 *  - ohmic contacts at both ends that keep the majority density fixed and absorb minority carriers
 * The field is NOT prescribed: every step it is computed from the net charge (holes − electrons + donors − acceptors)
 * with Gauss's law in 1-D, ξ(x) = ξ(0) + κ∫ρ dx. A depletion region and its field therefore form by themselves.
 * An applied voltage is a boundary condition: the potential drop over the device is changed by V_a (forward bias
 * lowers it), and the carriers rearrange so that the change ends up across the junction.
 *
 * Units: length 1 = device length (p side 0–0.5, n side 0.5–1), height H; time in seconds of animation;
 * potential in units of kT/q.
 */

export interface SimParams {
  /** Number of acceptor ions (p side) and donor ions (n side). */
  NA: number;
  ND: number;
  /** Applied voltage in units of kT/q (+ = forward bias, p side positive). */
  Va: number;
}

export type Kind = 'e' | 'h';
export interface Carrier {
  id: number;
  kind: Kind;
  x: number;
  y: number;
}
export interface Ion {
  kind: 'A' | 'D'; // acceptor (−) or donor (+)
  x: number;
  y: number;
}
export interface Flash {
  x: number;
  y: number;
  age: number;
}

/** Thermal generation factor (calibrated so that a handful of minority carriers exist on each side). */
export let GEN = 0.03;
export const setGen = (g: number) => (GEN = g);

/** Calibrated equilibrium potential drop (kT/q) of the toy junction for the doping options used in the animation. */
export const V_EQ_DEFAULT = 6.0;

export const SIM = {
  H: 0.5,
  D: 0.012, // diffusion coefficient
  kT: 1,
  kappa: 0.55, // field per unit net (linear) charge: 1/ε in reduced units
  bins: 80,
  rRec: 0.01, // capture radius for recombination (small vs. the field length scale, or recombination is overestimated in the junction)
  pRec: 1, // capture probability per step when within rRec
  contactW: 0.04,
  dt: 1 / 120,
} as const;

/** Small deterministic RNG (mulberry32) so tests are reproducible. */
export function rng(seed = 1) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const gauss = () => {
    const u = Math.max(next(), 1e-12);
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * next());
  };
  return { next, gauss };
}

export class JunctionSim {
  p: SimParams;
  carriers: Carrier[] = [];
  ions: Ion[] = [];
  flashes: Flash[] = [];
  /** Field at bin edges (bins + 1 values), potential at bin edges. */
  field: number[] = [];
  psi: number[] = [];
  /** Time-averaged net charge per bin (for display). */
  rhoAvg: number[] = [];
  fieldAvg: number[] = [];
  /** Time-averaged densities per bin (for the flux bars). */
  nAvg: number[] = [];
  pAvg: number[] = [];
  /** Conventional current through the contacts (positive = from p to n), time-averaged, carriers per second. */
  current = 0;
  recombRate = 0;
  t = 0;
  /**
   * Equilibrium potential drop of the device; reference for bias. Tracked as a running average while V_a = 0 and the
   * junction has formed; until then the calibrated value (≈ 6 kT/q for both doping options, from test runs) is used.
   */
  private vEq: number | null = null;
  private dropAvg = V_EQ_DEFAULT;
  private nextId = 1;
  private R: ReturnType<typeof rng>;
  /** Cumulative counters (net charge through the contacts, recombination events), for tests and calibration. */
  contactEvents = 0;
  recEvents = 0;

  constructor(p: SimParams, seed = 7) {
    this.p = { ...p };
    this.R = rng(seed);
    this.reset(true);
  }

  /** Neutral, separated start: every ion has its own carrier somewhere on its side (just after contact). */
  reset(_separated = true) {
    const { NA, ND } = this.p;
    const { H } = SIM;
    this.ions = [];
    this.carriers = [];
    this.flashes = [];
    // ions on a jittered grid
    const place = (n: number, x0: number, x1: number, kind: 'A' | 'D') => {
      const cols = Math.max(1, Math.round(Math.sqrt((n * (x1 - x0)) / H)));
      const rows = Math.ceil(n / cols);
      let k = 0;
      for (let r = 0; r < rows && k < n; r++)
        for (let c = 0; c < cols && k < n; c++, k++)
          this.ions.push({
            kind,
            x: x0 + ((c + 0.5 + (this.R.next() - 0.5) * 0.5) / cols) * (x1 - x0),
            y: ((r + 0.5 + (this.R.next() - 0.5) * 0.5) / rows) * H,
          });
    };
    place(NA, 0, 0.5, 'A');
    place(ND, 0.5, 1, 'D');
    for (let i = 0; i < NA; i++) this.add('h', this.R.next() * 0.5, this.R.next() * H);
    for (let i = 0; i < ND; i++) this.add('e', 0.5 + this.R.next() * 0.5, this.R.next() * H);
    const nb = SIM.bins;
    this.rhoAvg = new Array(nb).fill(0);
    this.fieldAvg = new Array(nb + 1).fill(0);
    this.nAvg = new Array(nb).fill(0);
    this.pAvg = new Array(nb).fill(0);
    this.current = 0;
    this.recombRate = 0;
    this.t = 0;
    this.computeField();
  }

  setParams(p: Partial<SimParams>) {
    const dopingChanged = (p.NA !== undefined && p.NA !== this.p.NA) || (p.ND !== undefined && p.ND !== this.p.ND);
    this.p = { ...this.p, ...p };
    if (this.p.Va === 0) this.vEq = null; // re-lock from the running average next time a bias is applied
    if (dopingChanged) {
      this.vEq = null;
      this.dropAvg = V_EQ_DEFAULT;
      this.reset(true);
    }
  }

  private add(kind: Kind, x: number, y: number) {
    this.carriers.push({ id: this.nextId++, kind, x, y });
  }

  /** Majority density per unit area on each side. */
  private dens(kind: Kind) {
    return (kind === 'h' ? this.p.NA : this.p.ND) / (0.5 * SIM.H);
  }

  /** Thermal pair generation rate per unit area, chosen so that the minority density is ≈ majority / 60. */
  private genRate() {
    // Calibrated with the test runs: gives n·p ≈ const and a few minority carriers per side.
    return (GEN * Math.sqrt(this.p.NA * this.p.ND)) / (0.5 * SIM.H);
  }

  computeField() {
    const nb = SIM.bins;
    const dx = 1 / nb;
    const rho = new Array(nb).fill(0);
    const bin = (x: number) => Math.min(nb - 1, Math.max(0, Math.floor(x * nb)));
    for (const c of this.carriers) rho[bin(c.x)] += c.kind === 'h' ? 1 : -1;
    for (const ion of this.ions) rho[bin(ion.x)] += ion.kind === 'D' ? 1 : -1;
    // The contacts are ideal: any small global excess charge sits on the metal, not in the silicon.
    const mean = rho.reduce((a, b) => a + b, 0) / nb;
    for (let i = 0; i < nb; i++) rho[i] -= mean;
    // ξ at the edges with ξ(0) = E0; ψ = −∫ξ
    const E = new Array(nb + 1).fill(0);
    for (let i = 0; i < nb; i++) E[i + 1] = E[i] + SIM.kappa * rho[i];
    const psi = new Array(nb + 1).fill(0);
    for (let i = 0; i < nb; i++) psi[i + 1] = psi[i] - 0.5 * (E[i] + E[i + 1]) * dx;
    const drop = psi[nb] - psi[0];
    let E0 = 0;
    if (this.p.Va === 0) {
      if (this.t > 15) this.dropAvg += 0.002 * (drop - this.dropAvg);
    } else {
      if (this.vEq === null) this.vEq = this.dropAvg;
      // impose ψ(1) − ψ(0) = V_eq − V_a by a uniform offset field; carriers then screen it in the neutral regions
      const target = this.vEq - this.p.Va;
      E0 = -(target - drop); // ψ changes by −E0 over unit length
    }
    for (let i = 0; i <= nb; i++) {
      E[i] += E0;
      psi[i] -= E0 * (i * dx);
    }
    this.field = E;
    this.psi = psi;
    // display averages
    const a = 0.03;
    for (let i = 0; i < nb; i++) this.rhoAvg[i] += a * (rho[i] - this.rhoAvg[i]);
    for (let i = 0; i <= nb; i++) this.fieldAvg[i] += a * (E[i] - this.fieldAvg[i]);
  }

  /** Field at position x (linear interpolation between bin edges). */
  fieldAt(x: number) {
    const nb = SIM.bins;
    const f = Math.min(nb, Math.max(0, x * nb));
    const i = Math.min(nb - 1, Math.floor(f));
    return this.field[i] + (f - i) * (this.field[i + 1] - this.field[i]);
  }

  /** Potential drop over the device right now (kT/q), and the equilibrium reference. */
  get drop() {
    return this.psi[SIM.bins] - this.psi[0];
  }
  /** Time-averaged potential drop (from the averaged field), for display. */
  get dropAvgDisplay() {
    let v = 0;
    for (let i = 0; i < SIM.bins; i++) v -= (0.5 * (this.fieldAvg[i] + this.fieldAvg[i + 1])) / SIM.bins;
    return v;
  }
  get equilibriumDrop() {
    return this.vEq ?? this.dropAvg;
  }

  step() {
    const { D, kT, dt, H, contactW, rRec, pRec } = SIM;
    const mu = D / kT;
    const s = Math.sqrt(2 * D * dt);
    // 1. move: drift + random walk
    const nb = SIM.bins;
    for (const c of this.carriers) {
      // remove the carrier's own contribution to the binned field (no self-force): κq(f − x), f = position inside its bin
      const q = c.kind === 'h' ? 1 : -1;
      const fx = Math.min(nb, Math.max(0, c.x * nb));
      const f = fx - Math.min(nb - 1, Math.floor(fx));
      const E = this.fieldAt(c.x) - SIM.kappa * q * (f - c.x);
      const v = c.kind === 'h' ? mu * E : -mu * E;
      c.x += v * dt + s * this.R.gauss();
      c.y += s * this.R.gauss();
      if (c.y < 0) c.y = -c.y;
      if (c.y > H) c.y = 2 * H - c.y;
    }
    // 2. ohmic contacts at x = 0 and x = 1: walls reflect; the contacts exchange only MAJORITY carriers with the
    //    metal (reservoir strips below). Minority carriers can only disappear by recombination, which keeps the
    //    model in detailed balance at V_a = 0 (zero net current).
    let I = 0; // conventional current p → n in this step
    const keep: Carrier[] = [];
    for (const c of this.carriers) {
      if (c.x < 0) c.x = -c.x;
      if (c.x > 1) c.x = 2 - c.x;
      keep.push(c);
    }
    this.carriers = keep;
    // majority reservoirs: keep the density in the contact strips at the doping level
    const strip = (kind: Kind, x0: number) => this.carriers.filter((c) => c.kind === kind && c.x >= x0 && c.x < x0 + contactW);
    const target = (kind: Kind) => this.dens(kind) * contactW * H;
    for (const [kind, x0, sign] of [
      ['h', 0, 1],
      ['e', 1 - contactW, 1],
    ] as const) {
      const inStrip = strip(kind, x0);
      const tgt = target(kind);
      if (inStrip.length < tgt - 0.5) {
        this.add(kind, x0 + this.R.next() * contactW, this.R.next() * H);
        I += sign; // hole injected at the left / electron injected at the right: current p → n
      } else if (inStrip.length > tgt + 0.5) {
        const victim = inStrip[Math.floor(this.R.next() * inStrip.length)];
        this.carriers.splice(this.carriers.indexOf(victim), 1);
        I -= sign;
      }
    }
    // 3. recombination: electron–hole pairs closer than rRec
    const holes = this.carriers.filter((c) => c.kind === 'h');
    const electrons = this.carriers.filter((c) => c.kind === 'e');
    const dead = new Set<number>();
    const r2 = rRec * rRec;
    for (const e of electrons) {
      for (const h of holes) {
        if (dead.has(h.id)) continue;
        const dx = e.x - h.x;
        if (dx > rRec || dx < -rRec) continue;
        const dy = e.y - h.y;
        if (dx * dx + dy * dy < r2 && this.R.next() < pRec) {
          dead.add(h.id);
          dead.add(e.id);
          this.flashes.push({ x: (e.x + h.x) / 2, y: (e.y + h.y) / 2, age: 0 });
          this.recEvents++;
          break;
        }
      }
    }
    if (dead.size) this.carriers = this.carriers.filter((c) => !dead.has(c.id));
    // 4. thermal generation of pairs, uniformly
    let nGen = this.genRate() * H * dt;
    while (nGen > 0) {
      if (this.R.next() < Math.min(1, nGen)) {
        const x = this.R.next();
        const y = this.R.next() * H;
        // the pair separates at once (thermal velocity); place the hole just outside the capture radius
        const ang = this.R.next() * 2 * Math.PI;
        this.add('e', x, y);
        this.add('h', Math.min(1, Math.max(0, x + 2.5 * SIM.rRec * Math.cos(ang))), Math.min(H, Math.max(0, y + 2.5 * SIM.rRec * Math.sin(ang))));
      }
      nGen -= 1;
    }
    // 5. bookkeeping
    for (const f of this.flashes) f.age += dt;
    this.flashes = this.flashes.filter((f) => f.age < 0.5);
    this.contactEvents += I / 2; // both contacts counted: average
    const a = 0.0015; // ≈ 6 s averaging: a few hundred particles are noisy
    this.current += a * (I / 2 / dt - this.current);
    this.recombRate += a * (dead.size / 2 / dt - this.recombRate);
    this.t += dt;
    this.computeField();
    const nNow = new Array(nb).fill(0);
    const pNow = new Array(nb).fill(0);
    for (const c of this.carriers) {
      const b = Math.min(nb - 1, Math.max(0, Math.floor(c.x * nb)));
      if (c.kind === 'e') nNow[b]++;
      else pNow[b]++;
    }
    const b2 = 0.01;
    for (let i = 0; i < nb; i++) {
      this.nAvg[i] += b2 * (nNow[i] - this.nAvg[i]);
      this.pAvg[i] += b2 * (pNow[i] - this.pAvg[i]);
    }
  }

  /**
   * Time-averaged drift and diffusion particle fluxes (per unit height, + = towards +x) at position x, for electrons
   * and holes, from the averaged densities: drift = ±μ n ξ, diffusion = −D dn/dx (lecture 4 slide 27).
   */
  fluxesAt(x: number) {
    const nb = SIM.bins;
    const dx = 1 / nb;
    const i = Math.min(nb - 2, Math.max(1, Math.round(x * nb)));
    const area = dx * SIM.H;
    const n = (k: number) => this.nAvg[k] / area;
    const p = (k: number) => this.pAvg[k] / area;
    const E = this.fieldAvg[i];
    const mu = SIM.D / SIM.kT;
    const nMid = (n(i - 1) + n(i)) / 2;
    const pMid = (p(i - 1) + p(i)) / 2;
    return {
      eDrift: -mu * nMid * E,
      eDiff: (-SIM.D * (n(i) - n(i - 1))) / dx,
      hDrift: mu * pMid * E,
      hDiff: (-SIM.D * (p(i) - p(i - 1))) / dx,
    };
  }

  /** Width of the region where both carrier densities are below 25 % of the local doping (time-averaged). */
  depletionEdges() {
    const nb = SIM.bins;
    const area = SIM.H / nb;
    const nd = this.p.ND / (0.5 * SIM.H);
    const na = this.p.NA / (0.5 * SIM.H);
    let left = 0.5;
    let right = 0.5;
    for (let i = Math.floor(nb / 2) - 1; i >= 0; i--) {
      if (this.pAvg[i] / area < 0.25 * na) left = i / nb;
      else break;
    }
    for (let i = Math.floor(nb / 2); i < nb; i++) {
      if (this.nAvg[i] / area < 0.25 * nd) right = (i + 1) / nb;
      else break;
    }
    return { left, right };
  }

  count(kind: Kind, x0 = 0, x1 = 1) {
    let k = 0;
    for (const c of this.carriers) if (c.kind === kind && c.x >= x0 && c.x < x1) k++;
    return k;
  }
}
