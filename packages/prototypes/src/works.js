/** Sample works for the prototypes (made up; each drawing is generated from its seed). */
export const WORKS = [
  ['Arcs 01', 'arcs', 1911, 1, 'Truchet'], ['Weave 02', 'weave', 7340, 0.75, 'Truchet'],
  ['Moire 03', 'moire', 412, 1.33, 'Interference'], ['Halftone 04', 'halftone', 88, 0.8, 'Fields'],
  ['Flow 05', 'flow', 5021, 1.5, 'Fields'], ['Diagonals 06', 'diagonals', 3, 1, 'Truchet'],
  ['Moire 07', 'moire', 9001, 0.66, 'Interference'], ['Arcs 08', 'arcs', 264, 1.25, 'Truchet'],
  ['Halftone 09', 'halftone', 1203, 1, 'Fields'], ['Flow 10', 'flow', 77, 0.75, 'Fields'],
  ['Weave 11', 'weave', 640, 1.5, 'Truchet'],
].map(([label, kind, seed, aspect, series], i) => ({ id: `w${i}`, label, kind, seed, aspect, series, year: 2019 + (i % 7) }));
