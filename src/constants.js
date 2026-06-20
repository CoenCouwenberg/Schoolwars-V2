export const WORLD_SIZE = 2200;
export const TILE_COUNT = 36;
export const TILE_RADIUS = 34;
export const INITIAL_UNITS = 8;
export const MAX_UNITS_PER_TEAM = 46;
export const BASE_CAPTURE_TIME = 20;
export const MIN_CAPTURE_TIME = 10;
export const BASE_SPAWN_INTERVAL = 10;
export const MIN_SPAWN_INTERVAL = 3.5;
export const LEADER_RESPAWN_DELAY = 10;
export const KILL_COINS = 7;

export const TEAM_DEFS = [
  {
    id: 0,
    name: "North Hall",
    short: "NH",
    color: "#2d7df0",
    dark: "#0e3770",
    spawn: { x: 150, y: 150 },
    isPlayer: true,
  },
  {
    id: 1,
    name: "East Prep",
    short: "EP",
    color: "#ef4444",
    dark: "#7f1d1d",
    spawn: { x: WORLD_SIZE - 150, y: 150 },
    isPlayer: false,
  },
  {
    id: 2,
    name: "South Tech",
    short: "ST",
    color: "#22a55a",
    dark: "#14532d",
    spawn: { x: WORLD_SIZE - 150, y: WORLD_SIZE - 150 },
    isPlayer: false,
  },
  {
    id: 3,
    name: "West Arts",
    short: "WA",
    color: "#f59e0b",
    dark: "#78350f",
    spawn: { x: 150, y: WORLD_SIZE - 150 },
    isPlayer: false,
  },
];

export const UNIT = {
  radius: 13,
  maxHp: 100,
  speed: 82,
  attackRange: 39,
  aggroRange: 105,
  damage: 9,
  attackCooldown: 0.78,
};
