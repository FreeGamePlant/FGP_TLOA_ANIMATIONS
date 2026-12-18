import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { compileFGPA } from "../fgp-anim-parser.js";
import { FGPAnimRuntime } from "../fgp-anim-runtime.js";
import { VIDEO_EXPORT_SETTINGS } from "../video-exporter.js";

test("compila um roteiro com ASK, pausa, movimento e efeitos", () => {
  const source = [
    "SCENE.REGION",
    'BKG.COLOR: "#070b12"',
    "CREATE.Proton.-1.0.0",
    "CREATE.Nêutron.1.0.0",
    "Proton.TOLOOK: Nêutron",
    "CAMERA.FOLLOW.Proton.POS.ANGLE:",
    'Proton.ASK: "Olá, pessoal!", 2',
    "Proton.PAUSA:",
    "Proton.MOV: -0.5.0.0",
    "EFFECT.LATTERBOX.INIT",
    "EFFECT.LATTERBOX.EXIT",
    "SCENE.ENDREGION"
  ].join("\n");

  const result = compileFGPA(source);
  assert.equal(result.valid, true);
  assert.equal(result.errors.length, 0);
  assert.equal(result.warnings.length, 1);
  assert.equal(result.duration, 3.25);
  assert.ok(result.commands.some(command => command.type === "cameraFollow"));
  const ask = result.commands.find(command => command.type === "ask");
  assert.equal(ask.text, "Olá, pessoal!");
  assert.equal(ask.duration, 2);
});

test("ASK exige texto entre aspas e duração positiva", () => {
  const missingText = compileFGPA('Proton.ASK: "", 2');
  const missingDuration = compileFGPA('Proton.ASK: "Olá!"');
  const invalidDuration = compileFGPA('Proton.ASK: "Olá!", 0');
  const legacy = compileFGPA("Proton.ASKING: 2");

  assert.equal(missingText.valid, false);
  assert.equal(missingDuration.valid, false);
  assert.equal(invalidDuration.valid, false);
  assert.equal(legacy.valid, false);
  assert.match(legacy.errors[0].message, /substituído por ASK/);
});

test("mantém a duração completa da transição suave", () => {
  const result = compileFGPA([
    "SCENE.REGION",
    "CREATE.Proton.0.0.0",
    "SCENE.ENDREGION",
    'SCENE.TRANSITION: "suave"',
    "SCENE.REGION",
    "CREATE.Neutron.1.0.0",
    "SCENE.ENDREGION"
  ].join("\n"));

  assert.equal(result.valid, true);
  assert.equal(result.duration, 0.8);
  assert.ok(result.commands.some(command => command.type === "transition"));
});

test("compila replacement nas direções Dir e Esc", () => {
  for (const direction of ["Dir", "Esc"]) {
    const result = compileFGPA([
      "SCENE.REGION",
      "CREATE.Proton.0.0.0",
      "Proton.PAUSA: 1",
      "SCENE.ENDREGION",
      `SCENE.TRANSITION.${direction}: "replacement"`,
      "SCENE.REGION",
      "CREATE.Neutron.0.0.0",
      'Neutron.ASK: "Cheguei!", 1',
      "SCENE.ENDREGION"
    ].join("\n"));

    assert.equal(result.valid, true);
    const replacement = result.commands.find(command => command.type === "replacement");
    assert.equal(replacement.direction, direction);
    assert.equal(replacement.duration, 0.8);
    const sceneStart = result.commands.find(command => command.type === "sceneStart" && command.start > 0);
    assert.equal(sceneStart.start, 1.4);
  }
});

test("exige uma nova região após replacement", () => {
  const result = compileFGPA('SCENE.TRANSITION.Dir: "replacement"');
  assert.equal(result.valid, false);
  assert.match(result.errors[0].message, /nova SCENE[.]REGION/);
});

test("reconhece Quark Up e Quark Down pelos nomes curtos e completos", () => {
  const result = compileFGPA([
    "SCENE.REGION",
    "CREATE.QuarkUp.-1.0.0",
    "CREATE.Down.1.0.0",
    'Up.ASK: "Sou o Quark Up!", 1',
    'QuarkDown.ASK: "Sou o Quark Down!", 1',
    "SCENE.ENDREGION"
  ].join("\n"));

  assert.equal(result.valid, true);
  assert.deepEqual(
    result.commands.filter(command => command.type === "create").map(command => command.characterId),
    ["quark-up", "quark-down"]
  );
  assert.deepEqual(
    result.commands.filter(command => command.type === "ask").map(command => command.characterId),
    ["quark-up", "quark-down"]
  );
});

test("reconhece partículas de antimatéria e antiquarks", () => {
  const result = compileFGPA([
    "SCENE.REGION",
    "CREATE.AntiProton.-2.0.0",
    "CREATE.AntiNeutron.-1.0.0",
    "CREATE.Positron.0.0.0",
    "CREATE.AntiQuarkUp.1.0.0",
    "CREATE.AntiQuarkDown.2.0.0",
    "SCENE.ENDREGION"
  ].join("\n"));

  assert.equal(result.valid, true);
  assert.deepEqual(
    result.commands.filter(command => command.type === "create").map(command => command.characterId),
    ["anti-proton", "anti-neutron", "positron", "anti-quark-up", "anti-quark-down"]
  );
});

test("reconhece Neutrino e Anti-Neutrino", () => {
  const result = compileFGPA([
    "SCENE.REGION",
    "CREATE.Neutrino.-1.0.0",
    "CREATE.AntiNeutrino.1.0.0",
    'Neutrino.ASK: "Sou o Neutrino!", 1',
    'Anti-Neutrino.ASK: "Sou o Anti-Neutrino!", 1',
    "SCENE.ENDREGION"
  ].join("\n"));

  assert.equal(result.valid, true);
  assert.deepEqual(
    result.commands.filter(command => command.type === "create").map(command => command.characterId),
    ["neutrino", "anti-neutrino"]
  );
  assert.deepEqual(
    result.commands.filter(command => command.type === "ask").map(command => command.characterId),
    ["neutrino", "anti-neutrino"]
  );
});


test("reconhece os oito estados de cor dos glúons", () => {
  const names = ["GluonRedAntiGreen", "GluonRedAntiBlue", "GluonGreenAntiRed", "GluonGreenAntiBlue", "GluonBlueAntiRed", "GluonBlueAntiGreen", "GluonNeutral1", "GluonNeutral2"];
  const result = compileFGPA([
    "SCENE.REGION",
    ...names.map((name, index) => `CREATE.${name}.${index - 3}.0.0`),
    "SCENE.ENDREGION"
  ].join("\n"));

  assert.equal(result.valid, true);
  assert.deepEqual(
    result.commands.filter(command => command.type === "create").map(command => command.characterId),
    ["gluon-red-antigreen", "gluon-red-antiblue", "gluon-green-antired", "gluon-green-antiblue", "gluon-blue-antired", "gluon-blue-antigreen", "gluon-neutral-1", "gluon-neutral-2"]
  );
});

test("informa a linha de um personagem desconhecido", () => {
  const result = compileFGPA("CREATE.HiggsBoson.0.0.0");
  assert.equal(result.valid, false);
  assert.equal(result.errors[0].line, 1);
});

test("runtime interpola MOV de maneira determinística", () => {
  let capturedState = null;
  const renderer = {
    getHomePositions() {
      return {
        proton: [0, 0, 0],
        neutron: [1, 0, 0],
        electron: [-1, 0, 0],
        photon: [0, 1, 0]
      };
    },
    applyState(state) { capturedState = state; },
    render() {}
  };

  const compilation = compileFGPA([
    "CREATE.Proton.0.0.0",
    "Proton.MOV: 2.0.0.0"
  ].join("\n"));

  const runtime = new FGPAnimRuntime(renderer);
  runtime.load(compilation);
  runtime.renderAt(0.375);

  assert.deepEqual(capturedState.characters.proton.position, [1, 0, 0]);
  assert.equal(capturedState.characters.proton.visible, true);
});

test("runtime envia o texto de ASK ao renderizador durante a fala", () => {
  let capturedState = null;
  const renderer = {
    getHomePositions() {
      return { proton: [0, 0, 0], neutron: [1, 0, 0], electron: [-1, 0, 0], photon: [0, 1, 0] };
    },
    applyState(state) { capturedState = state; },
    render() {}
  };

  const runtime = new FGPAnimRuntime(renderer);
  runtime.load(compileFGPA([
    "CREATE.Proton.0.0.0",
    'Proton.ASK: "Teste de fala!", 2'
  ].join("\n")));
  runtime.renderAt(0.5);

  assert.deepEqual(capturedState.characters.proton.speech, { text: "Teste de fala!" });
  assert.equal(capturedState.characters.proton.visible, true);
});

test("runtime executa a saída e entrada lateral do replacement Esc", () => {
  let capturedState = null;
  const renderer = {
    getHomePositions() {
      return { proton: [0, 0, 0], neutron: [1, 0, 0], electron: [-1, 0, 0], photon: [0, 1, 0] };
    },
    applyState(state) { capturedState = state; },
    render() {}
  };

  const runtime = new FGPAnimRuntime(renderer);
  runtime.load(compileFGPA([
    "SCENE.REGION",
    "CREATE.Proton.0.0.0",
    "Proton.PAUSA: 1",
    "SCENE.ENDREGION",
    'SCENE.TRANSITION.Esc: "replacement"',
    "SCENE.REGION",
    "CREATE.Neutron.0.0.0",
    "Neutron.PAUSA: 1",
    "SCENE.ENDREGION"
  ].join("\n")));

  runtime.renderAt(1.2);
  assert.ok(capturedState.characters.proton.position[0] < 0);

  runtime.renderAt(1.6);
  assert.ok(capturedState.characters.neutron.position[0] > 0);

  runtime.renderAt(1.8);
  assert.ok(Math.abs(capturedState.characters.neutron.position[0]) < 0.001);
});

test("runtime executa a saída e entrada lateral do replacement Dir", () => {
  let capturedState = null;
  const renderer = {
    getHomePositions() {
      return { proton: [0, 0, 0], neutron: [1, 0, 0], electron: [-1, 0, 0], photon: [0, 1, 0] };
    },
    applyState(state) { capturedState = state; },
    render() {}
  };

  const runtime = new FGPAnimRuntime(renderer);
  runtime.load(compileFGPA([
    "SCENE.REGION",
    "CREATE.Proton.0.0.0",
    "Proton.PAUSA: 1",
    "SCENE.ENDREGION",
    'SCENE.TRANSITION.Dir: "replacement"',
    "SCENE.REGION",
    "CREATE.Neutron.0.0.0",
    "Neutron.PAUSA: 1",
    "SCENE.ENDREGION"
  ].join("\n")));

  runtime.renderAt(1.2);
  assert.ok(capturedState.characters.proton.position[0] > 0);
  assert.equal(capturedState.characters.proton.visible, true);

  runtime.renderAt(1.6);
  assert.ok(capturedState.characters.neutron.position[0] < 0);
  assert.equal(capturedState.characters.neutron.visible, true);
  assert.equal(capturedState.characters.proton.visible, false);

  runtime.renderAt(1.8);
  assert.ok(Math.abs(capturedState.characters.neutron.position[0]) < 0.001);
});


test("compila instâncias independentes do mesmo tipo de personagem", () => {
  const result = compileFGPA([
    "SCENE.REGION",
    "CREATE.Photon#1.-1.0.0",
    "CREATE.Photon#2.1.0.0",
    'Photon#1.ASK: "Fóton um!", 1',
    'Photon#2.ASK: "Fóton dois!", 1',
    "CREATE.QuarkUp#1.-1.0.0",
    "CREATE.QuarkUp#2.1.0.0",
    "CREATE.Neutrino#Novo.0.1.0",
    'Neutrino#Novo.ASK: "Cheguei!", 1',
    "SCENE.ENDREGION"
  ].join("\n"));

  assert.equal(result.valid, true);
  assert.deepEqual(
    result.commands.filter(command => command.type === "create").map(command => command.actorId),
    ["photon#1", "photon#2", "quark-up#1", "quark-up#2", "neutrino#Novo"]
  );
  assert.deepEqual(
    result.commands.filter(command => command.type === "ask").map(command => command.actorId),
    ["photon#1", "photon#2", "neutrino#Novo"]
  );
});

test("runtime mantém posições e falas independentes entre instâncias", () => {
  let capturedState = null;
  const renderer = {
    getHomePositions() { return { photon: [0, 0, 0] }; },
    applyState(state) { capturedState = state; },
    render() {}
  };
  const runtime = new FGPAnimRuntime(renderer);
  runtime.load(compileFGPA([
    "CREATE.Photon#1.-1.0.0",
    "CREATE.Photon#2.1.0.0",
    'Photon#1.ASK: "Primeiro!", 2',
    'Photon#2.ASK: "Segundo!", 2'
  ].join("\n")));
  runtime.renderAt(0.5);
  assert.deepEqual(capturedState.characters["photon#1"].position, [-1, 0, 0]);
  assert.deepEqual(capturedState.characters["photon#2"].position, [1, 0, 0]);
  assert.deepEqual(capturedState.characters["photon#1"].speech, { text: "Primeiro!" });
  assert.equal(capturedState.characters["photon#2"].speech, null);
});


test("compila os comandos programáveis de câmera e instâncias", () => {
  const result = compileFGPA([
    "CAMERA.POS: 0.0.10",
    "CAMERA.ROT: 0.0.0",
    "CAMERA.ANGLE: 50",
    "CREATE.Photon.0.0.0",
    "CREATE.Photon#2.2.0.0",
    "CAMERA.FOLLOW.Photon",
    "CAMERA.LOOKAT: Photon#2",
    "CAMERA.ZOOM: 6",
    "CAMERA.MOV: 0.2.8"
  ].join("\n"));
  assert.equal(result.valid, true, result.errors.map(issue => issue.message).join("\n"));
  assert.deepEqual(result.commands.find(command => command.type === "cameraPosition").vector, [0, 0, 10]);
  assert.deepEqual(result.commands.find(command => command.type === "cameraRotation").vector, [0, 0, 0]);
  assert.equal(result.commands.find(command => command.type === "cameraAngle").value, 50);
  assert.equal(result.commands.find(command => command.type === "cameraFollow").actorId, "photon");
  assert.equal(result.commands.find(command => command.type === "cameraLookAt").actorId, "photon#2");
  assert.equal(result.commands.find(command => command.type === "cameraZoom").value, 6);
  assert.deepEqual(result.commands.find(command => command.type === "cameraMove").vector, [0, 2, 8]);
});

test("runtime envia estado completo de câmera ao renderizador", () => {
  let capturedState = null;
  const renderer = {
    getHomePositions() { return { photon: [0, 0, 0] }; },
    applyState(state) { capturedState = state; },
    render() {}
  };
  const runtime = new FGPAnimRuntime(renderer);
  runtime.load(compileFGPA([
    "CAMERA.POS: 0.0.10",
    "CAMERA.ROT: 0.0.0",
    "CAMERA.ANGLE: 50",
    "CAMERA.FOLLOW.Photon",
    "CAMERA.LOOKAT: Photon",
    "CAMERA.ZOOM: 6",
    "CAMERA.MOV: 0.2.8"
  ].join("\n")));
  runtime.renderAt(0.75);
  assert.deepEqual(capturedState.cameraPosition, [0, 2, 8]);
  assert.deepEqual(capturedState.cameraRotation, [0, 0, 0]);
  assert.equal(capturedState.cameraAngle, 50);
  // CAMERA.MOV assume o controle da posição e encerra o FOLLOW ativo.
  assert.equal(capturedState.cameraFollow, null);
  assert.equal(capturedState.cameraLookAt, "photon");
  assert.equal(capturedState.cameraZoom, 6);
});


test("compila os novos comandos cinematográficos da câmera", () => {
  const result = compileFGPA([
    "CREATE.Photon.0.0.0",
    "CREATE.Photon#2.2.0.0",
    'CAMERA.TRANSITION: "smooth", 2',
    "CAMERA.DOLLY.IN: 3, 1.5",
    "CAMERA.DOLLY.OUT: 2, 1",
    "CAMERA.PAN: 25, 1",
    "CAMERA.TILT: -10, 1",
    "CAMERA.ORBIT: Photon, 180, 3",
    "CAMERA.FOCUS: Photon#2",
    "CAMERA.FOLLOW: Photon, 1.5",
    "CAMERA.FRAME: Photon, Photon#2, 1.5",
    "EFFECT.LATTERBOX.INIT: 18",
    "EFFECT.LATTERBOX.EXIT"
  ].join("\n"));
  assert.equal(result.valid, true, result.errors.map(issue => issue.message).join("\n"));
  assert.ok(result.commands.some(command => command.type === "cameraDolly" && command.distance === -3));
  assert.ok(result.commands.some(command => command.type === "cameraPan" && command.angle === 25));
  assert.ok(result.commands.some(command => command.type === "cameraTilt" && command.angle === -10));
  assert.ok(result.commands.some(command => command.type === "cameraOrbit" && command.actorId === "photon" && command.degrees === 180));
  assert.ok(result.commands.some(command => command.type === "cameraFocus" && command.actorId === "photon#2" && command.duration === 2));
  assert.ok(result.commands.some(command => command.type === "cameraFollowTimed" && command.actorId === "photon"));
  assert.ok(result.commands.some(command => command.type === "cameraFrame" && command.targets.join(",") === "photon,photon#2"));
  assert.ok(result.commands.some(command => command.type === "letterbox" && command.amount === 0.18));
});

test("rejeita letterbox fora do intervalo permitido", () => {
  const result = compileFGPA("EFFECT.LATTERBOX.INIT: 60");
  assert.equal(result.valid, false);
  assert.match(result.errors[0].message, /0 e 45/);
});

test("runtime envia os novos estados cinematográficos ao renderizador", () => {
  let state = null;
  const renderer = {
    getHomePositions() { return { photon: [0, 0, 0], "photon#2": [2, 0, 0] }; },
    applyState(next) { state = next; },
    render() {}
  };
  const runtime = new FGPAnimRuntime(renderer);
  const compiled = compileFGPA([
    "CREATE.Photon.0.0.0",
    "CREATE.Photon#2.2.0.0",
    "CAMERA.DOLLY.IN: 3, 1.5",
    "CAMERA.PAN: 25, 1",
    "CAMERA.TILT: -10, 1",
    "CAMERA.ORBIT: Photon, 180, 3",
    "CAMERA.FOCUS: Photon#2",
    "CAMERA.FOLLOW: Photon, 1.5",
    "CAMERA.FRAME: Photon, Photon#2, 1.5",
    "EFFECT.LATTERBOX.INIT: 18"
  ].join("\n"));
  assert.equal(compiled.valid, true, compiled.errors.map(issue => issue.message).join("\n"));
  runtime.load(compiled);
  runtime.renderAt(compiled.duration);
  // FRAME preserva a tomada anterior como origem da transição;
  // o dolly antigo é absorvido e os ângulos/modos ficam disponíveis durante a composição.
  assert.equal(state.cameraDolly, 0);
  assert.equal(state.cameraPan, 25);
  assert.equal(state.cameraTilt, -10);
  assert.equal(state.cameraOrbit, null);
  assert.equal(state.cameraFollow, "photon");
  assert.equal(state.cameraFrame.targets.length, 2);
  assert.equal(state.letterboxAmount, 0.18);
});


test("runtime limpa órbita e enquadramento ao trocar para foco individual", () => {
  let state = null;
  const renderer = {
    getHomePositions() { return { photon: [0, 0, 0], "photon#2": [2, 0, 0] }; },
    applyState(next) { state = next; },
    render() {}
  };
  const runtime = new FGPAnimRuntime(renderer);
  const compiled = compileFGPA([
    "CREATE.Photon.0.0.0",
    "CREATE.Photon#2.2.0.0",
    "CAMERA.ORBIT: Photon, 90, 1",
    "CAMERA.FRAME: Photon, Photon#2, 1",
    "CAMERA.FOCUS: Photon#2"
  ].join("\n"));

  assert.equal(compiled.valid, true, compiled.errors.map(issue => issue.message).join("\n"));
  runtime.load(compiled);
  runtime.renderAt(compiled.duration);

  assert.equal(state.cameraOrbit, null);
  assert.equal(state.cameraFrame, null);
  assert.equal(state.cameraFollow, null);
  assert.equal(state.cameraLookAt, "photon#2");
  assert.deepEqual(state.cameraFocusFromFrame, ["photon", "photon#2"]);
  assert.equal(state.cameraFocusDistance, null);
  assert.equal(state.cameraFocusBlend, 1);
});

test("runtime preserva dolly sobre o enquadramento e zera movimentos ao iniciar nova tomada", () => {
  let state = null;
  const renderer = {
    getHomePositions() { return { photon: [0, 0, 0], "photon#2": [2, 0, 0] }; },
    applyState(next) { state = next; },
    render() {}
  };
  const runtime = new FGPAnimRuntime(renderer);
  const compiled = compileFGPA([
    "CREATE.Photon.0.0.0",
    "CREATE.Photon#2.2.0.0",
    "CAMERA.FRAME: Photon, Photon#2, 1",
    "CAMERA.DOLLY.IN: 1, 1",
    "CAMERA.POS: 0.0.8"
  ].join("\n"));

  assert.equal(compiled.valid, true, compiled.errors.map(issue => issue.message).join("\n"));
  runtime.load(compiled);
  runtime.renderAt(compiled.duration);

  assert.equal(state.cameraFrame, null);
  assert.equal(state.cameraDolly, 0);
  assert.equal(state.cameraPan, 0);
  assert.equal(state.cameraTilt, 0);
  assert.equal(state.cameraZoom, null);
  assert.deepEqual(state.cameraPosition, [0, 0, 8]);
});


test("FOCUS troca o alvo sem reiniciar zoom, dolly ou movimentos de câmera", () => {
  let state = null;
  const renderer = {
    getHomePositions() { return { photon: [0, 0, 0], "photon#2": [2, 0, 0] }; },
    applyState(next) { state = next; },
    render() {}
  };
  const runtime = new FGPAnimRuntime(renderer);
  const compiled = compileFGPA([
    "CREATE.Photon.0.0.0",
    "CREATE.Photon#2.2.0.0",
    "CAMERA.ZOOM: 4",
    "CAMERA.DOLLY.IN: 1, 0.5",
    "CAMERA.PAN: 12, 0.5",
    "CAMERA.FOCUS: Photon",
    "CAMERA.FOCUS: Photon#2"
  ].join("\n"));

  assert.equal(compiled.valid, true, compiled.errors.map(issue => issue.message).join("\n"));
  runtime.load(compiled);
  runtime.renderAt(compiled.duration);

  assert.equal(state.cameraLookAt, "photon#2");
  assert.equal(state.cameraFocusFrom, "photon");
  assert.equal(state.cameraZoom, 4);
  assert.equal(state.cameraFocusDistance, null);
  assert.ok(state.cameraDolly < 0);
  assert.ok(state.cameraPan > 0);
});

test("LOOKAT e ORBIT herdam a referência da tomada anterior", () => {
  let state = null;
  const renderer = {
    getHomePositions() { return { photon: [0, 0, 0], "photon#2": [2, 0, 0] }; },
    applyState(next) { state = next; },
    render() {}
  };
  const runtime = new FGPAnimRuntime(renderer);
  const compiled = compileFGPA([
    "CREATE.Photon.0.0.0",
    "CREATE.Photon#2.2.0.0",
    "CAMERA.FOCUS: Photon",
    "CAMERA.LOOKAT: Photon#2",
    "CAMERA.ORBIT: Photon, 45, 1"
  ].join("\n"));

  assert.equal(compiled.valid, true, compiled.errors.map(issue => issue.message).join("\n"));
  runtime.load(compiled);
  runtime.renderAt(compiled.duration);

  assert.equal(state.cameraLookAt, "photon");
  assert.equal(state.cameraFocusFrom, "photon#2");
  assert.equal(state.cameraFocusBlend, 1);
  assert.equal(state.cameraOrbit.actorId, "photon");
});


test("FOLLOW temporizado parte da tomada atual em vez de saltar para a origem", () => {
  let state = null;
  const renderer = {
    getHomePositions() { return { photon: [0, 0, 0], "photon#2": [3, 0, 0] }; },
    applyState(next) { state = next; },
    render() {}
  };
  const runtime = new FGPAnimRuntime(renderer);
  const compiled = compileFGPA([
    "CREATE.Photon.0.0.0",
    "CREATE.Photon#2.3.0.0",
    "CAMERA.FOCUS: Photon",
    "CAMERA.FOLLOW: Photon#2, 1.5"
  ].join("\n"));

  assert.equal(compiled.valid, true, compiled.errors.map(issue => issue.message).join("\n"));
  runtime.load(compiled);
  runtime.renderAt(compiled.duration);

  assert.equal(state.cameraFollow, "photon#2");
  assert.equal(state.cameraFocusFrom, "photon");
  assert.equal(state.cameraFocusBlend, 1);
  assert.equal(state.cameraFollowBlend, 1);
});


test("primeiro FOCUS herda a posição neutra sem inventar distância de zoom", () => {
  let state = null;
  const renderer = {
    getHomePositions() { return { photon: [2, 0, 0] }; },
    applyState(next) { state = next; },
    render() {}
  };
  const runtime = new FGPAnimRuntime(renderer);
  const compiled = compileFGPA([
    "CREATE.Photon.2.0.0",
    "CAMERA.POS: 0.0.9",
    "CAMERA.FOCUS: Photon"
  ].join("\n"));
  assert.equal(compiled.valid, true, compiled.errors.map(issue => issue.message).join("\n"));
  runtime.load(compiled);
  runtime.renderAt(compiled.duration);
  assert.equal(state.cameraFocusFrom, "__origin__");
  assert.equal(state.cameraFocusDistance, null);
});


test("compila gradiente de fundo vertical, horizontal e diagonal", () => {
  for (const [line, direction] of [
    ['BKG.GRADIENT: "#abfff9", "#152238"', "vertical"],
    ['BKG.GRADIENT: "#fff2b2", "#e58b24", "horizontal"', "horizontal"],
    ['BKG.GRADIENT: "white", "navy", "diagonal"', "diagonal"]
  ]) {
    const result = compileFGPA(["SCENE.REGION", line, "SCENE.ENDREGION"].join("\n"));
    assert.equal(result.valid, true, result.errors.map(issue => issue.message).join("\n"));
    const command = result.commands.find(item => item.type === "backgroundGradient");
    assert.equal(command.gradient.direction, direction);
  }
});

test("BKG.COLOR posterior substitui o gradiente no estado do runtime", () => {
  let state = null;
  const renderer = {
    getHomePositions() { return {}; },
    applyState(next) { state = next; },
    render() {}
  };
  const runtime = new FGPAnimRuntime(renderer);
  const compiled = compileFGPA([
    "SCENE.REGION",
    'BKG.GRADIENT: "#abfff9", "#152238", "diagonal"',
    'BKG.COLOR: "#ffffff"',
    "SCENE.ENDREGION"
  ].join("\n"));
  assert.equal(compiled.valid, true, compiled.errors.map(issue => issue.message).join("\n"));
  runtime.load(compiled);
  runtime.renderAt(compiled.duration);
  assert.equal(state.background, "#ffffff");
  assert.equal(state.backgroundGradient, null);
});


test("FOCUS, LOOKAT e FOLLOW preservam a referência de distância criada por FRAME", () => {
  let state = null;
  const renderer = {
    getHomePositions() { return { photon: [0, 0, 0], "photon#2": [2, 0, 0] }; },
    applyState(next) { state = next; },
    render() {}
  };
  const runtime = new FGPAnimRuntime(renderer);
  const compiled = compileFGPA([
    "CREATE.Photon.0.0.0",
    "CREATE.Photon#2.2.0.0",
    "CAMERA.FRAME: Photon, Photon#2, 1",
    "CAMERA.FOCUS: Photon",
    "CAMERA.FOCUS: Photon#2",
    "CAMERA.LOOKAT: Photon",
    "CAMERA.FOLLOW: Photon#2, 1"
  ].join("\n"));
  assert.equal(compiled.valid, true, compiled.errors.map(issue => issue.message).join("\n"));
  runtime.load(compiled);
  runtime.renderAt(compiled.duration);
  assert.deepEqual(state.cameraFocusFromFrame, ["photon", "photon#2"]);
  assert.equal(state.cameraLookAt, null);
  assert.equal(state.cameraFollow, "photon#2");
});

test("exportação MP4 não impõe limite artificial de 90 segundos e prioriza streaming", () => {
  assert.equal(VIDEO_EXPORT_SETTINGS.maxDurationSeconds, null);
  assert.equal(VIDEO_EXPORT_SETTINGS.streamingPreferred, true);
  assert.equal(VIDEO_EXPORT_SETTINGS.fps, 30);
});


test("compila Master Flower como narrador virtual sem coordenadas", () => {
  const result = compileFGPA([
    "SCENE.REGION",
    "CREATE.MasterFlower",
    'MasterFlower.ASK: "Olá! Quem é você?", 2',
    "CREATE.Photon.0.0.0",
    'Photon.ASK: "Sou um fóton!", 1.5',
    'MasterFlower.PAUSA: 0.5',
    "SCENE.ENDREGION"
  ].join("\n"));

  assert.equal(result.valid, true, result.errors.map(issue => issue.message).join("\n"));
  assert.equal(result.commands.filter(command => command.type === "createNarrator").length, 1);
  const narratorAsk = result.commands.find(command => command.type === "ask" && command.narrator);
  assert.equal(narratorAsk.actorId, "master-flower");
  assert.equal(narratorAsk.speakerName, "Master Flower");
});

test("exige criar Master Flower antes da primeira fala e impede movimentos", () => {
  const missingCreate = compileFGPA('MasterFlower.ASK: "Olá!", 1');
  const movement = compileFGPA(["CREATE.MasterFlower", "MasterFlower.MOV: 1.0.0"].join("\n"));
  assert.equal(missingCreate.valid, false);
  assert.match(missingCreate.errors[0].message, /Crie o narrador antes/);
  assert.equal(movement.valid, false);
  assert.match(movement.errors[0].message, /narrador virtual/);
});

test("runtime exibe fala do Master Flower sem torná-lo visível ou renderizável", () => {
  let capturedState = null;
  const renderer = {
    getHomePositions() { return { photon: [0, 0, 0] }; },
    applyState(state) { capturedState = state; },
    render() {}
  };
  const runtime = new FGPAnimRuntime(renderer);
  runtime.load(compileFGPA([
    "SCENE.REGION",
    "CREATE.MasterFlower",
    'MasterFlower.ASK: "Bem-vindo ao universo!", 2',
    "SCENE.ENDREGION"
  ].join("\n")));
  runtime.renderAt(0.5);
  assert.equal(capturedState.characters["master-flower"].visible, false);
  assert.equal(capturedState.characters["master-flower"].narrator, true);
  assert.deepEqual(capturedState.characters["master-flower"].speech, { text: "Bem-vindo ao universo!" });
  assert.equal(capturedState.characters["master-flower"].speakerName, "Master Flower");
});


test("compila céu independente do chão e mantém aliases BKG", () => {
  const result = compileFGPA([
    "SCENE.REGION",
    'SKY.GRADIENT: "#abfff9", "#d97706", "diagonal"',
    'FLOOR.COLOR: "#d8c18a"',
    'BKG.COLOR: "#ffffff"',
    "SCENE.ENDREGION"
  ].join("\n"));
  assert.equal(result.valid, true, result.errors.map(issue => issue.message).join("\n"));
  assert.ok(result.commands.some(command => command.type === "backgroundGradient"));
  assert.ok(result.commands.some(command => command.type === "floorColor" && command.color === "#d8c18a"));
  assert.ok(result.commands.some(command => command.type === "background" && command.color === "#ffffff"));
});

test("MOV gera salto com squash e stretch determinísticos para partículas", () => {
  let state = null;
  const renderer = {
    getHomePositions() { return { proton: [0, 0, 0], photon: [1, 0, 0] }; },
    applyState(next) { state = next; },
    render() {}
  };
  const runtime = new FGPAnimRuntime(renderer);
  const compiled = compileFGPA([
    "SCENE.REGION",
    "CREATE.Proton.0.0.0",
    "Proton.MOV: 2.0.0.0",
    "CREATE.Photon.1.0.0",
    "Photon.MOV: 3.0.0.0",
    "SCENE.ENDREGION"
  ].join("\n"));
  assert.equal(compiled.valid, true, compiled.errors.map(issue => issue.message).join("\n"));
  runtime.load(compiled);
  runtime.renderAt(0.375);
  assert.ok(state.characters.proton.jumpHeight > 0.5);
  assert.ok(state.characters.proton.jumpScale[1] > 1);
  assert.equal(state.characters.photon.jumpHeight, undefined);
});


test("Photon e outras partículas saltam ao se deslocar e aterrissam na escala normal", () => {
  let state = null;
  const renderer = {
    getHomePositions() { return { proton: [0, 0, 0], photon: [1, 0, 0] }; },
    applyState(next) { state = next; },
    render() {}
  };
  const runtime = new FGPAnimRuntime(renderer);
  const compiled = compileFGPA([
    "SCENE.REGION",
    "CREATE.Proton.0.0.0",
    "Proton.MOV: 2.0.0.0",
    "CREATE.Photon.1.0.0",
    "Photon.MOV: 3.0.0.0",
    "SCENE.ENDREGION"
  ].join("\n"));
  assert.equal(compiled.valid, true, compiled.errors.map(issue => issue.message).join("\n"));
  runtime.load(compiled);
  runtime.renderAt(0.375);
  assert.ok(state.characters.proton.jumpHeight > 0.5);
  runtime.renderAt(0.75);
  assert.equal(state.characters.proton.jumpHeight, 0);
  assert.deepEqual(state.characters.proton.jumpScale, [1, 1, 1]);
  runtime.renderAt(1.125);
  assert.ok(state.characters.photon.jumpHeight > 0.5);
  assert.ok(state.characters.photon.jumpScale[1] > 1);
  runtime.renderAt(1.5);
  assert.equal(state.characters.photon.jumpHeight, 0);
  assert.deepEqual(state.characters.photon.jumpScale, [1, 1, 1]);
});


test("usa chão branco e enquadramento inicial elevado para mostrar o plano", () => {
  let state = null;
  const renderer = {
    getHomePositions() { return { photon: [0, 0, 0] }; },
    applyState(next) { state = next; },
    render() {}
  };
  const runtime = new FGPAnimRuntime(renderer);
  runtime.load(compileFGPA([
    "SCENE.REGION",
    "CREATE.Photon.0.0.0",
    "SCENE.ENDREGION"
  ].join("\\n")));
  runtime.renderAt(0);

  assert.equal(state.floorColor, "#ffffff");
  assert.deepEqual(state.cameraPosition, [0, 2.1, 8.5]);
  assert.equal(state.cameraAngle, 42);
});

test("renderizador cria sombra também para o fóton e não usa flutuação automática", () => {
  const rendererSource = readFileSync(new URL("../three-renderer.js", import.meta.url), "utf8");
  assert.match(rendererSource, /const DEFAULT_FLOOR_COLOR = "#ffffff"/);
  assert.match(rendererSource, /const isPhoton = model\.id === "photon"/);
  assert.match(rendererSource, /characterShadows\.set\(objectId, shadow\)/);
  assert.match(rendererSource, /object\.position\.set\(x, FLOOR_Y \+ radius \+ height \+ jumpHeight, z\)/);
  assert.doesNotMatch(rendererSource, /if \(model\.id !== "photon"\)\s*\{/);
});
