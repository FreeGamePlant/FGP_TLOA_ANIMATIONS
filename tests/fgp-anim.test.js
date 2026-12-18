import test from "node:test";
import assert from "node:assert/strict";
import { compileFGPA } from "../fgp-anim-parser.js";
import { FGPAnimRuntime } from "../fgp-anim-runtime.js";

test("compila um roteiro com personagens, fala, pausa, movimento e efeitos", () => {
  const source = [
    "SCENE.REGION",
    'BKG.COLOR: "#070b12"',
    "CREATE.Proton.-1.0.0",
    "CREATE.Nêutron.1.0.0",
    "Proton.TOLOOK: Nêutron",
    "CAMERA.FOLLOW.Proton.POS.ANGLE:",
    "Proton.ASKING: 2",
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
  assert.ok(result.commands.some(command => command.type === "asking"));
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

test("bloqueia replacement enquanto a direção não estiver definida", () => {
  const result = compileFGPA([
    'SCENE.TRANSITION: "replacement"',
    "SCENE.REGION",
    "CREATE.Proton.0.0.0",
    "SCENE.ENDREGION"
  ].join("\n"));

  assert.equal(result.valid, false);
  assert.match(result.errors[0].message, /Dir\/Esc/);
});

test("informa a linha de um personagem desconhecido", () => {
  const result = compileFGPA("CREATE.Neutrino.0.0.0");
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
