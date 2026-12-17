// Boat table — boats replace "trails": they multiply Power and set speed/cargo/handling.
export type BoatId =
  | 'raft' | 'rowboat' | 'sloop' | 'steamer' | 'catamaran' | 'longship'
  | 'speedboat' | 'galleon' | 'hydrofoil' | 'duck' | 'clipper';

export interface BoatDef {
  id: BoatId;
  name: string;
  blurb: string;
  mult: number; // Power multiplier
  cost: number;
  speed: number; // base m/s
  accel: number; // m/s^2
  turn: number; // rad/s at speed
  cargo: number; // slots
  capacityKg: number; // weight where speed halves
  radius: number; // collision radius
  length: number;
}

export const BOATS: BoatDef[] = [
  { id: 'raft', name: 'Driftwood Raft', blurb: 'Logs, rope and hope.', mult: 1, cost: 0, speed: 11, accel: 6, turn: 1.7, cargo: 1, capacityKg: 6, radius: 2.2, length: 4.5 },
  { id: 'rowboat', name: 'Rowboat', blurb: 'Pull those oars!', mult: 1.5, cost: 200, speed: 12, accel: 7, turn: 1.9, cargo: 1, capacityKg: 9, radius: 2.2, length: 5 },
  { id: 'sloop', name: 'Gull Sloop', blurb: 'A sail that catches every breeze.', mult: 2.5, cost: 2e3, speed: 14, accel: 7, turn: 1.6, cargo: 2, capacityKg: 14, radius: 2.8, length: 7 },
  { id: 'steamer', name: 'Paddle Steamer', blurb: 'Chuff-chuff, splash-splash.', mult: 4, cost: 1.5e4, speed: 15, accel: 8, turn: 1.5, cargo: 2, capacityKg: 22, radius: 3.2, length: 8 },
  { id: 'catamaran', name: 'Catamaran', blurb: 'Two hulls, twice the fun.', mult: 6, cost: 1.2e5, speed: 17, accel: 9, turn: 1.7, cargo: 3, capacityKg: 32, radius: 3.4, length: 8 },
  { id: 'longship', name: 'Serpent Longship', blurb: 'Twelve oars and a dragon grin.', mult: 9, cost: 1e6, speed: 18, accel: 9, turn: 1.4, cargo: 3, capacityKg: 45, radius: 3.6, length: 11 },
  { id: 'speedboat', name: 'Speedboat', blurb: 'Nose up, rooster tail out.', mult: 14, cost: 8e6, speed: 22, accel: 13, turn: 1.8, cargo: 2, capacityKg: 55, radius: 3.0, length: 8 },
  { id: 'galleon', name: 'Galleon', blurb: 'Three masts of pure swagger.', mult: 20, cost: 7e7, speed: 17, accel: 7, turn: 1.1, cargo: 5, capacityKg: 120, radius: 4.6, length: 15 },
  { id: 'hydrofoil', name: 'Hydrofoil', blurb: 'Flies just above the waves.', mult: 30, cost: 6e8, speed: 24, accel: 12, turn: 1.6, cargo: 3, capacityKg: 110, radius: 3.4, length: 9 },
  { id: 'duck', name: 'Duck Paddler', blurb: 'Majestic. Unsinkable. Squeaky.', mult: 45, cost: 5e9, speed: 21, accel: 11, turn: 1.9, cargo: 4, capacityKg: 180, radius: 3.6, length: 8 },
  { id: 'clipper', name: 'Star Clipper', blurb: 'Sails woven from starlight.', mult: 70, cost: 5e10, speed: 26, accel: 13, turn: 1.6, cargo: 5, capacityKg: 300, radius: 4.2, length: 13 },
];

export const boatById = (id: BoatId) => BOATS.find((b) => b.id === id)!;
