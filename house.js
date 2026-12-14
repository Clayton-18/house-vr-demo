// The house, in meters. Plan coordinates: x goes right, z goes down the page.
// Swap this file out for a real floor plan; app.js builds whatever is here.
//
// walls:     from/to points, thickness t, openings measured from the "from" point
//            (at = distance to the opening's center).
// rooms:     floor rectangles [x0, z0, x1, z1] with a floor type + color, and a label.
// furniture: axis-aligned boxes centered at (x, z); y = height off the floor.

export const house = {
  name: 'Sample 2-bed house',
  wallHeight: 2.7,
  wallColor: '#efeae2',
  start: { x: 3.5, z: 13, facing: 0 }, // facing in degrees; 0 = toward the house (up the plan)

  walls: [
    // exterior
    { from: [0, 0], to: [14, 0], t: 0.2, openings: [
      { type: 'window', at: 2.5, width: 1.5, sill: 0.9, head: 2.1 },
      { type: 'window', at: 6.5, width: 0.6, sill: 1.5, head: 2.1 },
      { type: 'window', at: 11, width: 1.8, sill: 0.9, head: 2.1 },
    ] },
    { from: [14, 0], to: [14, 10], t: 0.2, openings: [
      { type: 'window', at: 7, width: 1.5, sill: 1.1, head: 2.1 },
    ] },
    { from: [14, 10], to: [0, 10], t: 0.2, openings: [
      { type: 'window', at: 3, width: 1.5, sill: 1.1, head: 2.1 },   // kitchen
      { type: 'door', at: 10.5, width: 1.0, height: 2.1 },           // front door (x = 3.5)
      { type: 'window', at: 12.7, width: 1.6, sill: 0.6, head: 2.2 }, // living
    ] },
    { from: [0, 10], to: [0, 0], t: 0.2, openings: [
      { type: 'window', at: 3, width: 2.0, sill: 0.6, head: 2.2 },
    ] },
    // interior
    { from: [0, 4], to: [14, 4], t: 0.12, openings: [
      { type: 'door', at: 4.4, width: 0.9, height: 2.1 }, // bedroom 1
      { type: 'door', at: 6.5, width: 0.8, height: 2.1 }, // bath
      { type: 'door', at: 8.6, width: 0.9, height: 2.1 }, // bedroom 2
    ] },
    { from: [5, 0], to: [5, 4], t: 0.12, openings: [] },
    { from: [8, 0], to: [8, 4], t: 0.12, openings: [] },
  ],

  rooms: [
    { name: 'Bedroom 1', rect: [0, 0, 5, 4], floor: 'carpet', color: '#cdbfa6' },
    { name: 'Bath', rect: [5, 0, 8, 4], floor: 'tile', color: '#dfe4e8' },
    { name: 'Bedroom 2', rect: [8, 0, 14, 4], floor: 'carpet', color: '#b8c2ca' },
    { name: 'Living', rect: [0, 4, 7, 10], floor: 'wood', color: '#ffffff' },
    { name: 'Kitchen', rect: [7, 4, 14, 10], floor: 'tile', color: '#ece5d8' },
    { name: null, rect: [2.5, 10, 4.5, 12], floor: 'concrete', color: '#c9c6c0' }, // porch
    { name: null, rect: [3.0, 12, 4.0, 30], floor: 'concrete', color: '#c9c6c0' }, // path
  ],

  furniture: [
    // bedroom 1
    { x: 2.5, z: 1.25, w: 1.5, d: 2.0, h: 0.55, color: '#f4f1ea' },
    { x: 2.5, z: 0.18, w: 1.6, d: 0.08, h: 1.1, color: '#7a5a3c' },
    { x: 1.4, z: 0.4, w: 0.45, d: 0.4, h: 0.55, color: '#7a5a3c' },
    // bath
    { x: 7.55, z: 0.95, w: 0.75, d: 1.6, h: 0.55, color: '#fbfbfb' },
    { x: 5.6, z: 0.35, w: 0.9, d: 0.5, h: 0.85, color: '#556270' },
    { x: 6.5, z: 0.42, w: 0.4, d: 0.65, h: 0.45, color: '#fbfbfb' },
    // bedroom 2
    { x: 11.5, z: 1.15, w: 1.6, d: 2.0, h: 0.55, color: '#eef0f2' },
    { x: 11.5, z: 0.18, w: 1.7, d: 0.08, h: 1.1, color: '#3f4a56' },
    { x: 13.5, z: 3.0, w: 0.6, d: 1.2, h: 0.75, color: '#a07a52' },
    // living
    { x: 1.9, z: 7.6, w: 2.6, d: 1.8, h: 0.01, color: '#8c6f5a', solid: false }, // rug
    { x: 1.9, z: 8.9, w: 2.2, d: 0.9, h: 0.45, color: '#5f6f80' },              // sofa seat
    { x: 1.9, z: 9.25, w: 2.2, d: 0.2, h: 0.85, color: '#55657a' },             // sofa back
    { x: 1.9, z: 7.6, w: 1.1, d: 0.6, h: 0.4, color: '#6b4e36' },               // coffee table
    { x: 1.9, z: 4.3, w: 1.8, d: 0.4, h: 0.5, color: '#3a3a3a' },               // TV console
    { x: 1.9, z: 4.2, w: 1.4, d: 0.05, h: 0.8, y: 0.6, color: '#111111' },      // TV
    // kitchen
    { x: 11.2, z: 4.36, w: 3.8, d: 0.6, h: 0.9, color: '#ffffff' },             // counter
    { x: 11.2, z: 4.36, w: 3.8, d: 0.62, h: 0.04, y: 0.9, color: '#3b3f45' },   // countertop
    { x: 11.2, z: 4.24, w: 3.8, d: 0.35, h: 0.7, y: 1.5, color: '#ffffff', solid: false }, // upper cabinets
    { x: 13.5, z: 4.41, w: 0.7, d: 0.7, h: 1.8, color: '#c9ccd0' },             // fridge
    { x: 11.2, z: 6.4, w: 2.2, d: 0.9, h: 0.92, color: '#2f4858' },             // island
    { x: 10.5, z: 8.6, w: 1.6, d: 0.9, h: 0.75, color: '#8a6a4a' },             // dining table
  ],
};
