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
const speechBubbles = new Map();
const homePositions = {};

function createSpeechBubble(speakerName, radius) {
  const bubbleCanvas = document.createElement("canvas");
  bubbleCanvas.width = 1024;
  bubbleCanvas.height = 320;
  const context = bubbleCanvas.getContext("2d");
  const texture = new THREE.CanvasTexture(bubbleCanvas);
  texture.colorSpace = THREE.SRGBColorSpace;

  const material = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    depthTest: false,
    depthWrite: false
  });
  const sprite = new THREE.Sprite(material);
  sprite.position.set(0, radius + 0.82, 0);
  sprite.scale.set(3.7, 1.16, 1);
  sprite.renderOrder = 100;
  sprite.visible = false;

  return { speakerName, context, texture, sprite, lastText: null };
}

function updateSpeechBubble(bubble, text) {
  if (bubble.lastText === text) return;

  const context = bubble.context;
  context.clearRect(0, 0, 1024, 320);

  context.beginPath();
  context.moveTo(42, 16);
  context.lineTo(982, 16);
  context.quadraticCurveTo(1008, 16, 1008, 42);
  context.lineTo(1008, 278);
  context.quadraticCurveTo(1008, 304, 982, 304);
  context.lineTo(42, 304);
  context.quadraticCurveTo(16, 304, 16, 278);
  context.lineTo(16, 42);
  context.quadraticCurveTo(16, 16, 42, 16);
  context.closePath();
  context.fillStyle = "rgba(7, 14, 27, 0.96)";
  context.fill();
  context.lineWidth = 5;
  context.strokeStyle = "rgba(91, 218, 239, 0.96)";
  context.stroke();

  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillStyle = "#69e6f4";
  context.font = "700 36px Arial, sans-serif";
  context.fillText(bubble.speakerName, 512, 70, 900);

  context.fillStyle = "#f2f7ff";
  context.font = "600 44px Arial, sans-serif";
  const words = String(text).replace(/\s+/g, " ").trim().split(" ");
  const lines = [];
  let currentLine = "";
  let overflow = false;

  for (const word of words) {
    const candidate = currentLine ? currentLine + " " + word : word;
    if (context.measureText(candidate).width <= 900) {
      currentLine = candidate;
    } else {
      if (currentLine) lines.push(currentLine);
      currentLine = word;
      if (lines.length >= 3) {
        overflow = true;
        break;
      }
    }
  }

  if (currentLine && lines.length < 3) lines.push(currentLine);
  else if (currentLine) overflow = true;

  if (overflow && lines.length) {
    let lastLine = lines[lines.length - 1];
    while (lastLine.length > 0 && context.measureText(lastLine + "…").width > 900) {
      lastLine = lastLine.slice(0, -1);
    }
    lines[lines.length - 1] = lastLine + "…";
  }

  const yPositions = lines.length === 1 ? [190]
    : lines.length === 2 ? [164, 222]
      : [142, 194, 246];
  lines.forEach((line, index) => context.fillText(line, 512, yPositions[index], 900));

  bubble.lastText = text;
  bubble.texture.needsUpdate = true;
}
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
  const geometry = model.geometry === "torusKnot"
    ? new THREE.TorusKnotGeometry(model.radius * 0.72, model.radius * 0.22, 128, 16, 2, 3)
    : new THREE.SphereGeometry(model.radius, 64, 48);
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
  const speechBubble = createSpeechBubble(model.name, model.radius);
  group.add(speechBubble.sprite);
  speechBubbles.set(model.id, speechBubble);

  // Personagens começam ocultos e só aparecem após um comando CREATE.
  group.visible = false;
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
        photon: [0.58, -1.0, 0],
        "quark-up": [-0.62, -2.65, 0],
        "quark-down": [0.62, -2.65, 0],
        "anti-proton": [-1.35, -3.9, 0],
        "anti-neutron": [-0.45, -3.9, 0],
        positron: [0.45, -3.9, 0],
        "anti-quark-up": [1.35, -3.9, 0],
        "anti-quark-down": [2.25, -3.9, 0],
        neutrino: [-0.55, -4.9, 0],
        "anti-neutrino": [0.55, -4.9, 0],
        "gluon-red-antigreen": [-1.35, -5.85, 0],
        "gluon-red-antiblue": [-0.45, -5.85, 0],
        "gluon-green-antired": [0.45, -5.85, 0],
        "gluon-green-antiblue": [1.35, -5.85, 0],
        "gluon-blue-antired": [-1.35, -6.75, 0],
        "gluon-blue-antigreen": [-0.45, -6.75, 0],
        "gluon-neutral-1": [0.45, -6.75, 0],
        "gluon-neutral-2": [1.35, -6.75, 0]
      }
    : {
        proton: [-1.18, 0.15, 0],
        neutron: [1.18, 0.15, 0],
        electron: [-2.35, -1.35, 0],
        photon: [2.35, -1.35, 0],
        "quark-up": [-3.55, -2.35, 0],
        "quark-down": [3.55, -2.35, 0],
        "anti-proton": [-4.6, -3.6, 0],
        "anti-neutron": [-2.3, -3.6, 0],
        positron: [0, -3.6, 0],
        "anti-quark-up": [2.3, -3.6, 0],
        "anti-quark-down": [4.6, -3.6, 0],
        neutrino: [-1.15, -4.8, 0],
        "anti-neutrino": [1.15, -4.8, 0],
        "gluon-red-antigreen": [-5.6, -5.35, 0],
        "gluon-red-antiblue": [-3.9999999999999996, -5.35, 0],
        "gluon-green-antired": [-2.3999999999999995, -5.35, 0],
        "gluon-green-antiblue": [-0.7999999999999989, -5.35, 0],
        "gluon-blue-antired": [0.8000000000000007, -5.35, 0],
        "gluon-blue-antigreen": [2.4000000000000004, -5.35, 0],
        "gluon-neutral-1": [4.000000000000002, -5.35, 0],
        "gluon-neutral-2": [5.600000000000001, -5.35, 0]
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
      const speechBubble = speechBubbles.get(id);
      if (!characterState) {
        object.visible = false;
        if (speechBubble) speechBubble.sprite.visible = false;
        continue;
      }

      object.visible = Boolean(characterState.visible);
      object.position.set(...characterState.position);
      object.scale.set(...characterState.scale);
      object.rotation.set(0, characterState.rotationY || 0, 0);

      if (speechBubble) {
        const speechText = characterState.speech?.text;
        if (typeof speechText === "string" && speechText.length > 0) {
          updateSpeechBubble(speechBubble, speechText);
          speechBubble.sprite.visible = Boolean(characterState.visible);
        } else {
          speechBubble.sprite.visible = false;
        }
      }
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

stateLabel.textContent = "● RENDERIZADOR 3D ATIVO · 21 PERSONAGENS";
