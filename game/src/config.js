// Dusk Dock Fishing — data tables: species, spots, baits and gear.
// Everything the balance of the game depends on lives in this one file.

export const VIEW = { width: 1280, height: 720, waterline: 392 };

export const SPOTS = [
  {
    id: 'reeds', name: 'Reed Shallows', key: '1',
    blurb: 'Warm shallows. Small fish, quick bites.',
    depthBias: 0.15, biteSpeed: 1.25, accent: '#7fae5a',
  },
  {
    id: 'lilies', name: 'Lily Cove', key: '2',
    blurb: 'Shade under the pads. Patient, pretty fish.',
    depthBias: 0.4, biteSpeed: 0.95, accent: '#4e9a6f',
  },
  {
    id: 'pilings', name: 'Old Pilings', key: '3',
    blurb: 'Snags and shadows. Bass country.',
    depthBias: 0.55, biteSpeed: 0.85, accent: '#8a6a4a',
  },
  {
    id: 'channel', name: 'Deep Channel', key: '4',
    blurb: 'Cold dark water. The big ones cruise here.',
    depthBias: 0.9, biteSpeed: 0.65, accent: '#3a6ea5',
  },
];

export const BAITS = [
  { id: 'worm', name: 'Garden Worm', price: 2, appeal: 1.0, note: 'Honest and reliable.' },
  { id: 'cricket', name: 'Cricket', price: 4, appeal: 1.15, note: 'Surface fish love the kick.' },
  { id: 'lure', name: 'Copper Spoon', price: 9, appeal: 1.3, note: 'Flashes like a fleeing minnow.' },
  { id: 'glow', name: 'Glow Grub', price: 14, appeal: 1.45, note: 'Made for dusk and deep water.' },
];

// depth: 0 surface .. 1 bottom. hours: [from, to] when the species feeds best.
// spots / baits list the ids it favours; strength drives the fight.
export const SPECIES = [
  {
    id: 'bluegill', name: 'Bluegill', rarity: 'Common', pattern: 'bars',
    body: '#5b84a8', belly: '#d9c98a', fin: '#33506e', mark: '#22384f',
    kg: [0.08, 0.45], coinsPerKg: 26, depth: 0.25, hours: [7, 18],
    spots: ['reeds', 'lilies'], baits: ['worm', 'cricket'], strength: 0.35, weight: 30,
  },
  {
    id: 'perch', name: 'Yellow Perch', rarity: 'Common', pattern: 'bars',
    body: '#c9a83c', belly: '#f2e3ae', fin: '#c96a2e', mark: '#6e5518',
    kg: [0.12, 0.7], coinsPerKg: 30, depth: 0.45, hours: [6, 17],
    spots: ['reeds', 'pilings'], baits: ['worm', 'lure'], strength: 0.45, weight: 24,
  },
  {
    id: 'trout', name: 'Rainbow Trout', rarity: 'Uncommon', pattern: 'speckle',
    body: '#7d9b8a', belly: '#f0e6d8', fin: '#5a7a68', mark: '#c96a7a',
    kg: [0.3, 1.8], coinsPerKg: 44, depth: 0.5, hours: [6, 10],
    spots: ['channel', 'lilies'], baits: ['cricket', 'lure'], strength: 0.65, weight: 16,
  },
  {
    id: 'bass', name: 'Largemouth Bass', rarity: 'Uncommon', pattern: 'stripe',
    body: '#5f7d43', belly: '#e8e4c4', fin: '#42592c', mark: '#2e421e',
    kg: [0.4, 3.2], coinsPerKg: 48, depth: 0.55, hours: [16, 21],
    spots: ['pilings', 'lilies'], baits: ['lure', 'worm'], strength: 0.8, weight: 14,
  },
  {
    id: 'catfish', name: 'Channel Catfish', rarity: 'Rare', pattern: 'plain',
    body: '#5a6570', belly: '#cfd4d6', fin: '#3e474f', mark: '#2c3339',
    kg: [0.8, 5.5], coinsPerKg: 40, depth: 0.95, hours: [19, 24],
    spots: ['channel', 'pilings'], baits: ['worm', 'glow'], strength: 0.95, weight: 9,
  },
  {
    id: 'pike', name: 'Northern Pike', rarity: 'Rare', pattern: 'speckle',
    body: '#6d7f4a', belly: '#e6e2b8', fin: '#8a5a3a', mark: '#e8e4b0',
    kg: [0.9, 6.0], coinsPerKg: 56, depth: 0.6, hours: [7, 12],
    spots: ['reeds', 'channel'], baits: ['lure', 'cricket'], strength: 1.05, weight: 7,
  },
  {
    id: 'koi', name: 'Golden Koi', rarity: 'Legendary', pattern: 'patches',
    body: '#e8a83c', belly: '#fbe8bc', fin: '#d97e2e', mark: '#b3541e',
    kg: [0.6, 3.6], coinsPerKg: 160, depth: 0.7, hours: [17, 20],
    spots: ['lilies', 'channel'], baits: ['glow', 'cricket'], strength: 0.9, weight: 3,
  },
  {
    id: 'eel', name: 'Moon Eel', rarity: 'Legendary', pattern: 'eel',
    body: '#7a86b8', belly: '#d8dcf2', fin: '#4a548a', mark: '#e8ecff',
    kg: [0.5, 2.8], coinsPerKg: 140, depth: 0.9, hours: [20, 24],
    spots: ['channel'], baits: ['glow'], strength: 1.1, weight: 3,
  },
];

export const GEAR = {
  rod: {
    name: 'Rod', note: 'A longer rod widens the cast sweet spot.',
    levels: ['Bamboo Pole', 'Fiberglass Rod', 'Graphite Rod', 'Tournament Rod'],
    costs: [0, 60, 160, 380],
  },
  line: {
    name: 'Line', note: 'Stronger line forgives a red tension meter.',
    levels: ['4 lb Mono', '8 lb Mono', '14 lb Braid', '24 lb Braid'],
    costs: [0, 50, 140, 320],
  },
  reel: {
    name: 'Reel', note: 'A faster reel gains line and drains stamina.',
    levels: ['Hand Reel', 'Spinning Reel', 'Baitcaster', 'Pro Drag Reel'],
    costs: [0, 55, 150, 350],
  },
};

export const DAY = { startHour: 6, endHour: 22, minutesPerCast: 38 };

export function phaseName(hour) {
  if (hour < 7.5) return 'Dawn';
  if (hour < 11) return 'Morning';
  if (hour < 15.5) return 'Midday';
  if (hour < 17.5) return 'Afternoon';
  if (hour < 19.5) return 'Golden Hour';
  if (hour < 21) return 'Dusk';
  return 'Night';
}

export function formatClock(hourFloat) {
  const h = Math.floor(hourFloat) % 24;
  const m = Math.floor((hourFloat - Math.floor(hourFloat)) * 60);
  return String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0');
}

export function depthLabel(depth) {
  if (depth < 0.34) return 'Shallow';
  if (depth < 0.68) return 'Mid-depth';
  return 'Deep';
}
