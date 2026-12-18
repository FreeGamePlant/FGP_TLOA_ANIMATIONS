const DEFAULT_BACKGROUND = "#abfff9";

function mix(a, b, amount) {
  return a + (b - a) * amount;
}

function smoothstep(value) {
  const t = Math.max(0, Math.min(1, value));
  return t * t * (3 - 2 * t);
}

export class FGPAnimRuntime {
  constructor(renderer) {
    if (!renderer) throw new Error("O renderizador 3D é obrigatório.");
    this.renderer = renderer;
    this.compilation = null;
    this.duration = 0;
    this.currentTime = 0;
    this.homePositions = renderer.getHomePositions();
  }

  load(compilation) {
    if (!compilation || !compilation.valid) {
      throw new Error("Não é possível executar um script com erros.");
    }
    this.compilation = compilation;
    this.duration = compilation.duration;
    this.currentTime = 0;
    this.homePositions = this.renderer.getHomePositions();
    this.renderAt(0);
    return this.duration;
  }

  renderAt(seconds) {
    if (!this.compilation) return;
    const time = Math.max(0, Math.min(Number(seconds) || 0, Math.max(this.duration, 0)));
    this.currentTime = time;

    const characters = {};
    for (const [id, position] of Object.entries(this.homePositions)) {
      characters[id] = {
        position: [...position],
        visible: false,
        scale: [1, 1, 1],
        rotationY: 0,
        speech: null
      };
    }

    let background = DEFAULT_BACKGROUND;
    let backgroundGradient = null;
    let floorColor = "#d8c18a";
    let cameraFollow = null;
    let cameraLookAt = null;
    let cameraPosition = [0, 0, 9.5];
    let cameraRotation = null;
    let cameraAngle = 38;
    let cameraZoom = null;
    let letterbox = false;
    let letterboxAmount = 0;
    let cameraDolly = 0;
    let cameraPan = 0;
    let cameraTilt = 0;
    let cameraOrbit = null;
    let cameraFrame = null;
    let cameraFollowBlend = 1;
    let cameraFocusFrom = null;
    let cameraFocusFromFrame = null;
    let cameraFocusFromOrbitDegrees = 0;
    let cameraFocusFromFollow = false;
    let cameraFocusBlend = 1;
    let cameraFocusDistance = null;
    let cameraShake = false;
    let transitionOpacity = 0;
    const lookTargets = new Map();
    let incomingReplacement = null;

    for (const command of this.compilation.commands) {
      if (command.start > time) break;

      if (command.type === "replacement") {
        const phaseDuration = command.duration / 2;
        const exitSign = command.direction === "Dir" ? 1 : -1;
        const progress = smoothstep((time - command.start) / phaseDuration);

        for (const character of Object.values(characters)) {
          if (character.visible) character.position[0] += exitSign * 7 * progress;
        }

        incomingReplacement = {
          direction: command.direction,
          start: command.start + phaseDuration,
          duration: phaseDuration
        };
        continue;
      }

      if (command.type === "sceneStart") {
        for (const id of Object.keys(characters)) {
          characters[id].visible = false;
          characters[id].scale = [1, 1, 1];
          characters[id].rotationY = 0;
          characters[id].speech = null;
          characters[id].position = [...(this.homePositions[id] || [0, 0, 0])];
        }
        background = DEFAULT_BACKGROUND;
        backgroundGradient = null;
        floorColor = "#d8c18a";
        cameraFollow = null;
        cameraLookAt = null;
        cameraPosition = [0, 0, 9.5];
        cameraRotation = null;
        cameraAngle = 38;
        cameraZoom = null;
        letterbox = false;
        letterboxAmount = 0;
        cameraDolly = 0;
        cameraPan = 0;
        cameraTilt = 0;
        cameraOrbit = null;
        cameraFrame = null;
        cameraFollowBlend = 1;
        cameraFocusFrom = null;
        cameraFocusFromFrame = null;
        cameraFocusFromOrbitDegrees = 0;
        cameraFocusFromFollow = false;
        cameraFocusBlend = 1;
        cameraFocusDistance = null;
        cameraShake = false;
        lookTargets.clear();
        continue;
      }

      if (command.type === "transition") {
        const progress = (time - command.start) / command.duration;
        if (progress >= 0 && progress <= 1) {
          transitionOpacity = Math.max(transitionOpacity, Math.sin(Math.PI * progress));
        }
        continue;
      }

      if (command.type === "createNarrator") {
        characters["master-flower"] = {
          position: [0, 0, 0],
          visible: false,
          narrator: true,
          speakerName: "Master Flower",
          scale: [1, 1, 1],
          rotationY: 0,
          speech: null
        };
        continue;
      }

      const actorKey = command.actorId || command.characterId;
      if (command.type === "create" && actorKey && !characters[actorKey]) {
        const basePosition = this.homePositions[command.characterId] || [0, 0, 0];
        characters[actorKey] = { position: [...basePosition], visible: false, scale: [1, 1, 1], rotationY: 0, speech: null };
      }
      const actor = actorKey ? characters[actorKey] : null;

      switch (command.type) {
        case "sceneEnd":
        case "pause":
          break;

        case "background":
          background = command.color;
          backgroundGradient = null;
          break;

        case "backgroundGradient":
          backgroundGradient = { ...command.gradient };
          break;

        case "floorColor":
          floorColor = command.color;
          break;

        case "create":
          if (actor) {
            actor.position = [...command.position];
            if (incomingReplacement) {
              const progress = smoothstep((time - incomingReplacement.start) / incomingReplacement.duration);
              const entrySign = incomingReplacement.direction === "Dir" ? -1 : 1;
              actor.position[0] += entrySign * 7 * (1 - progress);
            }
            actor.visible = true;
          }
          break;

        case "ask": {
          if (!actor) break;
          const elapsed = time - command.start;
          if (elapsed >= 0 && elapsed < command.duration) {
            if (!actor.narrator) {
              const pulse = Math.sin(elapsed * Math.PI * 9);
              const stretch = 0.11 * pulse;
              actor.scale = [1 - stretch * 0.55, 1 + stretch, 1 - stretch * 0.55];
            }
            actor.speech = { text: command.text };
            if (command.narrator) actor.speakerName = command.speakerName || "Master Flower";
          }
          break;
        }

        case "move": {
          if (!actor) break;
          const rawProgress = Math.max(0, Math.min(1, (time - command.start) / command.duration));
          const progress = smoothstep(rawProgress);
          const target = command.position;
          const previous = actor.position;
          actor.position = previous.map((value, index) => mix(value, target[index], progress));

          if (command.characterId === "photon" || rawProgress >= 1) {
            actor.jumpHeight = 0;
            actor.jumpScale = [1, 1, 1];
          } else {
            const jumpArc = Math.sin(Math.PI * rawProgress);
            const edgeSquash = Math.max(
              1 - smoothstep(rawProgress / 0.18),
              smoothstep((rawProgress - 0.82) / 0.18)
            );
            actor.jumpHeight = 0.62 * jumpArc;
            actor.jumpScale = [
              1 + 0.12 * edgeSquash - 0.035 * jumpArc,
              1 - 0.17 * edgeSquash + 0.11 * jumpArc,
              1 + 0.12 * edgeSquash - 0.035 * jumpArc
            ];
          }
          break;
        }

        case "hide":
          if (actor) actor.visible = false;
          break;

        case "lookAt":
          if (actor) lookTargets.set(command.actorId || command.characterId, command.targetId);
          break;

        case "cameraFollow":
          cameraFocusFrom = cameraLookAt || cameraFollow || cameraOrbit?.actorId || "__origin__";
          cameraFocusFromFrame = cameraFrame?.targets ? [...cameraFrame.targets] : cameraFocusFromFrame;
          cameraFocusFromOrbitDegrees = cameraOrbit?.degrees || 0;
          cameraFocusFromFollow = Boolean(cameraFollow);
          cameraFollow = command.actorId || command.targetId;
          cameraLookAt = null;
          cameraOrbit = null;
          cameraFrame = null;
          cameraFocusDistance = null;
          cameraFocusBlend = 1;
          cameraFollowBlend = 1;
          break;

        case "cameraFollowTimed":
          cameraFocusFrom = cameraLookAt || cameraFollow || cameraOrbit?.actorId || "__origin__";
          cameraFocusFromFrame = cameraFrame?.targets ? [...cameraFrame.targets] : cameraFocusFromFrame;
          cameraFocusFromOrbitDegrees = cameraOrbit?.degrees || 0;
          cameraFocusFromFollow = Boolean(cameraFollow);
          cameraFollow = command.actorId;
          cameraLookAt = null;
          cameraOrbit = null;
          cameraFrame = null;
          cameraFocusDistance = null;
          cameraFocusBlend = smoothstep((time - command.start) / command.duration);
          cameraFollowBlend = cameraFocusBlend;
          break;

        case "cameraFocus":
          cameraFocusFrom = cameraLookAt || cameraFollow || cameraOrbit?.actorId || "__origin__";
          cameraFocusFromFrame = cameraFrame?.targets ? [...cameraFrame.targets] : cameraFocusFromFrame;
          cameraFocusFromOrbitDegrees = cameraOrbit?.degrees || 0;
          cameraFocusFromFollow = Boolean(cameraFollow);
          cameraLookAt = command.actorId;
          cameraFollow = null;
          cameraOrbit = null;
          cameraRotation = null;
          cameraFrame = null;
          // FOCUS troca o alvo, não a distância da câmera. O zoom/dolly atual é preservado.
          cameraFocusDistance = null;
          cameraFocusBlend = smoothstep((time - command.start) / command.duration);
          break;

        case "cameraDolly":
          cameraDolly += command.distance * smoothstep((time - command.start) / command.duration);
          break;

        case "cameraPan":
          cameraRotation = null;
          cameraPan += command.angle * smoothstep((time - command.start) / command.duration);
          break;

        case "cameraTilt":
          cameraRotation = null;
          cameraTilt += command.angle * smoothstep((time - command.start) / command.duration);
          break;

        case "cameraOrbit":
          cameraFocusFrom = cameraLookAt || cameraFollow || cameraOrbit?.actorId || "__origin__";
          cameraFocusFromFrame = cameraFrame?.targets ? [...cameraFrame.targets] : cameraFocusFromFrame;
          cameraFocusFromOrbitDegrees = cameraOrbit?.degrees || 0;
          cameraFocusFromFollow = Boolean(cameraFollow);
          cameraLookAt = command.actorId;
          cameraFollow = null;
          cameraFrame = null;
          cameraFocusDistance = null;
          cameraFocusBlend = smoothstep((time - command.start) / command.duration);
          cameraRotation = null;
          cameraOrbit = { actorId: command.actorId, degrees: command.degrees * smoothstep((time - command.start) / command.duration) };
          break;

        case "cameraFrame":
          // Mantém a tomada anterior como ponto de partida; FRAME faz a transição
          // da composição atual para o enquadramento calculado, sem resetar o zoom.
          cameraFocusDistance = null;
          cameraFrame = {
            targets: command.targets,
            progress: smoothstep((time - command.start) / command.duration),
            fromDolly: cameraDolly
          };
          cameraDolly = 0;
          cameraZoom = null;
          break;

        case "cameraTransition":
          break;

        case "cameraLookAt":
          cameraFocusFrom = cameraLookAt || cameraFollow || cameraOrbit?.actorId || "__origin__";
          cameraFocusFromFrame = cameraFrame?.targets ? [...cameraFrame.targets] : cameraFocusFromFrame;
          cameraFocusFromOrbitDegrees = cameraOrbit?.degrees || 0;
          cameraFocusFromFollow = Boolean(cameraFollow);
          cameraLookAt = command.actorId || command.targetId;
          cameraOrbit = null;
          cameraFrame = null;
          cameraFocusBlend = 1;
          cameraFocusDistance = null;
          break;

        case "cameraPosition":
          cameraPosition = [...command.vector];
          cameraFollow = null;
          cameraLookAt = null;
          cameraRotation = null;
          cameraZoom = null;
          cameraDolly = 0;
          cameraPan = 0;
          cameraTilt = 0;
          cameraOrbit = null;
          cameraFrame = null;
          cameraFocusFrom = null;
          cameraFocusFromFrame = null;
          cameraFocusFromOrbitDegrees = 0;
          cameraFocusFromFollow = false;
          cameraFocusBlend = 1;
          cameraFocusDistance = null;
          break;

        case "cameraRotation":
          cameraRotation = [...command.vector];
          cameraOrbit = null;
          cameraFrame = null;
          break;

        case "cameraAngle":
          cameraAngle = command.value;
          break;

        case "cameraZoom":
          cameraZoom = command.value;
          cameraDolly = 0;
          cameraFocusDistance = null;
          break;

        case "cameraMove": {
          const progress = smoothstep((time - command.start) / command.duration);
          cameraPosition = cameraPosition.map((value, index) => mix(value, command.vector[index], progress));
          cameraFollow = null;
          cameraOrbit = null;
          cameraFrame = null;
          cameraFocusFrom = null;
          cameraFocusFromFrame = null;
          cameraFocusFromOrbitDegrees = 0;
          cameraFocusFromFollow = false;
          cameraFocusBlend = 1;
          // O zoom explícito é uma distância de enquadramento e sobrevive ao movimento absoluto.
          cameraDolly = 0;
          cameraPan = 0;
          cameraTilt = 0;
          // CAMERA.MOV muda a posição absoluta, mas preserva a orientação ROT existente.
          break;
        }

        case "letterbox":
          letterbox = command.enabled;
          letterboxAmount = command.amount;
          break;

        case "cameraShake":
          cameraShake = command.enabled;
          break;
      }
    }

    for (const [actorId, targetId] of lookTargets) {
      const actor = characters[actorId];
      const target = characters[targetId] || characters[Object.keys(characters).find(key => key.startsWith(targetId + "#"))];
      if (!actor || !target) continue;
      const dx = target.position[0] - actor.position[0];
      const dz = target.position[2] - actor.position[2];
      actor.rotationY = Math.atan2(dx, dz);
    }

    this.renderer.applyState({
      characters,
      background,
      backgroundGradient,
      floorColor,
      cameraFollow,
      cameraLookAt,
      cameraPosition,
      cameraRotation,
      cameraAngle,
      cameraZoom,
      cameraDolly,
      cameraPan,
      cameraTilt,
      cameraOrbit,
      cameraFrame,
      cameraFollowBlend,
      cameraFocusFrom,
      cameraFocusFromFrame,
      cameraFocusFromOrbitDegrees,
      cameraFocusFromFollow,
      cameraFocusBlend,
      cameraFocusDistance,
      letterbox,
      letterboxAmount,
      cameraShake,
      transitionOpacity,
      time
    });
    this.renderer.render(time);
  }

  getDuration() {
    return this.duration;
  }

  getCurrentTime() {
    return this.currentTime;
  }
}
