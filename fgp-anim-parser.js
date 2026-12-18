const CHARACTER_ALIASES = new Map([
  ["proton", "proton"], ["protonio", "proton"], ["próton", "proton"],
  ["neutron", "neutron"], ["neutro", "neutron"], ["nêutron", "neutron"],
  ["electron", "electron"], ["eletron", "electron"], ["elétron", "electron"],
  ["photon", "photon"], ["foton", "photon"], ["fóton", "photon"],
  ["quarkup", "quark-up"], ["up", "quark-up"], ["quark-up", "quark-up"],
  ["quarkdown", "quark-down"], ["down", "quark-down"], ["quark-down", "quark-down"],
  ["antiproton", "anti-proton"], ["anti-proton", "anti-proton"], ["anti-próton", "anti-proton"],
  ["antineutron", "anti-neutron"], ["anti-neutron", "anti-neutron"], ["anti-nêutron", "anti-neutron"],
  ["positron", "positron"], ["pósitron", "positron"],
  ["antiquarkup", "anti-quark-up"], ["antiquark-up", "anti-quark-up"], ["anti-quark-up", "anti-quark-up"],
  ["antiquarkdown", "anti-quark-down"], ["antiquark-down", "anti-quark-down"], ["anti-quark-down", "anti-quark-down"],
  ["neutrino", "neutrino"], ["anti-neutrino", "anti-neutrino"], ["antineutrino", "anti-neutrino"],
  ["gluonredantigreen", "gluon-red-antigreen"],
  ["gluonredantiblue", "gluon-red-antiblue"],
  ["gluongreenantired", "gluon-green-antired"],
  ["gluongreenantiblue", "gluon-green-antiblue"],
  ["gluonblueantired", "gluon-blue-antired"],
  ["gluonblueantigreen", "gluon-blue-antigreen"],
  ["gluonneutral1", "gluon-neutral-1"],
  ["gluonneutral2", "gluon-neutral-2"],
]);

const NUMBER = "-?(?:\\d+(?:\\.\\d+)?|\\.\\d+)";
const MOVE_DURATION = 0.75;
const DEFAULT_CAMERA_TRANSITION_DURATION = 0.8;
const DEFAULT_PAUSE_DURATION = 0.5;
const SMOOTH_TRANSITION_DURATION = 0.8;
const REPLACEMENT_TRANSITION_DURATION = 0.8;

function normalizeCharacterName(value) {
  return String(value).trim().toLowerCase();
}

function resolveCharacter(value) {
  return CHARACTER_ALIASES.get(normalizeCharacterName(value)) || null;
}

function parseVector(value) {
  const pattern = new RegExp("^\\s*(" + NUMBER + ")\\s*\\.\\s*(" + NUMBER + ")\\s*\\.\\s*(" + NUMBER + ")\\s*$");
  const match = String(value).match(pattern);
  if (!match) return null;
  const vector = match.slice(1).map(Number);
  return vector.every(Number.isFinite) ? vector : null;
}

function addIssue(collection, line, message, severity = "error") {
  collection.push({ line, message, severity });
}

export function compileFGPA(source) {
  const lines = String(source || "").replace(/\r\n?/g, "\n").split("\n");
  const commands = [];
  const errors = [];
  const warnings = [];
  let cursor = 0;
  let minimumTimelineEnd = 0;
  let lineNumber = 0;
  let insideRegion = false;
  let narratorCreated = false;
  let pendingTransition = null;
  let cameraTransitionDuration = DEFAULT_CAMERA_TRANSITION_DURATION;

  const add = (type, data = {}, duration = 0) => {
    commands.push({
      type,
      ...data,
      start: cursor,
      duration
    });
    if (duration > 0) cursor += duration;
  };

  for (const rawLine of lines) {
    lineNumber += 1;
    const line = rawLine.replace(/\/\/.*$/, "").trim();
    if (!line) continue;

    if (/^SCENE\.REGION$/i.test(line)) {
      if (insideRegion) {
        addIssue(errors, lineNumber, "SCENE.REGION não pode ser iniciado antes de SCENE.ENDREGION.");
        continue;
      }

      if (pendingTransition) {
        const start = cursor;
        const duration = pendingTransition.mode === "suave"
          ? SMOOTH_TRANSITION_DURATION
          : REPLACEMENT_TRANSITION_DURATION;

        if (pendingTransition.mode === "suave") {
          commands.push({ type: "transition", start, duration });
        } else {
          commands.push({ type: "replacement", direction: pendingTransition.direction, start, duration });
        }

        commands.push({
          type: "sceneStart",
          start: start + duration / 2,
          duration: 0
        });
        cursor = start + duration / 2;
        minimumTimelineEnd = Math.max(minimumTimelineEnd, start + duration);
        pendingTransition = null;
      } else {
        add("sceneStart");
      }
      insideRegion = true;
      narratorCreated = false;
      continue;
    }

    if (/^SCENE\.ENDREGION$/i.test(line)) {
      if (!insideRegion) {
        addIssue(errors, lineNumber, "SCENE.ENDREGION foi encontrado sem um SCENE.REGION correspondente.");
      } else {
        insideRegion = false;
        add("sceneEnd");
      }
      continue;
    }

    const replacementMatch = line.match(/^SCENE\.TRANSITION\.(DIR|ESC)\s*:\s*["']replacement["']$/i);
    if (replacementMatch) {
      if (insideRegion) {
        addIssue(errors, lineNumber, "SCENE.TRANSITION deve ficar entre duas regiões, fora de SCENE.REGION.");
      } else if (pendingTransition) {
        addIssue(errors, lineNumber, "Já existe uma transição aguardando a próxima região.");
      } else {
        pendingTransition = {
          mode: "replacement",
          direction: replacementMatch[1].toUpperCase() === "DIR" ? "Dir" : "Esc",
          line: lineNumber
        };
      }
      continue;
    }

    const transitionMatch = line.match(/^SCENE\.TRANSITION\s*:\s*["']([^"']+)["']$/i);
    if (transitionMatch) {
      if (insideRegion) {
        addIssue(errors, lineNumber, "SCENE.TRANSITION deve ficar entre duas regiões, fora de SCENE.REGION.");
        continue;
      }
      const mode = transitionMatch[1].trim().toLowerCase();
      if (mode === "suave") {
        if (pendingTransition) addIssue(errors, lineNumber, "Já existe uma transição aguardando a próxima região.");
        else pendingTransition = { mode, line: lineNumber };
      } else if (mode === "replacement") {
        addIssue(errors, lineNumber, 'Use SCENE.TRANSITION.Dir: "replacement" ou SCENE.TRANSITION.Esc: "replacement".');
      } else {
        addIssue(errors, lineNumber, "Transição desconhecida: " + mode + ".");
      }
      continue;
    }

    if (/^SCENE\.TRANSITION\./i.test(line)) {
      addIssue(errors, lineNumber, 'Use SCENE.TRANSITION.Dir: "replacement" ou SCENE.TRANSITION.Esc: "replacement".');
      continue;
    }

    const skyColorMatch = line.match(/^(?:SKY|BKG)\\.COLOR\\s*:\\s*(.+)$/i);
    if (skyColorMatch) {
      const color = skyColorMatch[1].trim().replace(/^["']|["']$/g, "");
      if (!color || color.length > 64 || /[;{}]/.test(color)) addIssue(errors, lineNumber, "Cor do céu inválida.");
      else add("background", { color });
      continue;
    }

    const skyGradientMatch = line.match(/^(?:SKY|BKG)\\.GRADIENT\\s*:\\s*["'](#[0-9a-fA-F]{3,8}|[a-zA-Z]+)["']\\s*,\\s*["'](#[0-9a-fA-F]{3,8}|[a-zA-Z]+)["'](?:\\s*,\\s*["']?(vertical|horizontal|diagonal)["']?)?$/i);
    if (skyGradientMatch) {
      add("backgroundGradient", { gradient: {
        from: skyGradientMatch[1],
        to: skyGradientMatch[2],
        direction: (skyGradientMatch[3] || "vertical").toLowerCase()
      }});
      continue;
    }

    const floorColorMatch = line.match(/^FLOOR\\.COLOR\\s*:\\s*(.+)$/i);
    if (floorColorMatch) {
      const color = floorColorMatch[1].trim().replace(/^["']|["']$/g, "");
      if (!color || color.length > 64 || /[;{}]/.test(color)) addIssue(errors, lineNumber, "Cor do chão inválida.");
      else add("floorColor", { color });
      continue;
    }

    if (/^CREATE\.MasterFlower$/i.test(line)) {
      if (narratorCreated) addIssue(errors, lineNumber, "Master Flower já foi criado nesta cena.");
      else {
        narratorCreated = true;
        add("createNarrator", { characterId: "master-flower", actorId: "master-flower", speakerName: "Master Flower" });
      }
      continue;
    }

    const createMatch = line.match(/^CREATE\.([A-Za-zÀ-ÿ][A-Za-zÀ-ÿ0-9_-]*(?:#[A-Za-z0-9_-]+)?)\.([\s\S]+)$/i);
    if (createMatch) {
      const [characterName, instanceId] = createMatch[1].split("#");
      const characterId = resolveCharacter(characterName);
      const actorId = instanceId ? characterId + "#" + instanceId : characterId;
      const position = parseVector(createMatch[2]);
      if (!characterId) addIssue(errors, lineNumber, "Personagem não cadastrado: " + characterName + ".");
      else if (!position) addIssue(errors, lineNumber, "CREATE espera três coordenadas no formato x.y.z.");
      else add("create", { characterId, actorId, position });
      continue;
    }


    const cameraTransitionMatch = line.match(/^CAMERA\.TRANSITION\s*:\s*["'](smooth|suave)["']\s*,\s*(-?(?:[0-9]+(?:[.][0-9]+)?|[.][0-9]+))$/i);
    if (cameraTransitionMatch) {
      const duration = Number(cameraTransitionMatch[2]);
      if (duration <= 0) addIssue(errors, lineNumber, "CAMERA.TRANSITION precisa de uma duração maior que zero.");
      else { cameraTransitionDuration = duration; add("cameraTransition", { mode: "smooth", value: duration }); }
      continue;
    }

    const cameraDollyMatch = line.match(/^CAMERA\.DOLLY\.(IN|OUT)\s*:\s*(-?(?:[0-9]+(?:[.][0-9]+)?|[.][0-9]+))\s*,\s*(-?(?:[0-9]+(?:[.][0-9]+)?|[.][0-9]+))$/i);
    if (cameraDollyMatch) {
      const distance = Number(cameraDollyMatch[2]);
      const duration = Number(cameraDollyMatch[3]);
      if (distance <= 0 || duration <= 0) addIssue(errors, lineNumber, "DOLLY exige distância e duração maiores que zero.");
      else add("cameraDolly", { distance: cameraDollyMatch[1].toUpperCase() === "IN" ? -distance : distance }, duration);
      continue;
    }

    const cameraRotationMoveMatch = line.match(/^CAMERA\.(PAN|TILT)\s*:\s*(-?(?:[0-9]+(?:[.][0-9]+)?|[.][0-9]+))\s*,\s*(-?(?:[0-9]+(?:[.][0-9]+)?|[.][0-9]+))$/i);
    if (cameraRotationMoveMatch) {
      const angle = Number(cameraRotationMoveMatch[2]);
      const duration = Number(cameraRotationMoveMatch[3]);
      if (duration <= 0) addIssue(errors, lineNumber, "PAN/TILT exige duração maior que zero.");
      else add(cameraRotationMoveMatch[1].toUpperCase() === "PAN" ? "cameraPan" : "cameraTilt", { angle }, duration);
      continue;
    }

    const cameraOrbitMatch = line.match(/^CAMERA\.ORBIT\s*:\s*([A-Za-zÀ-ÿ][A-Za-zÀ-ÿ0-9_-]*(?:#[A-Za-z0-9_-]+)?)\s*,\s*(-?(?:[0-9]+(?:[.][0-9]+)?|[.][0-9]+))\s*,\s*(-?(?:[0-9]+(?:[.][0-9]+)?|[.][0-9]+))$/i);
    if (cameraOrbitMatch) {
      const [name, instance] = cameraOrbitMatch[1].split("#");
      const targetId = resolveCharacter(name);
      const actorId = targetId && instance ? targetId + "#" + instance : targetId;
      const degrees = Number(cameraOrbitMatch[2]);
      const duration = Number(cameraOrbitMatch[3]);
      if (!targetId) addIssue(errors, lineNumber, "CAMERA.ORBIT aponta para um personagem não cadastrado.");
      else if (duration <= 0) addIssue(errors, lineNumber, "CAMERA.ORBIT precisa de duração maior que zero.");
      else add("cameraOrbit", { actorId, degrees }, duration);
      continue;
    }

    const cameraFocusMatch = line.match(/^CAMERA\.FOCUS\s*:\s*([A-Za-zÀ-ÿ][A-Za-zÀ-ÿ0-9_-]*(?:#[A-Za-z0-9_-]+)?)$/i);
    if (cameraFocusMatch) {
      const [name, instance] = cameraFocusMatch[1].split("#");
      const targetId = resolveCharacter(name);
      const actorId = targetId && instance ? targetId + "#" + instance : targetId;
      if (!targetId) addIssue(errors, lineNumber, "CAMERA.FOCUS aponta para um personagem não cadastrado.");
      else add("cameraFocus", { actorId }, cameraTransitionDuration);
      continue;
    }

    const cameraFollowTimedMatch = line.match(/^CAMERA\.FOLLOW\s*:\s*([A-Za-zÀ-ÿ][A-Za-zÀ-ÿ0-9_-]*(?:#[A-Za-z0-9_-]+)?)\s*,\s*(-?(?:[0-9]+(?:[.][0-9]+)?|[.][0-9]+))$/i);
    if (cameraFollowTimedMatch) {
      const [name, instance] = cameraFollowTimedMatch[1].split("#");
      const targetId = resolveCharacter(name);
      const actorId = targetId && instance ? targetId + "#" + instance : targetId;
      const duration = Number(cameraFollowTimedMatch[2]);
      if (!targetId) addIssue(errors, lineNumber, "CAMERA.FOLLOW aponta para um personagem não cadastrado.");
      else if (duration <= 0) addIssue(errors, lineNumber, "CAMERA.FOLLOW precisa de duração maior que zero.");
      else add("cameraFollowTimed", { actorId }, duration);
      continue;
    }

    const cameraFrameMatch = line.match(/^CAMERA\.FRAME\s*:\s*(.+)$/i);
    if (cameraFrameMatch) {
      const parts = cameraFrameMatch[1].split(",").map(value => value.trim());
      const duration = Number(parts.pop());
      const targets = parts.map(value => {
        const [name, instance] = value.split("#");
        const targetId = resolveCharacter(name);
        return targetId ? (instance ? targetId + "#" + instance : targetId) : null;
      });
      if (targets.length < 1 || targets.some(value => !value)) addIssue(errors, lineNumber, "CAMERA.FRAME exige um ou mais personagens cadastrados.");
      else if (!Number.isFinite(duration) || duration <= 0) addIssue(errors, lineNumber, "CAMERA.FRAME precisa de duração maior que zero.");
      else add("cameraFrame", { targets }, duration);
      continue;
    }
    const cameraVectorMatch = line.match(/^CAMERA\.(POS|ROT|MOV)\s*:\s*(.+)$/i);
    if (cameraVectorMatch) {
      const action = cameraVectorMatch[1].toUpperCase();
      const vector = parseVector(cameraVectorMatch[2]);
      if (!vector) addIssue(errors, lineNumber, "CAMERA." + action + " espera três coordenadas no formato x.y.z.");
      else add(action === "POS" ? "cameraPosition" : action === "ROT" ? "cameraRotation" : "cameraMove", { vector }, action === "MOV" ? MOVE_DURATION : 0);
      continue;
    }

    const cameraScalarMatch = line.match(/^CAMERA\.(ANGLE|ZOOM)\s*:\s*(-?(?:\d+(?:\.\d+)?|\.\d+))$/i);
    if (cameraScalarMatch) {
      const value = Number(cameraScalarMatch[2]);
      const action = cameraScalarMatch[1].toUpperCase();
      if (!Number.isFinite(value) || (action === "ANGLE" && (value <= 1 || value >= 179)) || (action === "ZOOM" && value <= 0)) {
        addIssue(errors, lineNumber, action === "ANGLE" ? "CAMERA.ANGLE precisa estar entre 1 e 179 graus." : "CAMERA.ZOOM precisa ser maior que zero.");
      } else add(action === "ANGLE" ? "cameraAngle" : "cameraZoom", { value });
      continue;
    }

    const cameraTargetMatch = line.match(/^CAMERA\.(FOLLOW\.\s*|LOOKAT\s*:\s*)([A-Za-zÀ-ÿ][A-Za-zÀ-ÿ0-9_-]*(?:#[A-Za-z0-9_-]+)?)$/i);
    if (cameraTargetMatch) {
      const [targetName, instanceId] = cameraTargetMatch[2].split("#");
      const targetId = resolveCharacter(targetName);
      const actorId = targetId && instanceId ? targetId + "#" + instanceId : targetId;
      if (!targetId) addIssue(errors, lineNumber, "CAMERA aponta para um personagem não cadastrado.");
      else add(cameraTargetMatch[1].toUpperCase().startsWith("FOLLOW") ? "cameraFollow" : "cameraLookAt", { targetId, actorId });
      continue;
    }

    const characterMatch = line.match(/^([A-Za-zÀ-ÿ][A-Za-zÀ-ÿ0-9_-]*(?:#[A-Za-z0-9_-]+)?)\.(ASKING|ASK|PAUSA|MOV|OCULT|TOLOOK)\b\s*(?::\s*(.*))?$/i);
    if (characterMatch) {
      const [characterName, instanceId] = characterMatch[1].split("#");
      const isNarrator = normalizeCharacterName(characterName) === "masterflower";
      const characterId = isNarrator ? "master-flower" : resolveCharacter(characterName);
      const actorId = isNarrator ? "master-flower" : (instanceId ? characterId + "#" + instanceId : characterId);
      const action = characterMatch[2].toUpperCase();
      const argument = (characterMatch[3] || "").trim();

      if (!characterId) {
        addIssue(errors, lineNumber, "Personagem não cadastrado: " + characterMatch[1] + ".");
        continue;
      }

      if (isNarrator && !narratorCreated) {
        addIssue(errors, lineNumber, "Crie o narrador antes de usar suas falas: CREATE.MasterFlower.");
        continue;
      }
      if (isNarrator && (instanceId || !["ASK", "PAUSA"].includes(action))) {
        addIssue(errors, lineNumber, "Master Flower é um narrador virtual: aceita apenas ASK e PAUSA, sem instâncias ou movimentos.");
        continue;
      }

      if (action === "ASKING") {
        addIssue(errors, lineNumber, 'ASKING foi substituído por ASK. Use Personagem.ASK: "fala", duração.');
        continue;
      }

      if (action === "ASK") {
        const askMatch = argument.match(/^("(?:\\.|[^"\\])*")\s*,\s*(-?(?:\d+(?:\.\d+)?|\.\d+))$/);
        if (!askMatch) {
          addIssue(errors, lineNumber, 'ASK exige dois parâmetros: texto entre aspas e duração, por exemplo ASK: "Olá!", 2.');
          continue;
        }

        let text;
        try {
          text = JSON.parse(askMatch[1]);
        } catch {
          addIssue(errors, lineNumber, "O texto de ASK contém uma sequência de escape inválida.");
          continue;
        }

        const duration = Number(askMatch[2]);
        if (typeof text !== "string" || !text.trim()) {
          addIssue(errors, lineNumber, "O texto de ASK não pode estar vazio.");
        } else if (!Number.isFinite(duration) || duration <= 0) {
          addIssue(errors, lineNumber, "A duração de ASK precisa ser maior que zero, em segundos.");
        } else {
          add("ask", { characterId, actorId, text, narrator: isNarrator, speakerName: isNarrator ? "Master Flower" : null }, duration);
        }
        continue;
      }

      if (action === "PAUSA") {
        let duration = DEFAULT_PAUSE_DURATION;
        if (argument) {
          duration = Number(argument);
          if (!Number.isFinite(duration) || duration < 0) {
            addIssue(errors, lineNumber, "PAUSA precisa de uma duração igual ou maior que zero.");
            continue;
          }
        } else {
          addIssue(warnings, lineNumber, "PAUSA sem duração usa o padrão inicial de 0,5 segundo.", "warning");
        }
        add("pause", { characterId, actorId }, duration);
        continue;
      }

      if (action === "MOV") {
        const position = parseVector(argument);
        if (!position) {
          addIssue(errors, lineNumber, "MOV espera três coordenadas no formato x.y.z.");
        } else {
          add("move", { characterId, actorId, position, interpolation: "smooth" }, MOVE_DURATION);
        }
        continue;
      }

      if (action === "OCULT") {
        if (argument) addIssue(errors, lineNumber, "OCULT não recebe parâmetros.");
        else add("hide", { characterId, actorId });
        continue;
      }

      if (action === "TOLOOK") {
        const targetId = resolveCharacter(argument);
        if (!targetId) addIssue(errors, lineNumber, "TOLOOK precisa indicar um personagem cadastrado.");
        else if (targetId === characterId) addIssue(errors, lineNumber, "Um personagem não pode usar TOLOOK para olhar para si mesmo.");
        else add("lookAt", { characterId, actorId, targetId });
        continue;
      }
    }

    const legacyCameraMatch = line.match(/^CAMERA\.FOLLOW\.([A-Za-zÀ-ÿ][A-Za-zÀ-ÿ0-9_-]*)\.POS\.ANGLE\s*:\s*$/i);
    if (legacyCameraMatch) {
      const targetId = resolveCharacter(legacyCameraMatch[1]);
      if (!targetId) addIssue(errors, lineNumber, "CAMERA.FOLLOW aponta para um personagem não cadastrado.");
      else add("cameraFollow", { targetId, actorId: targetId });
      continue;
    }

    const effectMatch = line.match(/^EFFECT\.(LATTERBOX|LETTERBOX|CAMERASHAKE)\.(INIT|EXIT)(?:\s*:\s*((-?(?:[0-9]+(?:[.][0-9]+)?|[.][0-9]+))))?$/i);
    if (effectMatch) {
      const effectName = effectMatch[1].toUpperCase();
      const enabled = effectMatch[2].toUpperCase() === "INIT";
      const amount = effectMatch[3] === undefined ? 12 : Number(effectMatch[3]);
      if ((effectName === "LATTERBOX" || effectName === "LETTERBOX") && (!Number.isFinite(amount) || amount < 0 || amount > 45)) {
        addIssue(errors, lineNumber, "A altura do letterbox deve ficar entre 0 e 45 por cento da tela.");
      } else {
        add(effectName === "CAMERASHAKE" ? "cameraShake" : "letterbox", {
          enabled,
          amount: enabled ? amount / 100 : 0
        });
      }
      continue;
    }

    addIssue(errors, lineNumber, "Comando não reconhecido. Confira a sintaxe FGP Anim.");
  }

  if (insideRegion) addIssue(errors, lines.length, "Faltou SCENE.ENDREGION para encerrar a região.");
  if (pendingTransition) {
    const syntax = pendingTransition.mode === "suave"
      ? 'SCENE.TRANSITION: "suave"'
      : 'SCENE.TRANSITION.' + pendingTransition.direction + ': "replacement"';
    addIssue(errors, pendingTransition.line, syntax + " precisa ser seguida por uma nova SCENE.REGION.");
  }
  if (commands.length === 0 && errors.length === 0) {
    addIssue(warnings, 1, "O script está vazio; não há comandos para executar.", "warning");
  }

  return {
    commands,
    errors,
    warnings,
    duration: Math.max(cursor, minimumTimelineEnd),
    valid: errors.length === 0
  };
}

export const FGP_ANIM_DEFAULTS = Object.freeze({
  moveDuration: MOVE_DURATION,
  pauseDuration: DEFAULT_PAUSE_DURATION,
  smoothTransitionDuration: SMOOTH_TRANSITION_DURATION,
  replacementTransitionDuration: REPLACEMENT_TRANSITION_DURATION
});
