/** `config` stays free-form at the HTTP edge (`ADR-0003`); the variant parser validates it. */
export const LEVEL_CONFIG_DESCRIPTION = [
  'Variant-specific level payload, validated by the variant registered for `gameId`.',
  'For `hexa_fit`:',
  '`figure.cells` (target shape) and `pieces[].cells` (polyhex pieces with a `pieceId`), as',
  'axial `{ q, r }` coordinates, where the piece areas must add up to the figure area;',
  'optional `parMoves` and `parSeconds` (integers >= 1, the par used to award stars);',
  'optional `levelId` (the client-side level identity, unique per `gameId`);',
  'optional `solution` (`{ pieceId, rotation: 0-5, origin: { q, r } }` per piece, each piece at most once).',
  'Ordering comes from `levelNumber`; an `order` field is ignored.',
].join(' ');

export function hexaFitConfigExample(
  parMoves: number,
  parSeconds: number,
): Record<string, unknown> {
  return {
    figure: {
      cells: [
        { q: 0, r: 0 },
        { q: 1, r: 0 },
        { q: 0, r: 1 },
      ],
    },
    pieces: [
      {
        pieceId: 'p1',
        cells: [
          { q: 0, r: 0 },
          { q: 1, r: 0 },
        ],
      },
      {
        pieceId: 'p2',
        cells: [{ q: 0, r: 0 }],
      },
    ],
    parMoves,
    parSeconds,
    levelId: 'hexa_fit_16',
    solution: [
      { pieceId: 'p1', rotation: 0, origin: { q: 0, r: 0 } },
      { pieceId: 'p2', rotation: 0, origin: { q: 0, r: 1 } },
    ],
  };
}
