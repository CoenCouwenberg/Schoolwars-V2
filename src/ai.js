import { UNIT } from "./constants.js";
import { distance, distSq } from "./utils.js";

export class AIController {
  constructor(team) {
    this.team = team;
    this.thinkTimer = 0.4 + Math.random() * 0.8;
  }

  update(dt, scene) {
    if (this.team.eliminated) return;
    this.thinkTimer -= dt;
    if (this.thinkTimer > 0) return;
    this.thinkTimer = 1.05 + Math.random() * 0.65;

    const units = this.team.aliveUnits;
    if (units.length === 0) return;

    const threats = this.findThreatenedOwnedTiles(scene);
    const candidates = this.rankTiles(scene);

    units.forEach((unit, index) => {
      if (unit.command.type === "capture") {
        const tile = scene.map.getTile(unit.command.tileId);
        const danger = this.enemyCountNear(unit, scene, 145);
        if (tile && tile.ownerId !== this.team.id && danger <= this.friendCountNear(unit, scene, 145)) {
          return;
        }
      }

      if (this.shouldRegroup(unit, scene)) {
        const point = this.bestRegroupPoint(unit, scene);
        unit.setCommand({ type: "regroup", x: point.x, y: point.y, source: "ai" });
        return;
      }

      const weakEnemy = this.findVulnerableEnemy(unit, scene);
      if (weakEnemy && index % 3 === 0) {
        unit.setCommand({ type: "chase", targetId: weakEnemy.id, source: "ai" });
        return;
      }

      const defendTile = threats[index % Math.max(1, threats.length)];
      if (defendTile && index % 4 === 0) {
        unit.setCommand({ type: "defend", tileId: defendTile.id, source: "ai" });
        return;
      }

      const targetTile = candidates[index % Math.max(1, candidates.length)];
      if (targetTile) {
        unit.setCommand({ type: "capture", tileId: targetTile.id, source: "ai" });
      }
    });
  }

  rankTiles(scene) {
    const center = this.teamCenter();
    return [...scene.map.tiles]
      .filter((tile) => tile.ownerId !== this.team.id)
      .sort((a, b) => {
        const aOwned = a.ownerId === null ? 0 : 160;
        const bOwned = b.ownerId === null ? 0 : 160;
        return distSq(a, center) + aOwned - (distSq(b, center) + bOwned);
      })
      .slice(0, 10);
  }

  findThreatenedOwnedTiles(scene) {
    return scene.map.tiles.filter((tile) => {
      if (tile.ownerId !== this.team.id) return false;
      return scene.units.some((unit) => !unit.dead && unit.teamId !== this.team.id && distance(unit, tile) < 170);
    });
  }

  shouldRegroup(unit, scene) {
    const enemies = this.enemyCountNear(unit, scene, 150);
    const friends = this.friendCountNear(unit, scene, 150);
    return enemies >= friends + 2 || (unit.hp < unit.maxHp * 0.35 && enemies > 0);
  }

  bestRegroupPoint(unit, scene) {
    const owned = scene.map.tiles.filter((tile) => tile.ownerId === this.team.id);
    if (owned.length === 0) return this.team.spawn;
    return owned.sort((a, b) => distSq(a, unit) - distSq(b, unit))[0];
  }

  findVulnerableEnemy(unit, scene) {
    let best = null;
    let bestScore = Infinity;
    scene.units.forEach((enemy) => {
      if (enemy.dead || enemy.teamId === this.team.id) return;
      const d = distance(unit, enemy);
      if (d > UNIT.aggroRange * 2.2) return;
      const enemyFriends = scene.countUnitsNear(enemy.x, enemy.y, 105, enemy.teamId);
      const ourFriends = scene.countUnitsNear(enemy.x, enemy.y, 140, this.team.id);
      if (ourFriends >= enemyFriends + 1) {
        const score = d + enemy.hp * 0.8 - (enemy.isLeader ? 90 : 0);
        if (score < bestScore) {
          bestScore = score;
          best = enemy;
        }
      }
    });
    return best;
  }

  enemyCountNear(unit, scene, radius) {
    return scene.units.filter((other) => {
      return !other.dead && other.teamId !== this.team.id && distance(other, unit) <= radius;
    }).length;
  }

  friendCountNear(unit, scene, radius) {
    return scene.units.filter((other) => {
      return !other.dead && other.teamId === this.team.id && distance(other, unit) <= radius;
    }).length;
  }

  teamCenter() {
    const units = this.team.aliveUnits;
    if (units.length === 0) return this.team.spawn;
    const sum = units.reduce((acc, unit) => {
      acc.x += unit.x;
      acc.y += unit.y;
      return acc;
    }, { x: 0, y: 0 });
    return { x: sum.x / units.length, y: sum.y / units.length };
  }
}
