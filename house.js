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
const door = (c, w, height = 2.03) => ({ type: 'door', c, w, height });
const win = (c, w, sill = 0.75, head = 2.2) => ({ type: 'window', c, w, sill, head });
const R = (name, x0, y0, x1, y1, floor, color) => ({ name, rect: [X(x0), Z(y0), X(x1), Z(y1)], floor, color });
// furniture from a px rectangle
const F = (x0, y0, x1, y1, h, color, opts = {}) => ({
  x: X((x0 + x1) / 2), z: Z((y0 + y1) / 2), w: (x1 - x0) * PX, d: (y1 - y0) * PX, h, color, ...opts,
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

  walls: [
    // ---- exterior, clockwise from the nook's west wall ----
    W(15, 86, 15, 562, EXT, { out: 'W', openings: [win(378.5, 25)] }),                // bed 3 window
    W(15, 562, 148, 562, EXT, { out: 'S', openings: [win(83.5, 25)] }),               // bed 2 window
    W(148, 562, 148, 489, EXT, { out: 'E' }),                                         // porch, west side
    W(148, 489, 198, 489, EXT, { out: 'S', openings: [door(174, 28)] }),              // front door
    W(198, 489, 198, 562, EXT, { out: 'W' }),                                         // porch, east side
    W(198, 562, 381, 562, EXT, { out: 'S', openings: [{ type: 'panel', c: 289.5, w: 149, height: 7 * FT, color: '#ecebe7' }] }), // garage door
    W(381, 562, 381, 163.5, EXT, { out: 'E', openings: [win(291, 24)] }),             // bed 4 window
    W(381, 163.5, 381, 12, EXT, { out: 'E', paint: { side: 'W', color: ACCENT } }),   // primary bed, accent behind the bed
    W(381, 12, 110, 12, EXT, { out: 'N', openings: [win(320, 56), win(184.5, 57, 0.6, 2.3)] }), // primary + family windows
    W(110, 12, 110, 86, EXT, { out: 'W', paint: { side: 'E', color: ACCENT } }),      // family TV wall (patio behind)
    W(110, 86, 15, 86, EXT, { out: 'N', openings: [door(88.5, 25), win(52.5, 25, 0.9)] }), // patio door + nook window

    // ---- interior ----
    W(257.5, 12, 257.5, 163.5, INT, { openings: [door(149.5, 27)] }),   // family | primary bed
    W(198, 163.5, 381, 163.5, INT, { openings: [door(326.5, 23)] }),    // primary bed | WIC + bath
    W(198, 163.5, 198, 489, INT, { openings: [door(352, 30)] }),        // hall | WIC, laundry, garage
    W(198, 370, 381, 370, INT, { openings: [door(214, 30)] }),          // garage entry
    W(198, 268, 381, 268, INT, { openings: [door(353.5, 19)] }),        // WIC/bath | laundry, bed 4 (+ closet door)
    W(267.5, 268, 267.5, 370, INT, { openings: [door(352, 28)] }),      // laundry | bed 4
    W(198, 332, 267.5, 332, INT, { openings: [door(214, 30)] }),        // laundry door
    W(274, 195, 274, 268, INT, { openings: [door(209.5, 23)] }),        // WIC | primary bath
    W(250, 163.5, 250, 195, INT),                                       // toilet room
    W(309, 163.5, 309, 195, INT),
    W(250, 195, 309, 195, INT, { openings: [door(296, 26)] }),
    W(350, 196.5, 381, 196.5, INT),                                     // shower
    W(326, 245.5, 326, 268, INT),                                       // bed 4 closet
    W(326, 245.5, 381, 245.5, INT),
    W(15, 292.5, 148, 292.5, INT),                                      // kitchen | bed 3
    W(15, 246.5, 63, 246.5, INT, { openings: [door(52.5, 21)] }),       // pantry
    W(63, 246.5, 63, 292.5, INT),
    W(148, 292.5, 148, 401.5, INT, { openings: [door(304, 22)] }),      // hall | coat closet, bed 3 closet
    W(126, 292.5, 126, 365, INT, { openings: [door(344, 18)] }),
    W(126, 321, 148, 321, INT),
    W(126, 365, 148, 365, INT),
    W(15, 401.5, 148, 401.5, INT, { openings: [door(134, 26)] }),       // bed 3 door
    W(113.5, 401.5, 113.5, 453.5, INT, { openings: [door(441, 24)] }),  // bath 2 door
    W(15, 453.5, 148, 453.5, INT, { openings: [door(134, 26)] }),       // bed 2 door
    W(148, 453.5, 148, 489, INT),
    W(126, 489.5, 126, 562, INT, { openings: [door(526, 18)] }),        // bed 2 closet
    W(126, 489.5, 148, 489.5, INT),
  ],

  rooms: [
    R('Family Room', 110, 12, 257.5, 163.5, 'carpet', CARPET),
    R('Nook', 15, 86, 110, 246.5, 'plank', TILE),
    R(null, 63, 246.5, 110, 292.5, 'plank', TILE),
    R('Kitchen', 110, 163.5, 148, 292.5, 'plank', TILE),
    R('Pantry', 15, 246.5, 63, 292.5, 'plank', TILE),
    R('Primary Bedroom', 257.5, 12, 381, 163.5, 'carpet', CARPET),
    R('Walk-in Closet', 198, 195, 274, 268, 'carpet', CARPET),
    R(null, 198, 163.5, 250, 195, 'carpet', CARPET),
    R(null, 250, 163.5, 309, 195, 'plank', TILE),
    R(null, 309, 163.5, 381, 195, 'plank', TILE),
    R('Primary Bath', 274, 195, 381, 245.5, 'plank', TILE),
    R(null, 274, 245.5, 326, 268, 'plank', TILE),
    R(null, 326, 245.5, 381, 268, 'carpet', CARPET),
    R('Laundry', 198, 268, 267.5, 332, 'plank', TILE),
    R(null, 198, 332, 267.5, 370, 'plank', TILE),
    R('Bedroom 4', 267.5, 268, 381, 370, 'carpet', CARPET),
    R('Garage', 198, 370, 381, 562, 'concrete', '#cfccc6'),
    R(null, 148, 163.5, 198, 400, 'plank', TILE),
    R('Foyer', 148, 400, 198, 489, 'plank', TILE),
    R('Bedroom 3', 15, 292.5, 148, 401.5, 'carpet', CARPET),
    R('Bath 2', 15, 401.5, 113.5, 453.5, 'plank', TILE),
    R(null, 113.5, 401.5, 148, 453.5, 'plank', TILE),
    R('Bedroom 2', 15, 453.5, 148, 562, 'carpet', CARPET),
    // outside
    R('Covered Patio', 15, 12, 110, 86, 'concrete', '#cfccc6'),
    R(null, 148, 489, 198, 562, 'concrete', '#cfccc6'),   // porch
    R(null, 160, 562, 188, 650, 'concrete', '#cfccc6'),   // walk
    R(null, 188, 625, 215, 650, 'concrete', '#cfccc6'),
    R(null, 215, 562, 364, 800, 'concrete', '#cfccc6'),   // driveway
  ],

  furniture: [
    // kitchen
    F(18, 183, 41, 216, 1.78, STEEL),                                   // fridge
    F(18, 216, 41, 246, 0.9, WHITE), F(18, 216, 42, 246, 0.04, GRANITE, { y: 0.9 }),
    F(63, 269, 148, 292, 0.9, WHITE), F(63, 268, 148, 292, 0.04, GRANITE, { y: 0.9 }),
    F(93, 269, 116, 292, 0.94, '#2b2d30'),                              // range
    F(93, 280, 116, 292, 0.42, STEEL, { y: 1.5, solid: false }),        // microwave
    F(63, 280, 93, 292, 0.75, WHITE, { y: 1.45, solid: false }),        // upper cabinets
    F(116, 280, 148, 292, 0.75, WHITE, { y: 1.45, solid: false }),
    F(80, 206, 142, 233, 0.9, WHITE), F(78, 204, 144, 235, 0.04, GRANITE, { y: 0.9 }), // sink island
    F(86, 194, 94, 202, 0.66, '#8a5a32', { solid: false, shape: 'cyl' }),  // stools
    F(107, 194, 115, 202, 0.66, '#8a5a32', { solid: false, shape: 'cyl' }),
    F(128, 194, 136, 202, 0.66, '#8a5a32', { solid: false, shape: 'cyl' }),
    // nook
    F(45, 120, 80, 155, 0.76, '#f1efea', { shape: 'cyl' }),             // round table
    F(54, 108, 70, 118, 0.9, '#1d1d1d', { solid: false }), F(54, 157, 70, 167, 0.9, '#1d1d1d', { solid: false }),
    F(33, 130, 43, 146, 0.9, '#1d1d1d', { solid: false }), F(82, 130, 92, 146, 0.9, '#1d1d1d', { solid: false }),
    F(35, 100, 90, 175, 0.01, '#4a4f57', { solid: false }),             // rug
    // family room
    F(130, 30, 245, 130, 0.01, '#a9a49b', { solid: false }),            // rug
    F(111, 25, 124, 72, 0.6, '#5b6168'),                                // TV console
    F(111, 30, 113, 67, 0.72, '#111111', { y: 1.0, solid: false }),     // TV
    F(226, 40, 252, 122, 0.45, '#8a4b2c'),                              // sofa seat
    F(246, 40, 255, 122, 0.85, '#7d4327'),                              // sofa back
    F(162, 68, 190, 96, 0.42, '#a0724a', { shape: 'cyl' }),             // coffee table
    // primary bedroom
    F(317, 54, 378, 119, 0.6, '#f3efe6'),                               // king bed
    F(375, 51, 380, 122, 1.3, '#e9e4da'),                               // headboard
    F(363, 36, 378, 50, 0.62, '#7a5132'), F(363, 123, 378, 137, 0.62, '#7a5132'),
    F(305, 66, 315, 107, 0.45, '#cfc6b8'),                              // bench
    // primary bath
    F(276, 248, 325, 266, 0.86, WHITE), F(275, 247, 325, 267, 0.04, '#eeeeec', { y: 0.86 }), // vanity
    F(355, 199, 379, 243, 2.0, WHITE),                                  // open shelving
    F(351, 166, 379, 194, 0.06, '#f4f4f2', { solid: false }),           // shower pan
    F(272, 166, 286, 184, 0.42, WHITE),                                 // toilet
    // walk-in closet shelving
    F(200, 196, 208, 266, 0.03, WHITE, { y: 1.65, solid: false }),
    F(264, 222, 272, 266, 0.03, WHITE, { y: 1.65, solid: false }),
    // laundry
    F(237, 282, 265, 302, 0.95, '#f2f2f2'), F(237, 304, 265, 324, 0.95, '#f2f2f2'),
    // bedroom 4
    F(300, 306, 348, 367, 0.55, '#eceae4'), F(298, 365, 350, 369, 1.1, '#6d6f73'),
    F(352, 354, 366, 367, 0.6, '#7a5132'),
    // bedroom 3
    F(45, 295, 92, 356, 0.55, '#eceae4'), F(43, 295, 94, 299, 1.1, '#6d6f73'),
    // bath 2
    F(18, 404, 44, 452, 0.55, WHITE),                                   // tub
    F(50, 404, 62, 421, 0.42, WHITE),                                   // toilet
    F(66, 403, 90, 416, 0.86, WHITE),                                   // vanity
    F(91, 403, 112, 422, 2.0, WHITE),                                   // shelves
    // bedroom 2
    F(17, 481, 79, 528, 0.55, '#eceae4'), F(17, 479, 21, 530, 1.1, '#6d6f73'),
    // garage
    F(357, 373, 378, 394, 1.5, '#d9d9d6', { shape: 'cyl' }),            // water heater
    // patio post
    F(13, 10, 19, 16, 2.74, WHITE),
  ],
};
