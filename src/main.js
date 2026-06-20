import { GameScene } from "./scene.js";
import { UI } from "./ui.js";

const canvas = document.getElementById("gameCanvas");
const ui = new UI();
const scene = new GameScene(canvas, ui);

ui.bind(scene);
scene.start();
