// Texas Cali plan (D.R. Horton X40 series, Hickory Grove, Denton TX), single story, 4 bed / 2 bath.
// Traced from the builder's published floor-plan image (398 x 588 px). The plan has no room
// dimensions, so scale comes from the 40 ft overall width (372 px): 9.3 px per foot.
// Checks: the 2-car garage comes out 19.7 x 20.6 ft, conditioned area about 1,850 sq ft (listed 1,836-1,861).
//
// Authoring is in plan pixels (x right, y down the page) and converted to meters here, so the app
// only ever sees meters. Heights (h, y, sill, head) are already in meters.

const PX = 0.3048 / 9.3;
const X = (px) => (px - 15) * PX;
const Z = (py) => (py - 12) * PX;
const FT = 0.3048;

// wall from (x1,y1) to (x2,y2) in px. Openings: c = center along the wall (px, absolute x for
// horizontal walls, absolute y for vertical), w = width in px.
function W(x1, y1, x2, y2, t, opts = {}) {
  const horizontal = Math.abs(y2 - y1) < Math.abs(x2 - x1);
  const start = horizontal ? x1 : y1;
  return {
    from: [X(x1), Z(y1)], to: [X(x2), Z(y2)], t,
    out: opts.out, paint: opts.paint,
    openings: (opts.openings || []).map((o) => ({ ...o, at: Math.abs(o.c - start) * PX, width: o.w * PX })),
  };
}
const door = (c, w, opts = {}) => ({ type: 'door', c, w, height: 2.03, ...opts });
const win = (c, w, sill = 0.75, head = 2.2) => ({ type: 'window', c, w, sill, head });
const R = (name, x0, y0, x1, y1, floor, color) => ({ name, rect: [X(x0), Z(y0), X(x1), Z(y1)], floor, color });
// furniture from a px rectangle. type picks the builder (cabinet, bed, vanity, ...); face = which way its front points.
const F = (x0, y0, x1, y1, h, opts = {}) => ({
  x: X((x0 + x1) / 2), z: Z((y0 + y1) / 2), w: (x1 - x0) * PX, d: (y1 - y0) * PX, h, ...opts,
});
// a downloaded model (Poly Haven, CC0) centered at (cx, cy) px; w/d (px) is its footprint for collision
const MOD = (model, cx, cy, face, w = 0, d = 0, opts = {}) => ({
  type: 'model', model, face, x: X(cx), z: Z(cy), w: w * PX, d: d * PX, h: 1, solid: w > 0, ...opts,
});

const EXT = 0.2, INT = 0.12;
const ACCENT = '#b8613f';
const WHITE = '#f6f5f2', GRANITE = '#d9d4cc', STEEL = '#b9bdc2';
const TILE = '#d8d0c6', CARPET = '#bdb6ac';

export const house = {
  name: 'Texas Cali (D.R. Horton X40), Denton TX',
  wallHeight: 9 * FT,
  wallColor: '#d8d8d4',
  exteriorColor: '#9b7b66', // brick-tone cladding on the outside faces
  start: { x: X(174), z: Z(720), facing: 0 },
  roofPitch: 0.5,

  walls: [
    // ---- exterior, clockwise from the nook's west wall ----
    W(15, 86, 15, 562, EXT, { out: 'W', openings: [win(378.5, 25)] }),                // bed 3 window
    W(15, 562, 148, 562, EXT, { out: 'S', openings: [win(83.5, 25)] }),               // bed 2 window
    W(148, 562, 148, 489, EXT, { out: 'E' }),                                         // porch, west side
    W(148, 489, 198, 489, EXT, { out: 'S', openings: [door(174, 28, { leaf: true, leafKey: 'c_4a4038' })] }),              // front door
    W(198, 489, 198, 562, EXT, { out: 'W' }),                                         // porch, east side
    W(198, 562, 381, 562, EXT, { out: 'S', openings: [{ type: 'panel', c: 289.5, w: 149, height: 7 * FT, color: '#ecebe7' }] }), // garage door
    W(381, 562, 381, 163.5, EXT, { out: 'E', openings: [win(291, 24)] }),             // bed 4 window
    W(381, 163.5, 381, 12, EXT, { out: 'E', paint: { side: 'W', color: ACCENT } }),   // primary bed, accent behind the bed
    W(381, 12, 110, 12, EXT, { out: 'N', openings: [win(320, 56), win(184.5, 57, 0.6, 2.3)] }), // primary + family windows
    W(110, 12, 110, 86, EXT, { out: 'W', paint: { side: 'E', color: ACCENT } }),      // family TV wall (patio behind)
    W(110, 86, 15, 86, EXT, { out: 'N', openings: [door(88.5, 25, { leaf: true }), win(52.5, 25, 0.9)] }), // patio door + nook window

    // ---- interior ----
    W(257.5, 12, 257.5, 163.5, INT, { openings: [door(149.5, 27, { swing: -1, hinge: 'end' })] }),   // family | primary bed
    W(198, 163.5, 381, 163.5, INT, { openings: [door(326.5, 23)] }),    // primary bed | WIC + bath
    W(198, 163.5, 198, 489, INT, { openings: [door(352, 30, { leaf: false })] }),        // hall | WIC, laundry, garage
    W(198, 370, 381, 370, INT, { openings: [door(214, 30, { swing: -1 })] }),          // garage entry
    W(198, 268, 381, 268, INT, { openings: [door(353.5, 19, { leaf: false })] }),        // WIC/bath | laundry, bed 4 (+ closet door)
    W(267.5, 268, 267.5, 370, INT, { openings: [door(352, 28, { swing: -1, hinge: 'end' })] }),      // laundry | bed 4
    W(198, 332, 267.5, 332, INT, { openings: [door(214, 30, { swing: -1 })] }),        // laundry door
    W(274, 195, 274, 268, INT, { openings: [door(209.5, 23)] }),        // WIC | primary bath
    W(250, 163.5, 250, 195, INT),                                       // toilet room
    W(309, 163.5, 309, 195, INT),
    W(250, 195, 309, 195, INT, { openings: [door(296, 26, { hinge: 'end' })] }),
    W(350, 196.5, 381, 196.5, INT),                                     // shower
    W(326, 245.5, 326, 268, INT),                                       // bed 4 closet
    W(326, 245.5, 381, 245.5, INT),
    W(15, 292.5, 148, 292.5, INT),                                      // kitchen | bed 3
    W(15, 246.5, 63, 246.5, INT, { openings: [door(52.5, 21)] }),       // pantry
    W(63, 246.5, 63, 292.5, INT),
    W(148, 292.5, 148, 401.5, INT, { openings: [door(304, 22, { leaf: false })] }),      // hall | coat closet, bed 3 closet
    W(126, 292.5, 126, 365, INT, { openings: [door(344, 18, { leaf: false })] }),
    W(126, 321, 148, 321, INT),
    W(126, 365, 148, 365, INT),
    W(15, 401.5, 148, 401.5, INT, { openings: [door(134, 26, { swing: -1, hinge: 'end' })] }),       // bed 3 door
    W(113.5, 401.5, 113.5, 453.5, INT, { openings: [door(441, 24, { hinge: 'end' })] }),  // bath 2 door
    W(15, 453.5, 148, 453.5, INT, { openings: [door(134, 26, { hinge: 'end' })] }),       // bed 2 door
    W(148, 453.5, 148, 489, INT),
    W(126, 489.5, 126, 562, INT, { openings: [door(526, 18, { leaf: false })] }),        // bed 2 closet
    W(126, 489.5, 148, 489.5, INT),
  ],

  rooms: [
    R('Family Room', 110, 12, 257.5, 163.5, 'carpet'),
    R('Nook', 15, 86, 110, 246.5, 'plank'),
    R(null, 63, 246.5, 110, 292.5, 'plank'),
    R('Kitchen', 110, 163.5, 148, 292.5, 'plank'),
    R('Pantry', 15, 246.5, 63, 292.5, 'plank'),
    R('Primary Bedroom', 257.5, 12, 381, 163.5, 'carpet'),
    R('Walk-in Closet', 198, 195, 274, 268, 'carpet'),
    R(null, 198, 163.5, 250, 195, 'carpet'),
    R(null, 250, 163.5, 309, 195, 'plank'),
    R(null, 309, 163.5, 381, 195, 'plank'),
    R('Primary Bath', 274, 195, 381, 245.5, 'plank'),
    R(null, 274, 245.5, 326, 268, 'plank'),
    R(null, 326, 245.5, 381, 268, 'carpet'),
    R('Laundry', 198, 268, 267.5, 332, 'plank'),
    R(null, 198, 332, 267.5, 370, 'plank'),
    R('Bedroom 4', 267.5, 268, 381, 370, 'carpet'),
    R('Garage', 198, 370, 381, 562, 'concrete'),
    R(null, 148, 163.5, 198, 400, 'plank'),
    R('Foyer', 148, 400, 198, 489, 'plank'),
    R('Bedroom 3', 15, 292.5, 148, 401.5, 'carpet'),
    R('Bath 2', 15, 401.5, 113.5, 453.5, 'plank'),
    R(null, 113.5, 401.5, 148, 453.5, 'plank'),
    R('Bedroom 2', 15, 453.5, 148, 562, 'carpet'),
    // outside
    { ...R('Covered Patio', 15, 12, 110, 86, 'concrete'), outdoor: true },
    R(null, 148, 489, 198, 562, 'concrete'),   // porch
    R(null, 160, 562, 188, 650, 'concrete'),   // walk
    R(null, 188, 625, 215, 650, 'concrete'),
    R(null, 215, 562, 364, 800, 'concrete'),   // driveway
  ],

  // wood privacy fence around the back yard (meters)
  fence: {
    runs: [
      [X(15) - 1.5, Z(12) - 6.5, X(381) + 1.5, Z(12) - 6.5],
      [X(15) - 1.5, Z(12) - 6.5, X(15) - 1.5, Z(260)],
      [X(381) + 1.5, Z(12) - 6.5, X(381) + 1.5, Z(260)],
      [X(15) - 1.5, Z(260), X(15) - 0.12, Z(260)],
      [X(381) + 1.5, Z(260), X(381) + 0.12, Z(260)],
    ],
  },

  furniture: [
    // ---- kitchen: white shaker cabinets, light granite, stainless ----
    F(18, 183, 41, 216, 1.78, { type: 'fridge', face: 'E' }),
    F(18, 216, 41, 246, 0.94, { type: 'cabinet', face: 'E' }),
    F(18, 216, 29, 246, 0.76, { type: 'upper', face: 'E', y: 1.45, solid: false }),
    F(63, 269, 93, 292, 0.94, { type: 'cabinet', face: 'N' }),
    F(116, 269, 148, 292, 0.94, { type: 'cabinet', face: 'N' }),
    F(93, 269, 116, 292, 0.91, { type: 'range', face: 'N' }),
    F(63, 281, 93, 292, 0.76, { type: 'upper', face: 'N', y: 1.45, solid: false }),
    F(116, 281, 148, 292, 0.76, { type: 'upper', face: 'N', y: 1.45, solid: false }),
    F(94, 281, 115, 292, 0.4, { type: 'microwave', face: 'N', y: 1.52, solid: false }),
    F(80, 206, 142, 233, 0.94, { type: 'cabinet', face: 'S', sink: true, sinkAt: -0.2, appliance: 3 }),
    F(78, 200, 144, 206, 0.03, { key: 'granite', y: 0.91, solid: false }),   // seating overhang
    MOD('bar_chair_round_01', 90, 196, 'S'), MOD('bar_chair_round_01', 111, 196, 'S'), MOD('bar_chair_round_01', 132, 196, 'S'),
    // ---- nook: round table, four chairs ----
    F(30, 100, 96, 176, 0.012, { type: 'rug', color: '#4a4f57' }),
    F(58, 133, 68, 143, 0.72, { type: 'cyl', color: '#2b2b2b' }),
    F(44, 119, 82, 157, 0.04, { type: 'cyl', color: '#f1efea', y: 0.72 }),
    MOD('dining_chair_02', 63, 113, 'S'), MOD('dining_chair_02', 63, 163, 'N'),
    MOD('dining_chair_02', 38, 138, 'E'), MOD('dining_chair_02', 88, 138, 'W'),
    // ---- family room ----
    F(140, 28, 240, 125, 0.012, { type: 'rug', color: '#b2ada4' }),
    MOD('modern_wooden_cabinet', 119, 49, 'E', 12, 58, { scale: 0.75 }),
    F(113, 30, 115, 68, 0.72, { type: 'tv', face: 'E', y: 1.02, solid: false }),
    F(227, 16, 256, 82, 0.85, { type: 'sofa', face: 'W', color: '#8a4b2c', cushions: 3 }),
    MOD('throw_pillows_01', 246, 49, 'W', 0, 0, { y: 0.53 }),
    MOD('modern_arm_chair_01', 222, 128, 'W', 28, 26),
    MOD('coffee_table_round_01', 177, 49, 'E', 28, 28, { scale: 0.7 }),
    MOD('pachira_aquatica_01', 246, 96, 'W', 12, 12, { node: '_a$', bake: false }),
    F(145, 13, 158, 17, 2.45, { type: 'curtain', face: 'S', color: '#dcd6cc' }),
    F(211, 13, 224, 17, 2.45, { type: 'curtain', face: 'S', color: '#dcd6cc' }),
    // ---- primary bedroom ----
    F(313, 55, 375, 114, 0.6, { type: 'bed', face: 'W', frameKey: 'c_e3ddd2', headKey: 'c_e3ddd2', throwKey: 'c_8c3b2a', headH: 1.35 }),
    MOD('side_table_01', 369, 44, 'W', 14, 17), MOD('side_table_01', 369, 125, 'W', 14, 17),
    F(366, 40, 372, 46, 0.32, { type: 'cyl', color: '#ece6da', y: 0.55, solid: false }),
    F(363, 37, 375, 49, 0.28, { type: 'cyl', color: '#f6f1e6', y: 0.87, solid: false }),
    F(366, 122, 372, 128, 0.32, { type: 'cyl', color: '#ece6da', y: 0.55, solid: false }),
    F(363, 119, 375, 131, 0.28, { type: 'cyl', color: '#f6f1e6', y: 0.87, solid: false }),
    F(298, 66, 309, 103, 0.45, { color: '#cfc6b8' }),                                  // bench
    F(260, 30, 274, 92, 0.82, { color: '#6b4a31' }),                                   // dresser
    F(281, 13, 293, 17, 2.45, { type: 'curtain', face: 'S', color: '#cfc8bb' }),
    F(347, 13, 359, 17, 2.45, { type: 'curtain', face: 'S', color: '#cfc8bb' }),
    // ---- primary bath: long vanity, walk-in shower, open shelving ----
    F(276, 248, 325, 266, 0.86, { type: 'vanity', face: 'N' }),
    F(351, 166, 379, 194, 0.06, { color: '#f4f4f2', solid: false }),
    F(349, 165, 351, 181, 2.0, { type: 'glasspanel', face: 'E', solid: false }),
    F(355, 199, 379, 243, 2.0, { type: 'shelves', face: 'W' }),
    F(272, 165, 287, 187, 0.8, { type: 'toilet', face: 'S' }),
    // ---- walk-in closet shelving ----
    F(199, 196, 210, 266, 0.03, { color: '#f6f5f2', y: 1.7, solid: false }),
    F(262, 222, 273, 266, 0.03, { color: '#f6f5f2', y: 1.7, solid: false }),
    // ---- laundry ----
    F(237, 282, 265, 302, 0.95, { type: 'washer', face: 'W' }),
    F(237, 304, 265, 324, 0.95, { type: 'washer', face: 'W' }),
    // ---- bedroom 4 ----
    F(300, 306, 348, 368, 0.6, { type: 'bed', face: 'N', throwKey: 'c_4f6170' }),
    MOD('side_table_01', 358, 361, 'N', 17, 14),
    // ---- bedroom 3 ----
    F(45, 295, 92, 357, 0.6, { type: 'bed', face: 'S', throwKey: 'c_7a8a6a' }),
    MOD('side_table_01', 101, 300, 'S', 17, 14),
    // ---- bath 2 ----
    F(18, 404, 44, 452, 0.55, { type: 'tub', face: 'E' }),
    F(48, 404, 63, 425, 0.8, { type: 'toilet', face: 'S' }),
    F(66, 403, 90, 418, 0.86, { type: 'vanity', face: 'S' }),
    F(91, 403, 112, 421, 2.0, { type: 'shelves', face: 'S' }),
    // ---- bedroom 2 ----
    F(18, 481, 80, 528, 0.6, { type: 'bed', face: 'E', throwKey: 'c_a35a3c' }),
    // ---- garage, patio, yard ----
    F(357, 373, 378, 394, 1.5, { type: 'cyl', color: '#d9d9d6' }),
    F(13, 10, 19, 16, 2.74, { color: '#f6f5f2' }),
    MOD('shrub_02', 45, 580, 'S', 0, 0, { node: '_b$', bake: false }),
    MOD('shrub_02', 105, 580, 'S', 0, 0, { node: '_d$', bake: false }),
  ],
};
