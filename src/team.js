import {
  BASE_SPAWN_INTERVAL,
  LEADER_RESPAWN_DELAY,
  MIN_SPAWN_INTERVAL,
} from "./constants.js";
import { clamp } from "./utils.js";

export class Team {
  constructor(def) {
    this.id = def.id;
    this.name = def.name;
    this.short = def.short;
    this.color = def.color;
    this.dark = def.dark;
    this.spawn = { ...def.spawn };
    this.isPlayer = def.isPlayer;
    this.units = [];
    this.coins = 0;
    this.speedLevel = 0;
    this.attackLevel = 0;
    this.spawnTimer = 0;
    this.leaderAlive = false;
    this.leaderCooldown = 0;
    this.eliminated = false;
  }

  get aliveUnits() {
    return this.units.filter((unit) => !unit.dead);
  }

  ownedTileCount(tiles) {
    return tiles.filter((tile) => tile.ownerId === this.id).length;
  }

  spawnInterval(tiles) {
    const owned = this.ownedTileCount(tiles);
    if (owned <= 0) return Infinity;
    return clamp(BASE_SPAWN_INTERVAL - owned * 0.5, MIN_SPAWN_INTERVAL, BASE_SPAWN_INTERVAL);
  }

  updateLeaderCooldown(dt) {
    if (!this.leaderAlive && this.leaderCooldown > 0) {
      this.leaderCooldown = Math.max(0, this.leaderCooldown - dt);
    }
  }

  onLeaderDeath() {
    this.leaderAlive = false;
    this.leaderCooldown = LEADER_RESPAWN_DELAY;
  }

  shouldNextSpawnBeLeader() {
    return !this.leaderAlive && this.leaderCooldown <= 0;
  }
}
