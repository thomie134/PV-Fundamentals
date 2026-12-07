const v: Record<string, () => number> = {
  'fc-ohm': () => 12 / 4,
  'fc-ohm@0': () => 12 * 4,
  'fc-power': () => 3.0 * 3.0 * 5,
  'fc-power@0': () => 3.0 * 5,
};
export default v;
