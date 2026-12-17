// 4 pets per biome. Archetypes are procedural chibi builders in src/entities/creatures.ts
export type Archetype =
  | 'crab' | 'star' | 'turtle' | 'bird' | 'fish' | 'snail' | 'ray' | 'seal'
  | 'octopus' | 'frog' | 'axolotl' | 'penguin' | 'whale' | 'jelly' | 'puffer';

export interface PetDef {
  id: string;
  name: string;
  arch: Archetype;
  c1: number; // body
  c2: number; // belly / accent
  c3: number; // detail
  biome: number;
  tier: number; // 0..3 (rarer eggs roll higher tiers)
  glow?: boolean;
}

const P = (biome: number, list: [string, Archetype, number, number, number, boolean?][]): PetDef[] =>
  list.map(([name, arch, c1, c2, c3, glow], tier) => ({
    id: name.toLowerCase().replace(/[^a-z]+/g, '-'), name, arch, c1, c2, c3, biome, tier, glow,
  }));

export const PETS: PetDef[] = [
  ...P(0, [
    ['Pebble Crab', 'crab', 0xff7a4e, 0xffd2a8, 0x3a2a2a],
    ['Sunny Star', 'star', 0xffb83f, 0xfff0b0, 0xff7a3f],
    ['Tidepool Turtle', 'turtle', 0x7fd27a, 0x3f8f5a, 0xffe6a8],
    ['Gull Chick', 'bird', 0xffffff, 0xffd23f, 0x9ab0c8],
  ]),
  ...P(1, [
    ['Clown Goby', 'fish', 0xff8a3f, 0xffffff, 0x2a2a3a],
    ['Coral Snail', 'snail', 0xff8fb8, 0xffe0c8, 0xd94f8a],
    ['Puff Pup', 'puffer', 0xffd84f, 0xfff6d8, 0xff8a3f],
    ['Reef Ray', 'ray', 0x6fb8ff, 0xffe6f6, 0xff6fa8],
  ]),
  ...P(2, [
    ['Kelp Otter', 'seal', 0x9a6a4a, 0xe8c8a0, 0x4a3020],
    ['Leafy Drake', 'fish', 0x8fd84f, 0xe8ffb0, 0x3f8f3f],
    ['Moss Octo', 'octopus', 0x5fbf7a, 0xc8f0a8, 0x2f6f4a],
    ['Jade Turtle', 'turtle', 0x3fbf9a, 0x1f6f5a, 0xd8ffe8],
  ]),
  ...P(3, [
    ['Lily Frog', 'frog', 0x7fcf4f, 0xf0ffd0, 0xff6fa8],
    ['Mud Axolotl', 'axolotl', 0xd8a07a, 0xffe0c8, 0xff6f8f],
    ['Bayou Snail', 'snail', 0x8a9a4a, 0xf0e0a8, 0x5a4a2a],
    ['Firefly Frog', 'frog', 0x2f4f6a, 0xffef7a, 0xffef7a, true],
  ]),
  ...P(4, [
    ['Pebble Penguin', 'penguin', 0x2a3550, 0xffffff, 0xffa03f],
    ['Snow Seal', 'seal', 0xf2f6ff, 0xd8e6ff, 0x3a4a6a],
    ['Ice Narwhal', 'whale', 0x8fb8e8, 0xeaf4ff, 0xfff8e0],
    ['Aurora Jelly', 'jelly', 0x9affea, 0xd6a8ff, 0xffffff, true],
  ]),
  ...P(5, [
    ['Dune Crab', 'crab', 0xe8a85a, 0xfff0c8, 0x5a3a1a],
    ['Sunset Star', 'star', 0xff7a5a, 0xffd28a, 0xa83a5a],
    ['Sand Tortoise', 'turtle', 0xd9a05a, 0x8a5a2a, 0xfff0c8],
    ['Mirage Ray', 'ray', 0xffb86a, 0xfff6e0, 0xff5a8a],
  ]),
  ...P(6, [
    ['Ember Axolotl', 'axolotl', 0xff6a3a, 0xffc88a, 0xffef5a, true],
    ['Magma Crab', 'crab', 0x3a2a2f, 0xff7a2a, 0xffd23f, true],
    ['Cinder Octo', 'octopus', 0xa83a2a, 0xff9a5a, 0x2a1a1a],
    ['Phoenix Gull', 'bird', 0xff5a2a, 0xffd23f, 0xfff0a0, true],
  ]),
  ...P(7, [
    ['Storm Gull', 'bird', 0xc8d8f0, 0x5a6a8a, 0xffe14a],
    ['Volt Jelly', 'jelly', 0xffe14a, 0x8fd8ff, 0xffffff, true],
    ['Thunder Ray', 'ray', 0x4a5a7a, 0xffe14a, 0xc8e6ff],
    ['Squall Whale', 'whale', 0x5a6a8a, 0xd8e6f6, 0xffe14a],
  ]),
  ...P(8, [
    ['Lantern Fish', 'fish', 0x2a3a6a, 0x7affea, 0xfff6a0, true],
    ['Glow Octo', 'octopus', 0x4a2a8a, 0x3affd0, 0xff7aff, true],
    ['Ghost Jelly', 'jelly', 0xd8f6ff, 0x7affea, 0xffffff, true],
    ['Abyss Whale', 'whale', 0x1a2a4a, 0x3affd0, 0x7affea, true],
  ]),
  ...P(9, [
    ['Comet Star', 'star', 0xffe6ff, 0xffb8f0, 0x8fd8ff, true],
    ['Nebula Jelly', 'jelly', 0xb88aff, 0xff9aff, 0xffffff, true],
    ['Cosmo Turtle', 'turtle', 0x6a4ac8, 0x2a1a5a, 0xffe6ff, true],
    ['Star Whale', 'whale', 0x3a2a8a, 0xffd6ff, 0xfff6a0, true],
  ]),
];

export const petsOfBiome = (b: number) => PETS.filter((p) => p.biome === b);
export const petById = (id: string) => PETS.find((p) => p.id === id);
