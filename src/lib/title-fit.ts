/**
 * Page titles are never split inside a word. A title whose widest word would
 * not fit its column at full size gets a `.fit-NN` class (global.css): its
 * font may then grow to at most 1000/NN cqi of the column, where NN/10 is the
 * word's width in em, rounded up to half an em.
 */

/**
 * Advance widths in em of Newsreader at title size (weight 560, letter-spacing
 * −0.02em), measured in Chromium. Smaller sizes are a little wider (optical
 * size), hence the margin below.
 */
const EM: Record<string, number> = {
  a: 0.537, b: 0.604, c: 0.49, d: 0.617, e: 0.51, f: 0.35, g: 0.537, h: 0.616, i: 0.3, j: 0.282, k: 0.601,
  l: 0.294, m: 0.915, n: 0.624, o: 0.582, p: 0.616, q: 0.602, r: 0.446, s: 0.438, t: 0.402, u: 0.604,
  v: 0.588, w: 0.827, x: 0.579, y: 0.577, z: 0.499, æ: 0.79, ø: 0.596, å: 0.537,
  A: 0.759, B: 0.694, C: 0.719, D: 0.785, E: 0.702, F: 0.64, G: 0.783, H: 0.858, I: 0.381, J: 0.412,
  K: 0.803, L: 0.65, M: 1.06, N: 0.786, O: 0.813, P: 0.668, Q: 0.814, R: 0.741, S: 0.59, T: 0.748,
  U: 0.804, V: 0.745, W: 1.066, X: 0.766, Y: 0.733, Z: 0.68, Æ: 1.078, Ø: 0.826, Å: 0.759,
  "-": 0.33, "–": 0.482, ".": 0.248, ",": 0.25, ":": 0.28, ";": 0.285, "!": 0.276, "?": 0.495,
  "'": 0.203, "«": 0.424, "»": 0.442, "(": 0.256, ")": 0.256, "&": 0.775, "/": 0.247,
};
const DIGIT = 0.633;
const OTHER = 0.65;
const MARGIN = 1.04;

/** Width in em of the widest word; a hyphenated compound may break after its hyphen. */
export function widestWordEm(title: string): number {
  const parts = title.split(/\s+/).flatMap((word) => word.split(/(?<=[-–])/));
  return Math.max(0, ...parts.map((part) => [...part].reduce((sum, c) => sum + (EM[c] ?? (/\d/.test(c) ? DIGIT : OTHER)), 0)));
}

/** The `.fit-NN` class for a title, or undefined when every word fits at any size. */
export function titleFitClass(title: string): string | undefined {
  const em = widestWordEm(title) * MARGIN;
  if (em <= 5.5) return undefined;
  return `fit-${Math.min(120, Math.ceil(em * 2) * 5)}`;
}
