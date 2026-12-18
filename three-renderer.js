import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.180.0/build/three.module.js";
import { CHARACTERS } from "./index.js";

const frame = document.getElementById("sceneFrame");
const canvas = document.getElementById("threeCanvas");
const stateLabel = document.getElementById("sceneState");

if (!frame || !canvas) {
  throw new Error("O canvas do Live Action não foi encontrado.");
}

const scene = new THREE.Scene();
scene.background = new THREE.Color("#abfff9");

const camera = new THREE.PerspectiveCamera(38, 16 / 9, 0.1, 200);
scene.add(camera);
const cameraTarget = new THREE.Vector3(0, 0, 0);
const defaultCameraPosition = new THREE.Vector3(0, 2.1, 8.5);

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

// Mundo sem iluminação global: os materiais não dependem de luzes da cena.

const objects = new Map();
const characterShadows = new Map();
const homePositions = {};
const FLOOR_Y = -1.55;
const DEFAULT_FLOOR_COLOR = "#ffffff";

const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(2000, 2000),
  new THREE.MeshBasicMaterial({ color: DEFAULT_FLOOR_COLOR, toneMapped: false, side: THREE.DoubleSide })
);
floor.rotation.x = -Math.PI / 2;
floor.position.y = FLOOR_Y;
floor.renderOrder = 0;
scene.add(floor);

function createSoftShadowTexture() {
  const shadowCanvas = document.createElement("canvas");
  shadowCanvas.width = 128;
  shadowCanvas.height = 128;
  const context = shadowCanvas.getContext("2d");
  const gradient = context.createRadialGradient(64, 64, 4, 64, 64, 62);
  gradient.addColorStop(0, "rgba(20, 18, 15, 0.55)");
  gradient.addColorStop(0.38, "rgba(20, 18, 15, 0.30)");
  gradient.addColorStop(0.72, "rgba(20, 18, 15, 0.09)");
  gradient.addColorStop(1, "rgba(20, 18, 15, 0)");
  context.fillStyle = gradient;
  context.fillRect(0, 0, 128, 128);
  const texture = new THREE.CanvasTexture(shadowCanvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

const softShadowTexture = createSoftShadowTexture();
const shadowGeometry = new THREE.PlaneGeometry(1, 1);

let backgroundGradientTexture = null;
let backgroundGradientKey = "";

function createBackgroundGradientTexture(specification) {
  const from = String(specification.from || "#070b12");
  const to = String(specification.to || "#17243a");
  const direction = specification.direction || "vertical";
  const key = [from, to, direction].join("|");
  if (backgroundGradientTexture && backgroundGradientKey === key) return backgroundGradientTexture;

  const gradientCanvas = document.createElement("canvas");
  gradientCanvas.width = 8;
  gradientCanvas.height = 512;
  const context = gradientCanvas.getContext("2d");
  let gradient;
  if (direction === "horizontal") {
    gradientCanvas.width = 512;
    gradientCanvas.height = 8;
    gradient = context.createLinearGradient(0, 0, 512, 0);
  } else if (direction === "diagonal") {
    gradientCanvas.width = 512;
    gradientCanvas.height = 512;
    gradient = context.createLinearGradient(0, 0, 512, 512);
  } else {
    gradient = context.createLinearGradient(0, 0, 0, 512);
  }
  gradient.addColorStop(0, from);
  gradient.addColorStop(1, to);
  context.fillStyle = gradient;
  context.fillRect(0, 0, gradientCanvas.width, gradientCanvas.height);

  const texture = new THREE.CanvasTexture(gradientCanvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  if (backgroundGradientTexture) backgroundGradientTexture.dispose();
  backgroundGradientTexture = texture;
  backgroundGradientKey = key;
  return texture;
}

function createSubtitleDisplay() {
  const subtitleCanvas = document.createElement("canvas");
  subtitleCanvas.width = 1600;
  subtitleCanvas.height = 320;
  const context = subtitleCanvas.getContext("2d");
  const texture = new THREE.CanvasTexture(subtitleCanvas);
  texture.colorSpace = THREE.SRGBColorSpace;

  const material = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    depthTest: false,
    depthWrite: false
  });
  const sprite = new THREE.Sprite(material);
  sprite.renderOrder = 1001;
  sprite.visible = false;

  return { context, texture, sprite, lastKey: null };
}

const subtitleDisplay = createSubtitleDisplay();
camera.add(subtitleDisplay.sprite);

function wrapSubtitleLine(context, text, maxWidth) {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const lines = [];
  let line = "";

  for (const word of words) {
    const candidate = line ? line + " " + word : word;
    if (context.measureText(candidate).width <= maxWidth) {
      line = candidate;
      continue;
    }

    if (line) lines.push(line);
    line = "";

    if (context.measureText(word).width <= maxWidth) {
      line = word;
    } else {
      let fragment = "";
      for (const character of word) {
        if (fragment && context.measureText(fragment + character).width > maxWidth) {
          lines.push(fragment);
          fragment = character;
        } else {
          fragment += character;
        }
      }
      line = fragment;
    }
  }

  if (line) lines.push(line);
  return lines;
}

function updateSubtitleDisplay(speakerName, text) {
  const key = speakerName + "\\u0000" + text;
  if (subtitleDisplay.lastKey === key) return;

  const { context, texture } = subtitleDisplay;
  context.clearRect(0, 0, 1600, 320);

  // Faixa cinematográfica discreta: sem balão ou cauda apontando para o personagem.
  const gradient = context.createLinearGradient(0, 0, 0, 320);
  gradient.addColorStop(0, "rgba(5, 9, 17, 0.08)");
  gradient.addColorStop(0.28, "rgba(5, 9, 17, 0.76)");
  gradient.addColorStop(1, "rgba(5, 9, 17, 0.88)");
  context.fillStyle = gradient;
  context.beginPath();
  context.roundRect(18, 12, 1564, 296, 28);
  context.fill();

  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillStyle = speakerName === "Master Flower" ? "#ffd47a" : "#74e5f3";
  context.font = "700 30px Arial, sans-serif";
  context.shadowColor = "rgba(0, 0, 0, 0.8)";
  context.shadowBlur = 8;
  context.fillText(speakerName, 800, 66, 1450);

  context.fillStyle = "#ffffff";
  context.font = "600 48px Arial, sans-serif";
  context.lineWidth = 3;
  context.strokeStyle = "rgba(0, 0, 0, 0.72)";
  context.shadowBlur = 5;

  const manualLines = String(text).replace(/\r\n?/g, "\n").split("\n");
  let lines = [];
  for (const manualLine of manualLines) {
    const wrapped = wrapSubtitleLine(context, manualLine, 1450);
    lines.push(...(wrapped.length ? wrapped : [""]));
  }

  const maxLines = 3;
  if (lines.length > maxLines) {
    lines = lines.slice(0, maxLines);
    let last = lines[maxLines - 1];
    while (last && context.measureText(last + "…").width > 1450) {
      last = last.slice(0, -1);
    }
    lines[maxLines - 1] = last + "…";
  }

  const lineHeight = 62;
  const firstY = 174 - ((lines.length - 1) * lineHeight) / 2;
  lines.forEach((line, index) => {
    const y = firstY + index * lineHeight;
    context.strokeText(line, 800, y, 1450);
    context.fillText(line, 800, y, 1450);
  });

  context.shadowBlur = 0;
  subtitleDisplay.lastKey = key;
  texture.needsUpdate = true;
}
let hasScriptState = false;
let exportMode = false;
let currentState = {
  cameraFollow: null,
  cameraLookAt: null,
  cameraPosition: [0, 2.1, 8.5],
  cameraRotation: null,
  cameraAngle: 42,
  cameraZoom: null,
  cameraDolly: 0,
  cameraPan: 0,
  cameraTilt: 0,
  cameraOrbit: null,
  cameraFrame: null,
  cameraFollowBlend: 1,
  cameraFocusFrom: null,
  cameraFocusFromFrame: null,
  cameraFocusFromOrbitDegrees: 0,
  cameraFocusFromFollow: false,
  cameraFocusBlend: 1,
  cameraFocusDistance: null,
  letterbox: false,
  letterboxAmount: 0,
  cameraShake: false,
  transitionOpacity: 0,
  floorColor: DEFAULT_FLOOR_COLOR,
  time: 0
};

function createPhotonGlowTexture() {
  const glowCanvas = document.createElement("canvas");
  glowCanvas.width = 256;
  glowCanvas.height = 256;
  const context = glowCanvas.getContext("2d");
  const gradient = context.createRadialGradient(128, 128, 8, 128, 128, 126);
  gradient.addColorStop(0, "rgba(255, 255, 218, 0.98)");
  gradient.addColorStop(0.16, "rgba(255, 239, 145, 0.78)");
  gradient.addColorStop(0.42, "rgba(255, 202, 70, 0.34)");
  gradient.addColorStop(0.72, "rgba(255, 174, 36, 0.10)");
  gradient.addColorStop(1, "rgba(255, 160, 20, 0)");
  context.fillStyle = gradient;
  context.fillRect(0, 0, 256, 256);
  const texture = new THREE.CanvasTexture(glowCanvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

const photonGlowTexture = createPhotonGlowTexture();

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

function createCharacter(model, objectId = model.id) {
  const geometry = model.geometry === "torusKnot"
    ? new THREE.TorusKnotGeometry(model.radius * 0.72, model.radius * 0.22, 128, 16, 2, 3)
    : new THREE.SphereGeometry(model.radius, 64, 48);
  const material = new THREE.MeshBasicMaterial({
    color: model.color,
    toneMapped: false
  });

  const sphere = new THREE.Mesh(geometry, material);
  sphere.castShadow = false;
  sphere.receiveShadow = false;
  sphere.userData.characterId = model.id;
  sphere.userData.instanceId = objectId;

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
  group.userData.characterId = model.id;
  group.userData.radius = model.radius;
  group.userData.cameraRadius = model.radius * (model.geometry === "torusKnot" ? 1.15 : 1);
  group.add(sphere);

  {
    const isPhoton = model.id === "photon";
    const shadowMaterial = new THREE.MeshBasicMaterial({
      map: softShadowTexture,
      transparent: true,
      opacity: isPhoton ? 0.34 : 0.42,
      depthWrite: false,
      toneMapped: false
    });
    const shadow = new THREE.Mesh(shadowGeometry, shadowMaterial);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.set(0, FLOOR_Y + 0.012, 0);
    const shadowScaleX = model.radius * (isPhoton ? 4.2 : 3.2);
    const shadowScaleY = model.radius * (isPhoton ? 2.8 : 1.9);
    shadow.scale.set(shadowScaleX, shadowScaleY, 1);
    shadow.userData.baseOpacity = isPhoton ? 0.34 : 0.42;
    shadow.userData.baseScaleX = shadowScaleX;
    shadow.userData.baseScaleY = shadowScaleY;
    shadow.renderOrder = 1;
    shadow.frustumCulled = false;
    scene.add(shadow);
    characterShadows.set(objectId, shadow);
  }

  if (model.id === "photon") {
    const glowMaterial = new THREE.SpriteMaterial({
      map: photonGlowTexture,
      color: 0xffd45c,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthTest: false,
      depthWrite: false,
      toneMapped: false
    });
    const glow = new THREE.Sprite(glowMaterial);
    glow.scale.set(model.radius * 6.2, model.radius * 6.2, 1);
    glow.position.set(0, 0, -model.radius * 0.18);
    glow.renderOrder = -1;
    group.add(glow);
  }

  // Personagens começam ocultos e só aparecem após um comando CREATE.
  group.visible = false;
  group.renderOrder = 2;
  scene.add(group);
  objects.set(objectId, group);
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

  subtitleDisplay.sprite.scale.set(visibleWidth * 0.92, visibleHeight * 0.235, 1);
  subtitleDisplay.sprite.position.set(0, -visibleHeight * 0.345, -distance + 0.025);

  const barFraction = THREE.MathUtils.clamp(Number(currentState.letterboxAmount) || 0, 0, 0.45);
  const barHeight = visibleHeight * barFraction;
  topBar.scale.set(visibleWidth * 1.02, barHeight, 1);
  bottomBar.scale.set(visibleWidth * 1.02, barHeight, 1);
  const barCenter = visibleHeight * (0.5 - barFraction / 2);
  topBar.position.set(0, barCenter, -distance + 0.01);
  bottomBar.position.set(0, -barCenter, -distance + 0.01);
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
  const lookObject = currentState.cameraLookAt ? objects.get(currentState.cameraLookAt) : null;
  const target = new THREE.Vector3(0, 0, 0);

  if (lookObject) target.copy(lookObject.position);
  else if (followObject) target.copy(followObject.position);

  camera.fov = Number(currentState.cameraAngle) || 38;
  camera.updateProjectionMatrix();

  const scriptedPosition = Array.isArray(currentState.cameraPosition)
    ? new THREE.Vector3(...currentState.cameraPosition)
    : defaultCameraPosition.clone();

  let focusOrigin = new THREE.Vector3(0, 0, 0);
  let hasFocusOrigin = false;
  if (Array.isArray(currentState.cameraFocusFromFrame) && currentState.cameraFocusFromFrame.length) {
    const previousFrameObjects = currentState.cameraFocusFromFrame
      .map(id => objects.get(id))
      .filter(object => object && object.visible);
    if (previousFrameObjects.length) {
      previousFrameObjects.forEach(object => focusOrigin.add(object.position));
      focusOrigin.multiplyScalar(1 / previousFrameObjects.length);
      hasFocusOrigin = true;
    }
  }
  if (!hasFocusOrigin && currentState.cameraFocusFrom) {
    const previousFocus = objects.get(currentState.cameraFocusFrom);
    if (previousFocus) {
      focusOrigin.copy(previousFocus.position);
      hasFocusOrigin = true;
    } else if (currentState.cameraFocusFrom === "__origin__") {
      hasFocusOrigin = true;
    }
  }

  const focusBlend = THREE.MathUtils.clamp(currentState.cameraFocusBlend ?? 1, 0, 1);
  let viewTarget = target.clone();
  if (currentState.cameraFocusFrom || currentState.cameraFocusFromFrame?.length) {
    viewTarget.lerpVectors(focusOrigin, target, focusBlend);
  }

  let cameraPosition = scriptedPosition.clone();
  let offset = currentState.cameraFocusFromFollow
    ? scriptedPosition.clone()
    : scriptedPosition.clone().sub(hasFocusOrigin ? focusOrigin : target);

  if (offset.lengthSq() < 0.0001) offset.copy(defaultCameraPosition);

  if (currentState.cameraZoom > 0) {
    offset.setLength(currentState.cameraZoom);
  } else if (Array.isArray(currentState.cameraFocusFromFrame) && currentState.cameraFocusFromFrame.length) {
    const previousFrameObjects = currentState.cameraFocusFromFrame
      .map(id => objects.get(id))
      .filter(object => object && object.visible);
    if (previousFrameObjects.length) {
      const center = new THREE.Vector3();
      previousFrameObjects.forEach(object => center.add(object.position));
      center.multiplyScalar(1 / previousFrameObjects.length);
      const radius = previousFrameObjects.reduce((max, object) => {
        const characterRadius = Number(object.userData.cameraRadius) || 0.5;
        return Math.max(max, object.position.distanceTo(center) + characterRadius);
      }, 0);
      const verticalHalfFov = THREE.MathUtils.degToRad(camera.fov * 0.5);
      const horizontalHalfFov = Math.atan(Math.tan(verticalHalfFov) * Math.max(camera.aspect, 0.01));
      const limitingHalfFov = Math.max(THREE.MathUtils.degToRad(3), Math.min(verticalHalfFov, horizontalHalfFov));
      offset.setLength(Math.max(1.25, (radius / Math.sin(limitingHalfFov)) * 1.08));
    }
  }

  if (currentState.cameraFocusFromOrbitDegrees) {
    offset.applyAxisAngle(
      new THREE.Vector3(0, 1, 0),
      THREE.MathUtils.degToRad(currentState.cameraFocusFromOrbitDegrees)
    );
  }

  offset.applyAxisAngle(
    new THREE.Vector3(0, 1, 0),
    THREE.MathUtils.degToRad(currentState.cameraPan || 0)
  );
  const right = new THREE.Vector3(0, 1, 0).cross(offset).normalize();
  if (right.lengthSq() > 0.0001) {
    offset.applyAxisAngle(right, THREE.MathUtils.degToRad(-(currentState.cameraTilt || 0)));
  }

  if (currentState.cameraOrbit?.actorId) {
    const orbitTarget = objects.get(currentState.cameraOrbit.actorId);
    if (orbitTarget) {
      offset.applyAxisAngle(
        new THREE.Vector3(0, 1, 0),
        THREE.MathUtils.degToRad(currentState.cameraOrbit.degrees || 0)
      );
      viewTarget.copy(orbitTarget.position);
    }
  }

  if (followObject) {
    // Reuse o vetor da tomada anterior sem reaplicar zoom, dolly ou orientação.
    const followOffset = hasFocusOrigin ? offset.clone() : scriptedPosition.clone();
    if (!hasFocusOrigin) {
      if (currentState.cameraZoom > 0) followOffset.setLength(currentState.cameraZoom);
      followOffset.applyAxisAngle(
        new THREE.Vector3(0, 1, 0),
        THREE.MathUtils.degToRad(currentState.cameraPan || 0)
      );
      const followRight = new THREE.Vector3(0, 1, 0).cross(followOffset).normalize();
      if (followRight.lengthSq() > 0.0001) {
        followOffset.applyAxisAngle(
          followRight,
          THREE.MathUtils.degToRad(-(currentState.cameraTilt || 0))
        );
      }
    }
    const followDistance = Math.max(0.75, followOffset.length() + (currentState.cameraDolly || 0));
    followOffset.setLength(followDistance);
    const followedPosition = followObject.position.clone().add(followOffset);
    const blend = THREE.MathUtils.clamp(currentState.cameraFollowBlend ?? 1, 0, 1);
    const previousShotPosition = hasFocusOrigin
      ? focusOrigin.clone().add(offset).add(offset.clone().normalize().multiplyScalar(currentState.cameraDolly || 0))
      : scriptedPosition.clone();
    cameraPosition.copy(previousShotPosition.lerp(followedPosition, blend));
  } else {
    cameraPosition.copy(viewTarget).add(offset);
  }

  // FRAME é uma composição-base: movimentos posteriores, como DOLLY,
  // continuam sendo aplicados sobre o enquadramento calculado.
  if (currentState.cameraFrame?.targets?.length) {
    const framed = currentState.cameraFrame.targets
      .map(id => objects.get(id))
      .filter(object => object && object.visible);

    if (framed.length) {
      const center = new THREE.Vector3();
      framed.forEach(object => center.add(object.position));
      center.multiplyScalar(1 / framed.length);

      const radius = framed.reduce((max, object) => {
        const characterRadius = Number(object.userData.cameraRadius) || 0.5;
        return Math.max(max, object.position.distanceTo(center) + characterRadius);
      }, 0);

      const verticalHalfFov = THREE.MathUtils.degToRad(camera.fov * 0.5);
      const horizontalHalfFov = Math.atan(Math.tan(verticalHalfFov) * Math.max(camera.aspect, 0.01));
      const limitingHalfFov = Math.max(THREE.MathUtils.degToRad(3), Math.min(verticalHalfFov, horizontalHalfFov));
      const frameDistance = Math.max(1.25, (radius / Math.sin(limitingHalfFov)) * 1.08);

      const direction = cameraPosition.clone().sub(viewTarget);
      if (direction.lengthSq() < 0.0001) direction.set(0, 0, 1);
      direction.normalize();

      const desiredPosition = center.clone().add(direction.multiplyScalar(frameDistance));
      const progress = THREE.MathUtils.clamp(currentState.cameraFrame.progress || 0, 0, 1);
      cameraPosition.lerp(desiredPosition, progress);
      viewTarget.lerp(center, progress);
    }
  }

  // DOLLY é sempre aplicado por último para nunca ser sobrescrito por FRAME.
  if (!followObject || currentState.cameraFrame?.targets?.length) {
    const finalOffset = cameraPosition.clone().sub(viewTarget);
    const frameProgress = currentState.cameraFrame
      ? THREE.MathUtils.clamp(currentState.cameraFrame.progress || 0, 0, 1)
      : 0;
    const activeDolly = (currentState.cameraDolly || 0) +
      (currentState.cameraFrame ? (currentState.cameraFrame.fromDolly || 0) * (1 - frameProgress) : 0);
    const finalDistance = Math.max(0.75, finalOffset.length() + activeDolly);
    if (finalOffset.lengthSq() < 0.0001) finalOffset.set(0, 0, 1);
    finalOffset.setLength(finalDistance);
    cameraPosition.copy(viewTarget).add(finalOffset);
  }

  camera.position.copy(cameraPosition);

  if (currentState.cameraShake) {
    const shakeTime = Number(time) || 0;
    camera.position.x += Math.sin(shakeTime * 48) * 0.055;
    camera.position.y += Math.cos(shakeTime * 41) * 0.045;
  }

  if (Array.isArray(currentState.cameraRotation)) {
    const [x, y, z] = currentState.cameraRotation.map(value => THREE.MathUtils.degToRad(value));
    camera.rotation.set(x, y, z, "XYZ");
  } else {
    camera.lookAt(viewTarget);
  }

  transitionPlane.material.opacity = THREE.MathUtils.clamp(currentState.transitionOpacity || 0, 0, 1);
  const showLetterbox = Boolean(currentState.letterbox) && Number(currentState.letterboxAmount) > 0;
  topBar.visible = showLetterbox;
  bottomBar.visible = showLetterbox;
  updateCameraOverlays();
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

    const states = nextState.characters || {};
    for (const [id, characterState] of Object.entries(states)) {
      let object = objects.get(id);
      if (!object) {
        const baseId = id.split("#")[0];
        const model = CHARACTERS.find(item => item.id === baseId);
        if (model) {
          createCharacter(model, id);
          object = objects.get(id);
        }
      }
      if (!object) continue;
      object.visible = Boolean(characterState.visible);
      const [x, height, z] = characterState.position;
      const radius = object.userData.radius || 0.5;
      const jumpHeight = Number(characterState.jumpHeight) || 0;
      object.position.set(x, FLOOR_Y + radius + height + jumpHeight, z);

      const jumpScale = Array.isArray(characterState.jumpScale) ? characterState.jumpScale : [1, 1, 1];
      object.scale.set(
        characterState.scale[0] * jumpScale[0],
        characterState.scale[1] * jumpScale[1],
        characterState.scale[2] * jumpScale[2]
      );
      object.rotation.set(0, characterState.rotationY || 0, 0);

      const shadow = characterShadows.get(id);
      if (shadow) {
        const jumpRatio = THREE.MathUtils.clamp(jumpHeight / 0.62, 0, 1);
        shadow.position.set(x, FLOOR_Y + 0.012, z);
        const baseScaleX = shadow.userData.baseScaleX || radius * 3.2;
        const baseScaleY = shadow.userData.baseScaleY || radius * 1.9;
        const baseOpacity = shadow.userData.baseOpacity || 0.42;
        shadow.scale.set(baseScaleX * (1 - jumpRatio * 0.28), baseScaleY * (1 - jumpRatio * 0.22), 1);
        shadow.material.opacity = baseOpacity * (1 - jumpRatio * 0.58);
        shadow.visible = Boolean(characterState.visible);
      }
    }
    for (const [id, object] of objects) {
      if (!states[id]) {
        object.visible = false;
        const shadow = characterShadows.get(id);
        if (shadow) shadow.visible = false;
      }
    }

    const activeSpeech = Object.entries(states)
      .find(([, characterState]) => (characterState.visible || characterState.narrator) && typeof characterState.speech?.text === "string" && characterState.speech.text.length > 0);
    if (activeSpeech) {
      const [speakerId, characterState] = activeSpeech;
      const baseId = speakerId.split("#")[0];
      const speaker = CHARACTERS.find(model => model.id === baseId);
      const instanceLabel = speakerId.includes("#") ? " " + speakerId.split("#")[1] : "";
      updateSubtitleDisplay(characterState.speakerName || (speaker?.name || baseId) + instanceLabel, characterState.speech.text);
      subtitleDisplay.sprite.visible = true;
    } else {
      subtitleDisplay.sprite.visible = false;
    }

    if (nextState.floorColor) {
      try {
        floor.material.color.set(nextState.floorColor);
      } catch (error) {
        console.warn("Cor do chão ignorada:", nextState.floorColor, error);
      }
    }

    if (Object.prototype.hasOwnProperty.call(nextState, "backgroundGradient")) {
      if (nextState.backgroundGradient) {
        try {
          scene.background = createBackgroundGradientTexture(nextState.backgroundGradient);
        } catch (error) {
          console.warn("Gradiente de fundo ignorado:", nextState.backgroundGradient, error);
        }
      } else if (nextState.background) {
        try {
          scene.background = new THREE.Color(nextState.background);
        } catch (error) {
          console.warn("Cor de fundo ignorada:", nextState.background, error);
        }
      }
    } else if (nextState.background) {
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


canvas.style.cursor = "default";
canvas.style.touchAction = "auto";

stateLabel.textContent = "● MUNDO 3D ATIVO · CHÃO BRANCO · CÉU + SOMBRAS · CÂMERA CINEMATOGRÁFICA";
