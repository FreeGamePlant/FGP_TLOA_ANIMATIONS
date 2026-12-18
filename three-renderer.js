import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.180.0/build/three.module.js";
import { CHARACTERS } from "./index.js";

const frame = document.getElementById("sceneFrame");
const canvas = document.getElementById("threeCanvas");
const state = document.getElementById("sceneState");

if (!frame || !canvas) {
  throw new Error("O elemento canvas do Live Action não foi encontrado.");
}

const scene = new THREE.Scene();
scene.background = new THREE.Color("#070b12");

const camera = new THREE.PerspectiveCamera(38, 16 / 9, 0.1, 100);
camera.position.set(0, 0, 10);
camera.lookAt(0, 0, 0);

let renderer;

try {
  renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: "high-performance"
  });
} catch (error) {
  state.textContent = "● WEBGL INDISPONÍVEL";
  console.error("Não foi possível inicializar o renderizador 3D:", error);
  throw error;
}

renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;

scene.add(new THREE.HemisphereLight(0xdceeff, 0x172238, 2.1));

const keyLight = new THREE.DirectionalLight(0xffffff, 3.2);
keyLight.position.set(-3, 5, 7);
scene.add(keyLight);

const fillLight = new THREE.PointLight(0x58bfff, 16, 30);
fillLight.position.set(4, 1, 5);
scene.add(fillLight);

const rimLight = new THREE.PointLight(0x8c79ff, 12, 25);
rimLight.position.set(-4, -2, -3);
scene.add(rimLight);

const objects = new Map();

function createSymbolTexture(symbol, color) {
  const textureCanvas = document.createElement("canvas");
  textureCanvas.width = 256;
  textureCanvas.height = 256;

  const context = textureCanvas.getContext("2d");
  context.clearRect(0, 0, 256, 256);
  context.fillStyle = color;
  context.font = "700 164px Inter, Arial, sans-serif";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.shadowColor = "rgba(0, 0, 0, 0.22)";
  context.shadowBlur = 8;
  context.fillText(symbol, 128, 132);

  const texture = new THREE.CanvasTexture(textureCanvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function createCharacter(model) {
  const geometry = new THREE.SphereGeometry(model.radius, 64, 48);
  const material = new THREE.MeshStandardMaterial({
    color: model.color,
    roughness: 0.3,
    metalness: 0.08
  });

  const sphere = new THREE.Mesh(geometry, material);
  sphere.castShadow = false;
  sphere.receiveShadow = false;
  sphere.userData.characterId = model.id;

  const symbolMaterial = new THREE.SpriteMaterial({
    map: createSymbolTexture(model.symbol, model.symbolColor),
    transparent: true,
    depthTest: false,
    depthWrite: false
  });
  const symbol = new THREE.Sprite(symbolMaterial);
  symbol.scale.set(model.radius * 1.12, model.radius * 1.12, 1);
  symbol.position.set(0, 0, model.radius * 0.91);
  sphere.add(symbol);

  const group = new THREE.Group();
  group.add(sphere);
  scene.add(group);
  objects.set(model.id, group);
}

CHARACTERS.forEach(createCharacter);

function arrangeCharacters(isPortrait) {
  const positions = isPortrait
    ? {
        proton: [-0.62, 0.95, 0],
        neutron: [0.62, 0.95, 0],
        electron: [-0.58, -1.0, 0],
        photon: [0.58, -1.0, 0]
      }
    : {
        proton: [-1.18, 0.15, 0],
        neutron: [1.18, 0.15, 0],
        electron: [-2.35, -1.35, 0],
        photon: [2.35, -1.35, 0]
      };

  for (const [id, position] of Object.entries(positions)) {
    const object = objects.get(id);
    if (object) object.position.set(...position);
  }
}

function resizeRenderer() {
  const width = Math.max(1, frame.clientWidth);
  const height = Math.max(1, frame.clientHeight);
  const aspect = width / height;
  const isPortrait = aspect < 1;

  camera.aspect = aspect;
  camera.position.z = isPortrait ? 11.5 : 9.5;
  camera.updateProjectionMatrix();

  renderer.setSize(width, height, false);
  arrangeCharacters(isPortrait);
  renderer.render(scene, camera);
}

const resizeObserver = new ResizeObserver(resizeRenderer);
resizeObserver.observe(frame);
resizeRenderer();

function render() {
  renderer.render(scene, camera);
  requestAnimationFrame(render);
}

requestAnimationFrame(render);
state.textContent = "● RENDERIZADOR 3D ATIVO · 4 PERSONAGENS";
