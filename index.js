import { characterModel as proton } from "./Assets/Characters/Proton/model.js";
import { characterModel as neutron } from "./Assets/Characters/Neutron/model.js";
import { characterModel as electron } from "./Assets/Characters/Electron/model.js";
import { characterModel as photon } from "./Assets/Characters/Photon/model.js";

// Catálogo interno de modelos provisórios da TLOA.
export const CHARACTERS = Object.freeze([proton, neutron, electron, photon]);

const editor = document.getElementById('codeEditor');
  const lineNumbers = document.getElementById('lineNumbers');
  const charCount = document.getElementById('charCount');
  const lineInfo = document.getElementById('lineInfo');
  const fileInput = document.getElementById('fileInput');
  const fileName = document.getElementById('fileName');
  const statusMessage = document.getElementById('statusMessage');
  const sceneState = document.getElementById('sceneState');
  const viewport = document.getElementById('viewport');
  const sceneFrame = document.getElementById('sceneFrame');
  let selectedRatio = "16:9";

  function fitSceneFrame() {
    const availableWidth = Math.max(0, viewport.clientWidth - 24);
    const availableHeight = Math.max(0, viewport.clientHeight - 24);
    const ratio = selectedRatio === "16:9" ? 16 / 9 : 9 / 16;
    let width = availableWidth;
    let height = width / ratio;
    if (height > availableHeight) { height = availableHeight; width = height * ratio; }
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
  }
  document.getElementById("ratio169").addEventListener("click", () => setRatio("16:9"));
  document.getElementById("ratio916").addEventListener("click", () => setRatio("9:16"));
  window.addEventListener("resize", fitSceneFrame);

  function updateEditorInfo() {
    const lines = editor.value.split('\n').length;
    lineNumbers.textContent = Array.from({length: lines}, (_, i) => i + 1).join('\n');
    charCount.textContent = editor.value.length + ' caracteres';
    const before = editor.value.slice(0, editor.selectionStart);
    const rows = before.split('\n');
    lineInfo.textContent = 'Ln ' + rows.length + ', Col ' + (rows[rows.length - 1].length + 1);
  }
  editor.addEventListener('input', updateEditorInfo);
  editor.addEventListener('click', updateEditorInfo);
  editor.addEventListener('keyup', updateEditorInfo);
  editor.addEventListener('scroll', () => { lineNumbers.scrollTop = editor.scrollTop; });

  editor.addEventListener('keydown', event => {
    if (event.key === 'Tab') {
      event.preventDefault();
      const start = editor.selectionStart, end = editor.selectionEnd;
      editor.setRangeText('  ', start, end, 'end');
      updateEditorInfo();
    }
  });

  document.getElementById('importBtn').addEventListener('click', () => fileInput.click());
  fileInput.addEventListener('change', async () => {
    const file = fileInput.files[0];
    if (!file) return;
    try {
      const text = await file.text();
      // .fgpa stores a portable project document; plain text is also accepted for early drafts.
      let script = text;
      try {
        const project = JSON.parse(text);
        if (project.format === 'FGPA' && typeof project.script === 'string') script = project.script;
        else if (typeof project.script === 'string') script = project.script;
      } catch (_) {}
      editor.value = script;
      fileName.textContent = file.name;
      updateEditorInfo();
      statusMessage.textContent = 'Script importado: ' + file.name;
      sceneState.textContent = '● SCRIPT CARREGADO · AGUARDANDO RENDER';
    } catch (error) {
      statusMessage.textContent = 'Não foi possível importar o arquivo.';
    }
    fileInput.value = '';
  });

  document.getElementById('saveBtn').addEventListener('click', () => {
    const project = {
      format: 'FGPA',
      formatVersion: '1.0',
      engine: 'TLOA ATOM ANIMATIONS',
      script: editor.value
    };
    const blob = new Blob([JSON.stringify(project, null, 2)], {type: 'application/json'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = (fileName.textContent.replace(/\.fgpa$/i, '') || 'untitled') + '.fgpa';
    a.click();
    URL.revokeObjectURL(url);
    statusMessage.textContent = 'Projeto .FGPA exportado';
  });

  document.getElementById('clearBtn').addEventListener('click', () => {
    if (!editor.value || confirm('Deseja limpar todo o código?')) {
      editor.value = ''; fileName.textContent = 'untitled.fgpa'; updateEditorInfo();
      statusMessage.textContent = 'Editor limpo';
    }
  });

  document.getElementById('exampleBtn').addEventListener('click', () => {
    editor.value = '// TLOA ATOM ANIMATIONS\n// Exemplo provisório — a sintaxe será definida depois.\n';
    updateEditorInfo(); statusMessage.textContent = 'Exemplo provisório carregado';
  });

  document.getElementById('mp4Btn').addEventListener('click', () => {
    statusMessage.textContent = 'Exportação MP4 aguardando implementação do renderizador 3D.';
    sceneState.textContent = '● RENDERIZADOR 3D EM DESENVOLVIMENTO';
    alert('A interface de exportação está preparada. O renderizador 3D e a geração MP4 serão implementados na próxima etapa.');
  });

  document.getElementById('playBtn').addEventListener('click', () => {
    statusMessage.textContent = 'Playback aguardando implementação da linguagem FGP Anim.';
    sceneState.textContent = '● AGUARDANDO INTERPRETADOR';
  });
  document.getElementById('stopBtn').addEventListener('click', () => {
    statusMessage.textContent = 'Reprodução parada';
    sceneState.textContent = '● PAUSADO';
  });
  document.getElementById('toStartBtn').addEventListener('click', () => {
    document.getElementById('trackFill').style.width = '0%';
    document.getElementById('playhead').style.left = '0%';
    document.getElementById('timeLabel').textContent = '00:00 / 00:00';
  });
  document.getElementById('toEndBtn').addEventListener('click', () => {
    statusMessage.textContent = 'Fim da timeline — duração será definida pelo interpretador.';
  });
  document.getElementById('fullscreenBtn').addEventListener('click', () => {
    if (!document.fullscreenElement) viewport.requestFullscreen?.();
    else document.exitFullscreen?.();
  });
  document.addEventListener("fullscreenchange", fitSceneFrame);
  fitSceneFrame();
  updateEditorInfo();

// A interface informa o estado real do catálogo sem fingir que o renderizador 3D já existe.
sceneState.textContent = "● 4 MODELOS CADASTRADOS · RENDERIZADOR EM DESENVOLVIMENTO";
statusMessage.textContent = "4 personagens internos carregados · viewport 3D em desenvolvimento";


// Inicializa o renderizador depois que o catálogo de personagens estiver disponível.
import("./three-renderer.js").catch(error => {
  console.error("Falha ao iniciar o Live Action 3D:", error);
  sceneState.textContent = "● ERRO AO INICIAR O RENDERIZADOR 3D";
  statusMessage.textContent = "Verifique o suporte WebGL e a conexão com o CDN do Three.js.";
});
