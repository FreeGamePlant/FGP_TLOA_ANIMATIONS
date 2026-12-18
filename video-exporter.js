const MEDIABUNNY_URL = "https://cdn.jsdelivr.net/npm/mediabunny@1.66.8/+esm";
const FPS = 30;
const MAX_EXPORT_SECONDS = 90;

export async function exportAnimationToMp4({
  canvas,
  duration,
  renderAt,
  setOutputSize,
  restoreOutputSize,
  ratio = "16:9",
  onProgress = () => {}
}) {
  if (!canvas || typeof renderAt !== "function") {
    throw new Error("O canvas ou a função de renderização não está disponível.");
  }
  if (typeof VideoEncoder === "undefined") {
    throw new Error("Este navegador não oferece WebCodecs para codificar MP4.");
  }

  const safeDuration = Math.max(1, Number(duration) || 0);
  if (safeDuration > MAX_EXPORT_SECONDS) {
    throw new Error("A versão atual limita cada exportação a 90 segundos.");
  }

  const width = ratio === "9:16" ? 1080 : 1920;
  const height = ratio === "9:16" ? 1920 : 1080;
  const totalFrames = Math.ceil(safeDuration * FPS);
  const frameDuration = 1 / FPS;

  onProgress(0, totalFrames);

  const media = await import(MEDIABUNNY_URL);
  const target = new media.BufferTarget();
  const output = new media.Output({
    format: new media.Mp4OutputFormat({ fastStart: "in-memory" }),
    target
  });
  const videoSource = new media.CanvasSource(canvas, {
    codec: "avc",
    quality: new media.Quality("high"),
    latencyMode: "quality"
  });

  output.addVideoTrack(videoSource);
  let outputStarted = false;

  try {
    setOutputSize(width, height);
    await output.start();
    outputStarted = true;

    for (let frame = 0; frame < totalFrames; frame += 1) {
      const timestamp = frame / FPS;
      renderAt(Math.min(timestamp, safeDuration));
      await videoSource.add(timestamp, frameDuration);
      if (frame % 3 === 0 || frame === totalFrames - 1) {
        onProgress(frame + 1, totalFrames);
      }
    }

    await output.finalize();
    const buffer = target.buffer;
    if (!buffer) throw new Error("O renderizador não retornou um arquivo MP4.");
    return new Blob([buffer], { type: "video/mp4" });
  } catch (error) {
    if (outputStarted) {
      try { await output.cancel(); } catch (_) {}
    }
    throw error;
  } finally {
    try { videoSource.close(); } catch (_) {}
    restoreOutputSize();
  }
}

export const VIDEO_EXPORT_SETTINGS = Object.freeze({
  fps: FPS,
  maxDurationSeconds: MAX_EXPORT_SECONDS,
  landscape: Object.freeze({ width: 1920, height: 1080 }),
  portrait: Object.freeze({ width: 1080, height: 1920 })
});
