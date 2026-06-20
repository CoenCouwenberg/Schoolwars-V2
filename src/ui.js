import { formatSeconds } from "./utils.js";

export class UI {
  constructor() {
    this.hud = document.getElementById("hud");
    this.teamPanels = document.getElementById("teamPanels");
    this.coinsValue = document.getElementById("coinsValue");
    this.speedButton = document.getElementById("speedUpgrade");
    this.attackButton = document.getElementById("attackUpgrade");
    this.viewMode = document.getElementById("viewMode");
    this.toast = document.getElementById("toast");
    this.startScreen = document.getElementById("startScreen");
    this.endScreen = document.getElementById("endScreen");
    this.startButton = document.getElementById("startButton");
    this.restartButton = document.getElementById("restartButton");
    this.endKicker = document.getElementById("endKicker");
    this.endTitle = document.getElementById("endTitle");
    this.endText = document.getElementById("endText");
    this.toastTimer = 0;
  }

  bind(scene) {
    this.scene = scene;
    this.startButton.addEventListener("click", () => scene.startMatch());
    this.restartButton.addEventListener("click", () => scene.restart());
    this.speedButton.addEventListener("click", () => scene.buyUpgrade("speed"));
    this.attackButton.addEventListener("click", () => scene.buyUpgrade("attack"));
  }

  showHud(show) {
    this.hud.classList.toggle("hidden", !show);
  }

  hideStart() {
    this.startScreen.classList.add("hidden");
  }

  showEnd(victory, reason) {
    this.endScreen.classList.remove("hidden");
    this.endKicker.textContent = victory ? "Victory" : "Defeat";
    this.endTitle.textContent = victory ? "You own the yard" : "Team eliminated";
    this.endText.textContent = reason;
  }

  hideEnd() {
    this.endScreen.classList.add("hidden");
  }

  showToast(text) {
    this.toast.textContent = text;
    this.toast.classList.remove("hidden");
    this.toastTimer = 1.5;
  }

  update(dt, scene) {
    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) this.toast.classList.add("hidden");
    }

    const player = scene.playerTeam;
    const speedCost = scene.upgradeCost("speed");
    const attackCost = scene.upgradeCost("attack");

    this.coinsValue.textContent = player.coins;
    this.speedButton.textContent = `Speed + (${speedCost})`;
    this.attackButton.textContent = `Strength + (${attackCost})`;
    this.speedButton.disabled = player.coins < speedCost;
    this.attackButton.disabled = player.coins < attackCost;
    this.viewMode.textContent = scene.focusMode ? "F: Focus" : "F: Overview";

    this.teamPanels.innerHTML = "";
    scene.teams.forEach((team) => {
      const panel = document.createElement("article");
      panel.className = `team-panel ${team.isPlayer ? "player" : ""}`;
      panel.style.setProperty("--team", team.color);
      const units = team.aliveUnits.length;
      const tiles = team.ownedTileCount(scene.map.tiles);
      const leaderText = team.leaderAlive
        ? "Leader active"
        : `Leader in ${formatSeconds(team.leaderCooldown)}`;
      const spawnText = Number.isFinite(team.spawnInterval(scene.map.tiles))
        ? formatSeconds(team.spawnInterval(scene.map.tiles))
        : "No tile spawn";
      panel.innerHTML = `
        <div class="team-head">
          <span class="team-dot"></span>
          <strong>${team.name}</strong>
        </div>
        <div class="team-stat"><span>Units</span><b>${units}</b></div>
        <div class="team-stat"><span>+Tiles</span><b>${tiles}</b></div>
        <div class="team-stat"><span>Leader</span><b>${leaderText}</b></div>
        <div class="team-stat"><span>Spawn</span><b>${spawnText}</b></div>
      `;
      this.teamPanels.appendChild(panel);
    });
  }
}
