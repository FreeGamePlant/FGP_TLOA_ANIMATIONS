import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.180.0/build/three.module.js";
import { CHARACTERS } from "./index.js";

const frame = document.getElementById("sceneFrame");
const canvas = document.getElementById("threeCanvas");
const stateLabel = document.getElementById("sceneState");

if (!frame || !canvas) {
  throw new Error("O canvas do Live Action não foi encontrado.");
}

const scene = new THREE.Scene();
scene.background = new THREE.Color("#070b12");

const camera = new THREE.PerspectiveCamera(38, 16 / 9, 0.1, 200);
scene.add(camera);
const cameraTarget = new THREE.Vector3(0, 0, 0);
const spherical = new THREE.Spherical(9.5, Math.PI / 2, 0);

let renderer;
try {
  renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: "high-performance"
  });
} catch (error) {
  stateLabel.textContent = "● WEBGL INDISPONÍVEL";
  console.error("Não foi possível inicializar o renderizador 3D:", error);
  throw error;
}

const normalPixelRatio = Math.min(window.devicePixelRatio || 1, 2);
renderer.setPixelRatio(normalPixelRatio);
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
const homePositions = {};
let hasScriptState = false;
let exportMode = false;
let currentState = {
  cameraFollow: null,
  letterbox: false,
  cameraShake: false,
  transitionOpacity: 0,
  time: 0
};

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
  group.visible = true;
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
    homePositions[id] = [...position];
    const object = objects.get(id);
    if (object) object.position.set(...position);
  }
}

const overlayMaterial = new THREE.MeshBasicMaterial({
  color: 0x000000,
  transparent: true,
  opacity: 0,
  depthTest: false,
  depthWrite: false
});
const transitionPlane = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), overlayMaterial);
transitionPlane.position.set(0, 0, -0.9);
transitionPlane.renderOrder = 1000;
transitionPlane.frustumCulled = false;
camera.add(transitionPlane);

const letterboxMaterial = new THREE.MeshBasicMaterial({
  color: 0x000000,
  depthTest: false,
  depthWrite: false
});
const topBar = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), letterboxMaterial);
const bottomBar = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), letterboxMaterial);
topBar.renderOrder = 990;
bottomBar.renderOrder = 990;
topBar.frustumCulled = false;
bottomBar.frustumCulled = false;
camera.add(topBar, bottomBar);

function updateCameraOverlays() {
  const distance = 0.9;
  const visibleHeight = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5)) * distance;
  const visibleWidth = visibleHeight * camera.aspect;

  transitionPlane.scale.set(visibleWidth * 1.02, visibleHeight * 1.02, 1);
  transitionPlane.position.set(0, 0, -distance);

  const barHeight = visibleHeight * 0.12;
  topBar.scale.set(visibleWidth * 1.02, barHeight, 1);
  bottomBar.scale.set(visibleWidth * 1.02, barHeight, 1);
  topBar.position.set(0, visibleHeight * 0.44, -distance + 0.01);
  bottomBar.position.set(0, -visibleHeight * 0.44, -distance + 0.01);
}

function resizeRenderer() {
  if (exportMode) return;
  const width = Math.max(1, frame.clientWidth);
  const height = Math.max(1, frame.clientHeight);
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  renderer.setSize(width, height, false);
  if (!hasScriptState) arrangeCharacters(camera.aspect < 1);
  updateCameraOverlays();
  renderScene(currentState.time);
}

function renderScene(time = 0) {
  const followObject = currentState.cameraFollow ? objects.get(currentState.cameraFollow) : null;
  if (followObject) cameraTarget.copy(followObject.position);
  else cameraTarget.set(0, 0, 0);

  const offset = new THREE.Vector3().setFromSpherical(spherical);
  camera.position.copy(cameraTarget).add(offset);

  if (currentState.cameraShake) {
    const shakeTime = Number(time) || 0;
    camera.position.x += Math.sin(shakeTime * 48) * 0.055;
    camera.position.y += Math.cos(shakeTime * 41) * 0.045;
  }

  camera.lookAt(cameraTarget);
  transitionPlane.material.opacity = THREE.MathUtils.clamp(currentState.transitionOpacity || 0, 0, 1);
  topBar.visible = Boolean(currentState.letterbox);
  bottomBar.visible = Boolean(currentState.letterbox);
  renderer.render(scene, camera);
}

export const rendererAPI = {
  getCanvas() {
    return canvas;
  },

  getHomePositions() {
    return Object.fromEntries(
      Object.entries(homePositions).map(([id, position]) => [id, [...position]])
    );
  },

  applyState(nextState) {
    hasScriptState = true;
    currentState = { ...currentState, ...nextState };

    for (const [id, object] of objects) {
      const characterState = nextState.characters?.[id];
      if (!characterState) {
        object.visible = false;
        continue;
      }

      object.visible = Boolean(characterState.visible);
      object.position.set(...characterState.position);
      object.scale.set(...characterState.scale);
      object.rotation.set(0, characterState.rotationY || 0, 0);
    }

    if (nextState.background) {
      try {
        scene.background = new THREE.Color(nextState.background);
      } catch (error) {
        console.warn("Cor de fundo ignorada:", nextState.background, error);
      }
    }

    renderScene(nextState.time || 0);
  },

  render(time = currentState.time || 0) {
    renderScene(time);
  },

  setOutputSize(width, height) {
    exportMode = true;
    renderer.setPixelRatio(1);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
    updateCameraOverlays();
  },

  restoreOutputSize() {
    exportMode = false;
    renderer.setPixelRatio(normalPixelRatio);
    resizeRenderer();
  }
};

const resizeObserver = new ResizeObserver(resizeRenderer);
resizeObserver.observe(frame);
resizeRenderer();

let dragging = false;
let previousPointer = { x: 0, y: 0 };

canvas.addEventListener("pointerdown", event => {
  dragging = true;
  previousPointer = { x: event.clientX, y: event.clientY };
  canvas.setPointerCapture?.(event.pointerId);
});

canvas.addEventListener("pointermove", event => {
  if (!dragging) return;
  const deltaX = event.clientX - previousPointer.x;
  const deltaY = event.clientY - previousPointer.y;
  previousPointer = { x: event.clientX, y: event.clientY };
  spherical.theta -= deltaX * 0.006;
  spherical.phi = THREE.MathUtils.clamp(spherical.phi - deltaY * 0.006, 0.12, Math.PI - 0.12);
  renderScene(currentState.time || 0);
});

function stopDragging() {
  dragging = false;
}
canvas.addEventListener("pointerup", stopDragging);
canvas.addEventListener("pointercancel", stopDragging);
canvas.addEventListener("wheel", event => {
  event.preventDefault();
  spherical.radius = THREE.MathUtils.clamp(spherical.radius + event.deltaY * 0.012, 3.5, 35);
  renderScene(currentState.time || 0);
}, { passive: false });

stateLabel.textContent = "● RENDERIZADOR 3D ATIVO · 4 PERSONAGENS";
