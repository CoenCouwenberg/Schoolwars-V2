import { TILE_COUNT, TILE_RADIUS, WORLD_SIZE } from "./constants.js";
import { rand, withAlpha } from "./utils.js";

export class PlusTile {
  constructor(id, x, y) {
    this.id = id;
    this.x = x;
    this.y = y;
    this.radius = TILE_RADIUS;
    this.ownerId = null;
    this.captureTeamId = null;
    this.captureProgress = 0;
    this.captureUnitCount = 0;
  }
}

export class SchoolMap {
  constructor() {
    this.tiles = this.generateTiles();
  }

  generateTiles() {
    const tiles = [];
    const grid = Math.ceil(Math.sqrt(TILE_COUNT));
    const margin = 245;
    const usable = WORLD_SIZE - margin * 2;
    const step = usable / (grid - 1);
    let id = 1;

    for (let row = 0; row < grid; row += 1) {
      for (let col = 0; col < grid; col += 1) {
        if (tiles.length >= TILE_COUNT) break;
        const jitter = step * 0.24;
        const x = margin + col * step + rand(-jitter, jitter);
        const y = margin + row * step + rand(-jitter, jitter);
        tiles.push(new PlusTile(id, x, y));
        id += 1;
      }
    }
    return tiles;
  }

  getTile(id) {
    return this.tiles.find((tile) => tile.id === id);
  }

  tileAt(point, pad = 10) {
    return this.tiles.find((tile) => {
      const dx = point.x - tile.x;
      const dy = point.y - tile.y;
      return Math.hypot(dx, dy) <= tile.radius + pad;
    });
  }

  draw(ctx, teams) {
    ctx.fillStyle = "#8aa09d";
    ctx.fillRect(0, 0, WORLD_SIZE, WORLD_SIZE);

    ctx.fillStyle = "#748985";
    for (let y = 0; y < WORLD_SIZE; y += 90) {
      for (let x = 0; x < WORLD_SIZE; x += 90) {
        if ((x + y) % 180 === 0) {
          ctx.fillRect(x, y, 88, 88);
        }
      }
    }

    this.drawCourtLines(ctx);
    this.drawSpawnCorners(ctx, teams);
    this.tiles.forEach((tile) => this.drawPlusTile(ctx, tile, teams));
  }

  drawCourtLines(ctx) {
    ctx.save();
    ctx.strokeStyle = "rgba(255,255,255,0.28)";
    ctx.lineWidth = 6;
    ctx.strokeRect(80, 80, WORLD_SIZE - 160, WORLD_SIZE - 160);
    ctx.beginPath();
    ctx.moveTo(WORLD_SIZE / 2, 90);
    ctx.lineTo(WORLD_SIZE / 2, WORLD_SIZE - 90);
    ctx.moveTo(90, WORLD_SIZE / 2);
    ctx.lineTo(WORLD_SIZE - 90, WORLD_SIZE / 2);
    ctx.stroke();

    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(WORLD_SIZE / 2, WORLD_SIZE / 2, 180, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = "rgba(30, 41, 59, 0.16)";
    ctx.fillRect(760, 0, 110, WORLD_SIZE);
    ctx.fillRect(0, 1330, WORLD_SIZE, 95);
    ctx.restore();
  }

  drawSpawnCorners(ctx, teams) {
    teams.forEach((team) => {
      ctx.save();
      ctx.translate(team.spawn.x, team.spawn.y);
      ctx.fillStyle = withAlpha(team.color, 0.18);
      ctx.strokeStyle = team.color;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(0, 0, 72, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = team.dark;
      ctx.font = "700 28px system-ui";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(team.short, 0, 0);
      ctx.restore();
    });
  }

  drawPlusTile(ctx, tile, teams) {
    const owner = teams.find((team) => team.id === tile.ownerId);
    const progressTeam = teams.find((team) => team.id === tile.captureTeamId);
    const base = owner ? owner.color : "#e9eef3";
    const border = owner ? owner.dark : "#475569";

    ctx.save();
    ctx.translate(tile.x, tile.y);

    ctx.fillStyle = "rgba(15, 23, 42, 0.18)";
    ctx.beginPath();
    ctx.arc(4, 5, tile.radius + 3, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = base;
    ctx.strokeStyle = border;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, tile.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = owner ? "#f8fafc" : "#334155";
    ctx.fillRect(-6, -20, 12, 40);
    ctx.fillRect(-20, -6, 40, 12);

    if (tile.captureProgress > 0 && progressTeam) {
      ctx.strokeStyle = progressTeam.color;
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.arc(0, 0, tile.radius + 9, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * tile.captureProgress);
      ctx.stroke();
    }

    if (tile.captureUnitCount > 0) {
      ctx.fillStyle = "rgba(15, 23, 42, 0.75)";
      ctx.font = "700 16px system-ui";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(String(tile.captureUnitCount), 0, tile.radius + 24);
    }

    ctx.restore();
  }
}
