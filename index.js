import { characterModel as proton } from "./Assets/Characters/Proton/model.js";
import { characterModel as neutron } from "./Assets/Characters/Neutron/model.js";
import { characterModel as electron } from "./Assets/Characters/Electron/model.js";
import { characterModel as photon } from "./Assets/Characters/Photon/model.js";
import { characterModel as quarkUp } from "./Assets/Characters/QuarkUp/model.js";
import { characterModel as quarkDown } from "./Assets/Characters/QuarkDown/model.js";
import { characterModel as antiProton } from "./Assets/Characters/AntiProton/model.js";
import { characterModel as antiNeutron } from "./Assets/Characters/AntiNeutron/model.js";
import { characterModel as positron } from "./Assets/Characters/Positron/model.js";
import { characterModel as antiQuarkUp } from "./Assets/Characters/AntiQuarkUp/model.js";
import { characterModel as antiQuarkDown } from "./Assets/Characters/AntiQuarkDown/model.js";
import { characterModel as neutrino } from "./Assets/Characters/Neutrino/model.js";
import { characterModel as antiNeutrino } from "./Assets/Characters/AntiNeutrino/model.js";
import { characterModel as gluonRedAntiGreen } from "./Assets/Characters/GluonRedAntiGreen/model.js";
import { characterModel as gluonRedAntiBlue } from "./Assets/Characters/GluonRedAntiBlue/model.js";
import { characterModel as gluonGreenAntiRed } from "./Assets/Characters/GluonGreenAntiRed/model.js";
import { characterModel as gluonGreenAntiBlue } from "./Assets/Characters/GluonGreenAntiBlue/model.js";
import { characterModel as gluonBlueAntiRed } from "./Assets/Characters/GluonBlueAntiRed/model.js";
import { characterModel as gluonBlueAntiGreen } from "./Assets/Characters/GluonBlueAntiGreen/model.js";
import { characterModel as gluonNeutral1 } from "./Assets/Characters/GluonNeutral1/model.js";
import { characterModel as gluonNeutral2 } from "./Assets/Characters/GluonNeutral2/model.js";
import { compileFGPA } from "./fgp-anim-parser.js";
import { FGPAnimRuntime } from "./fgp-anim-runtime.js";
import { exportAnimationToMp4 } from "./video-exporter.js";

export const CHARACTERS = Object.freeze([proton, neutron, electron, photon, quarkUp, quarkDown, antiProton, antiNeutron, positron, antiQuarkUp, antiQuarkDown, neutrino, antiNeutrino, gluonRedAntiGreen, gluonRedAntiBlue, gluonGreenAntiRed, gluonGreenAntiBlue, gluonBlueAntiRed, gluonBlueAntiGreen, gluonNeutral1, gluonNeutral2]);

const editor = document.getElementById("codeEditor");
const lineNumbers = document.getElementById("lineNumbers");
const charCount = document.getElementById("charCount");
const lineInfo = document.getElementById("lineInfo");
const fileInput = document.getElementById("fileInput");
const fileName = document.getElementById("fileName");
const statusMessage = document.getElementById("statusMessage");
const sceneState = document.getElementById("sceneState");
const engineStatus = document.getElementById("engineStatus");
const viewport = document.getElementById("viewport");
const sceneFrame = document.getElementById("sceneFrame");
const diagnostics = document.getElementById("diagnostics");
const timelineTrack = document.getElementById("timelineTrack");
const trackFill = document.getElementById("trackFill");
const playhead = document.getElementById("playhead");
const timeLabel = document.getElementById("timeLabel");
const playButton = document.getElementById("playBtn");
const mp4Button = document.getElementById("mp4Btn");

let selectedRatio = "16:9";
let rendererAPI = null;
let runtime = null;
let compilation = null;
let isPlaying = false;
let animationFrame = 0;
let playbackStart = 0;
let currentTime = 0;
let totalDuration = 0;
let currentProjectName = "untitled";

function formatTime(seconds) {
  const safe = Math.max(0, Number(seconds) || 0);
  const minutes = Math.floor(safe / 60);
  const wholeSeconds = Math.floor(safe % 60);
  return String(minutes).padStart(2, "0") + ":" + String(wholeSeconds).padStart(2, "0");
}

function fitSceneFrame() {
  const availableWidth = Math.max(1, viewport.clientWidth - 24);
  const availableHeight = Math.max(1, viewport.clientHeight - 24);
  const ratio = selectedRatio === "16:9" ? 16 / 9 : 9 / 16;
  let width = availableWidth;
  let height = width / ratio;
  if (height > availableHeight) {
    height = availableHeight;
    width = height * ratio;
  }
  sceneFrame.style.width = Math.floor(width) + "px";
  sceneFrame.style.height = Math.floor(height) + "px";
}

function setRatio(ratio) {
  selectedRatio = ratio;
  document.querySelectorAll(".ratio-btn").forEach(button => {
    const active = button.dataset.ratio === ratio;
    button.classList.toggle("active", active);
    button.setAttribute("aria-pressed", String(active));
  });
  fitSceneFrame();
  statusMessage.textContent = "Proporção da cena: " + ratio;
  if (runtime && compilation) runtime.renderAt(currentTime);
}

document.getElementById("ratio169").addEventListener("click", () => setRatio("16:9"));
document.getElementById("ratio916").addEventListener("click", () => setRatio("9:16"));
window.addEventListener("resize", fitSceneFrame);

function updateEditorInfo() {
  const lines = editor.value.split("\n").length;
  lineNumbers.textContent = Array.from({ length: lines }, (_, index) => index + 1).join("\n");
  charCount.textContent = editor.value.length + " caracteres";
  const before = editor.value.slice(0, editor.selectionStart);
  const rows = before.split("\n");
  lineInfo.textContent = "Ln " + rows.length + ", Col " + (rows[rows.length - 1].length + 1);
}
editor.addEventListener("input", updateEditorInfo);
editor.addEventListener("click", updateEditorInfo);
editor.addEventListener("keyup", updateEditorInfo);
editor.addEventListener("scroll", () => { lineNumbers.scrollTop = editor.scrollTop; });

editor.addEventListener("keydown", event => {
  if (event.key === "Tab") {
    event.preventDefault();
    const start = editor.selectionStart;
    const end = editor.selectionEnd;
    editor.setRangeText("  ", start, end, "end");
    updateEditorInfo();
  }

  if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
    event.preventDefault();
    executeScript();
  }
});

function appendDiagnostic(line, message, severity) {
  const row = document.createElement("div");
  row.className = "diagnostic-line " + severity;

  const location = document.createElement("span");
  location.className = "diagnostic-code";
  location.textContent = line ? "LINHA " + line : "FGP ANIM";

  const text = document.createElement("span");
  text.textContent = message;

  row.append(location, text);
  diagnostics.appendChild(row);
}

function showCompilation(result) {
  diagnostics.replaceChildren();
  const allIssues = [
    ...result.errors.map(issue => ({ ...issue, severity: "error" })),
    ...result.warnings.map(issue => ({ ...issue, severity: "warning" }))
  ];

  if (allIssues.length === 0) {
    appendDiagnostic(0, result.commands.length + " comando(s) reconhecido(s). Sintaxe válida.", "success");
  } else {
    for (const issue of allIssues) appendDiagnostic(issue.line, issue.message, issue.severity);
  }

  if (result.valid) {
    statusMessage.textContent = "Sintaxe válida · " + result.commands.length + " comando(s) · " + formatTime(result.duration);
    sceneState.textContent = "● SINTAXE FGP ANIM VÁLIDA";
  } else {
    statusMessage.textContent = result.errors.length + " erro(s) de sintaxe encontrado(s).";
    sceneState.textContent = "● SCRIPT COM ERROS";
  }
}

function validateCurrentScript() {
  compilation = compileFGPA(editor.value);
  showCompilation(compilation);
  return compilation;
}

document.getElementById("validateBtn").addEventListener("click", validateCurrentScript);

function updateTimeline(time, duration = totalDuration) {
  currentTime = Math.max(0, time || 0);
  totalDuration = Math.max(0, duration || 0);
  const progress = totalDuration > 0 ? Math.min(100, (currentTime / totalDuration) * 100) : 0;
  trackFill.style.width = progress + "%";
  playhead.style.left = progress + "%";
  timeLabel.textContent = formatTime(currentTime) + " / " + formatTime(totalDuration);
  timelineTrack.setAttribute("aria-valuemax", String(Math.round(totalDuration * 100) / 100));
  timelineTrack.setAttribute("aria-valuenow", String(Math.round(currentTime * 100) / 100));
}

function stopPlayback() {
  isPlaying = false;
  if (animationFrame) cancelAnimationFrame(animationFrame);
  animationFrame = 0;
}

function playbackTick(now) {
  if (!isPlaying || !runtime) return;
  const elapsed = (now - playbackStart) / 1000;
  const time = Math.min(elapsed, totalDuration);
  runtime.renderAt(time);
  updateTimeline(time);

  if (time >= totalDuration) {
    stopPlayback();
    sceneState.textContent = "● ANIMAÇÃO CONCLUÍDA";
    statusMessage.textContent = "Reprodução concluída · " + formatTime(totalDuration);
    playButton.textContent = "▶";
    return;
  }

  animationFrame = requestAnimationFrame(playbackTick);
}

async function executeScript() {
  stopPlayback();
  const result = validateCurrentScript();
  if (!result.valid) return;
  if (result.commands.length === 0) {
    statusMessage.textContent = "O script está vazio.";
    return;
  }

  try {
    const readyRenderer = await rendererReady;
    if (!readyRenderer || !runtime) throw new Error("O renderizador 3D não está disponível.");

    runtime.load(result);
    totalDuration = runtime.getDuration();
    updateTimeline(0, totalDuration);

    if (totalDuration <= 0) {
      runtime.renderAt(0);
      sceneState.textContent = "● CENA ESTÁTICA RENDERIZADA";
      statusMessage.textContent = "Script executado. Não há comandos com duração temporal.";
      playButton.textContent = "▶";
      return;
    }

    isPlaying = true;
    playbackStart = performance.now();
    playButton.textContent = "Ⅱ";
    sceneState.textContent = "● ANIMAÇÃO EM EXECUÇÃO";
    statusMessage.textContent = "Executando FGP Anim...";
    animationFrame = requestAnimationFrame(playbackTick);
  } catch (error) {
    console.error(error);
    sceneState.textContent = "● FALHA NA EXECUÇÃO";
    statusMessage.textContent = error.message || "Não foi possível executar o script.";
  }
}

playButton.addEventListener("click", executeScript);

document.getElementById("stopBtn").addEventListener("click", () => {
  stopPlayback();
  if (runtime && compilation?.valid) runtime.renderAt(0);
  updateTimeline(0, totalDuration);
  playButton.textContent = "▶";
  sceneState.textContent = "● REPRODUÇÃO PARADA";
  statusMessage.textContent = "Reprodução parada e retornada ao início.";
});

document.getElementById("toStartBtn").addEventListener("click", () => {
  stopPlayback();
  if (runtime && compilation?.valid) runtime.renderAt(0);
  updateTimeline(0, totalDuration);
  playButton.textContent = "▶";
  sceneState.textContent = "● INÍCIO DA TIMELINE";
});

document.getElementById("toEndBtn").addEventListener("click", () => {
  stopPlayback();
  if (runtime && compilation?.valid) runtime.renderAt(totalDuration);
  updateTimeline(totalDuration, totalDuration);
  playButton.textContent = "▶";
  sceneState.textContent = "● FIM DA TIMELINE";
});

function seekFromPointer(event) {
  if (!runtime || !compilation?.valid || totalDuration <= 0) return;
  const rect = timelineTrack.getBoundingClientRect();
  const ratio = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
  const nextTime = ratio * totalDuration;
  if (isPlaying) playbackStart = performance.now() - nextTime * 1000;
  runtime.renderAt(nextTime);
  updateTimeline(nextTime, totalDuration);
}
timelineTrack.addEventListener("pointerdown", seekFromPointer);
timelineTrack.addEventListener("keydown", event => {
  if (!runtime || !compilation?.valid || totalDuration <= 0) return;
  const step = event.shiftKey ? 1 : 0.1;
  if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
    event.preventDefault();
    const delta = event.key === "ArrowRight" ? step : -step;
    const nextTime = Math.max(0, Math.min(totalDuration, currentTime + delta));
    if (isPlaying) playbackStart = performance.now() - nextTime * 1000;
    runtime.renderAt(nextTime);
    updateTimeline(nextTime, totalDuration);
  }
});

document.getElementById("importBtn").addEventListener("click", () => fileInput.click());
fileInput.addEventListener("change", async () => {
  const file = fileInput.files?.[0];
  if (!file) return;

  try {
    const contents = await file.text();
    let script = contents;
    try {
      const project = JSON.parse(contents);
      if (typeof project.script === "string") script = project.script;
    } catch (_) {
      // O formato de texto puro também é aceito durante o desenvolvimento.
    }

    stopPlayback();
    editor.value = script;
    currentProjectName = file.name.replace(/\.fgpa$/i, "") || "untitled";
    fileName.textContent = file.name;
    updateEditorInfo();
    diagnostics.replaceChildren();
    appendDiagnostic(0, "Arquivo carregado. Clique em Validar ou Executar.", "success");
    statusMessage.textContent = "Script importado: " + file.name;
    sceneState.textContent = "● SCRIPT CARREGADO";
  } catch (error) {
    statusMessage.textContent = "Não foi possível importar o arquivo: " + (error.message || "erro desconhecido");
  } finally {
    fileInput.value = "";
  }
});

document.getElementById("saveBtn").addEventListener("click", () => {
  const project = {
    format: "FGPA",
    formatVersion: "1.1",
    engine: "TLOA ATOM ANIMATIONS",
    script: editor.value
  };
  const blob = new Blob([JSON.stringify(project, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = (currentProjectName || "untitled") + ".fgpa";
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  statusMessage.textContent = "Projeto .FGPA exportado.";
});

document.getElementById("clearBtn").addEventListener("click", () => {
  if (editor.value && !confirm("Deseja limpar todo o código?")) return;
  stopPlayback();
  editor.value = "";
  currentProjectName = "untitled";
  fileName.textContent = "untitled.fgpa";
  compilation = null;
  totalDuration = 0;
  updateEditorInfo();
  updateTimeline(0, 0);
  diagnostics.replaceChildren();
  appendDiagnostic(0, "Editor limpo.", "success");
  statusMessage.textContent = "Editor limpo.";
  sceneState.textContent = "● AGUARDANDO SCRIPT";
});

document.getElementById("exampleBtn").addEventListener("click", () => {
  stopPlayback();
  currentProjectName = "tloa-example";
  fileName.textContent = "tloa-example.fgpa";
  editor.value = [
    "// Exemplo FGP Anim: ASK e transição replacement",
    "SCENE.REGION",
    "BKG.COLOR: \"#070b12\"",
    "CREATE.Proton.-1.0.0",
    "CREATE.Neutron.1.0.0",
    "Proton.TOLOOK: Neutron",
    "CAMERA.FOLLOW.Proton.POS.ANGLE:",
    'Proton.ASK: "Olá, Nêutron!", 2',
    "Proton.PAUSA: 0.5",
    "Neutron.MOV: 1.8.0.0",
    "EFFECT.LATTERBOX.INIT",
    'Neutron.ASK: "Estou chegando!", 1.5',
    "EFFECT.CAMERASHAKE.INIT",
    "Proton.PAUSA: 0.5",
    "EFFECT.CAMERASHAKE.EXIT",
    "EFFECT.LATTERBOX.EXIT",
    "SCENE.ENDREGION",
    'SCENE.TRANSITION.Dir: "replacement"',
    "SCENE.REGION",
    "BKG.COLOR: \"#182235\"",
    "CREATE.Electron.0.0.0",
    'Electron.ASK: "Cheguei pela esquerda!", 2',
    "SCENE.ENDREGION"
  ].join("\n");
  updateEditorInfo();
  validateCurrentScript();
});

mp4Button.addEventListener("click", async () => {
  stopPlayback();
  const result = validateCurrentScript();
  if (!result.valid || result.commands.length === 0) {
    statusMessage.textContent = "Corrija os erros e carregue um script antes de exportar.";
    return;
  }

  mp4Button.disabled = true;
  const originalLabel = mp4Button.textContent;
  mp4Button.textContent = "◌ Preparando...";
  sceneState.textContent = "● PREPARANDO EXPORTAÇÃO MP4";

  // O seletor é aberto diretamente no gesto do clique, antes de qualquer await.
  let writableStreamPromise = null;
  if (typeof window.showSaveFilePicker === "function") {
    try {
      writableStreamPromise = window.showSaveFilePicker({
        suggestedName: (currentProjectName || "untitled") + ".mp4",
        types: [{ description: "Vídeo MP4", accept: { "video/mp4": [".mp4"] } }]
      }).then(handle => handle.createWritable());
    } catch (pickerError) {
      console.warn("Seletor de arquivo indisponível; será usada exportação em memória.", pickerError);
    }
  }

  try {
    const readyRenderer = await rendererReady;
    if (!readyRenderer || !runtime) throw new Error("O renderizador 3D não está disponível.");

    const writableStream = writableStreamPromise ? await writableStreamPromise : null;
    runtime.load(result);
    const videoDuration = Math.max(1, runtime.getDuration());
    if (!writableStream) {
      statusMessage.textContent = "Exportação em memória: vídeos longos podem consumir bastante RAM neste navegador.";
    }

    const blob = await exportAnimationToMp4({
      canvas: readyRenderer.getCanvas(),
      duration: videoDuration,
      renderAt: time => runtime.renderAt(time),
      setOutputSize: (width, height) => readyRenderer.setOutputSize(width, height),
      restoreOutputSize: () => readyRenderer.restoreOutputSize(),
      ratio: selectedRatio,
      writableStream,
      onProgress: (completed, total) => {
        const percent = Math.floor((completed / total) * 100);
        mp4Button.textContent = "◌ " + percent + "%";
        statusMessage.textContent = "Renderizando MP4 · " + percent + "%";
      }
    });

    if (blob) {
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = currentProjectName + ".mp4";
      anchor.click();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
    }

    sceneState.textContent = "● MP4 EXPORTADO";
    statusMessage.textContent = "Exportação MP4 concluída · " + selectedRatio + " · 30 FPS.";
  } catch (error) {
    if (error?.name === "AbortError") {
      sceneState.textContent = "● EXPORTAÇÃO CANCELADA";
      statusMessage.textContent = "Exportação cancelada pelo usuário.";
    } else {
      console.error("Falha na exportação MP4:", error);
      sceneState.textContent = "● FALHA NA EXPORTAÇÃO MP4";
      statusMessage.textContent = error.message || "Não foi possível exportar MP4 neste navegador.";
    }
  } finally {
    if (runtime && compilation?.valid) runtime.renderAt(0);
    updateTimeline(0, totalDuration);
    mp4Button.disabled = false;
    mp4Button.textContent = originalLabel;
  }
});

document.getElementById("fullscreenBtn").addEventListener("click", () => {
  if (!document.fullscreenElement) viewport.requestFullscreen?.();
  else document.exitFullscreen?.();
});
document.addEventListener("fullscreenchange", fitSceneFrame);

const rendererReady = import("./three-renderer.js").then(({ rendererAPI: api }) => {
  rendererAPI = api;
  runtime = new FGPAnimRuntime(rendererAPI);
  engineStatus.textContent = "● ENGINE ONLINE";
  sceneState.textContent = "● RENDERIZADOR 3D ATIVO · 21 PERSONAGENS";
  statusMessage.textContent = "Engine pronta · câmera controlada pelo roteiro FGPA.";
  return rendererAPI;
}).catch(error => {
  console.error("Falha ao iniciar o Live Action 3D:", error);
  engineStatus.textContent = "● ERRO NO RENDERIZADOR";
  sceneState.textContent = "● ERRO AO INICIAR O RENDERIZADOR 3D";
  statusMessage.textContent = "Verifique o suporte WebGL e a conexão com a CDN.";
  return null;
});

fitSceneFrame();
updateEditorInfo();
updateTimeline(0, 0);
