const MEDIABUNNY_URL = "https://cdn.jsdelivr.net/npm/mediabunny@1.66.8/+esm";
const FPS = 30;

export async function exportAnimationToMp4({
  canvas,
  duration,
  renderAt,
  setOutputSize,
  restoreOutputSize,
  ratio = "16:9",
  onProgress = () => {},
  writableStream = null
}) {
  if (!canvas || typeof renderAt !== "function") {
    throw new Error("O canvas ou a função de renderização não está disponível.");
  }
  if (typeof VideoEncoder === "undefined") {
    throw new Error("Este navegador não oferece WebCodecs para codificar MP4.");
  }

  const requestedDuration = Number(duration);
  if (!Number.isFinite(requestedDuration) || requestedDuration <= 0) {
    throw new Error("A duração da animação precisa ser um número finito maior que zero.");
  }
  const safeDuration = Math.max(1, requestedDuration);

  const width = ratio === "9:16" ? 1080 : 1920;
  const height = ratio === "9:16" ? 1920 : 1080;
  const totalFrames = Math.ceil(safeDuration * FPS);
  if (!Number.isSafeInteger(totalFrames) || totalFrames <= 0) {
    throw new Error("A duração informada é grande demais para calcular os quadros com segurança.");
  }
  const frameDuration = 1 / FPS;

  onProgress(0, totalFrames);

  const media = await import(MEDIABUNNY_URL);
  const target = writableStream
    ? new media.StreamTarget(writableStream, { chunked: true })
    : new media.BufferTarget();
  const output = new media.Output({
    // Fragmented MP4 permite escrita progressiva sem manter o vídeo inteiro na RAM.
    format: new media.Mp4OutputFormat({ fastStart: writableStream ? "fragmented" : "in-memory" }),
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
    if (writableStream) return null;
    const buffer = target.buffer;
    if (!buffer) throw new Error("O renderizador não retornou um arquivo MP4.");
    return new Blob([buffer], { type: "video/mp4" });
  } catch (error) {
    if (outputStarted) {
      try { await output.cancel(); } catch (_) {}
    } else if (writableStream) {
      try { await writableStream.abort(error); } catch (_) {}
    }
    throw error;
  } finally {
    try { videoSource.close(); } catch (_) {}
    restoreOutputSize();
  }
}

export const VIDEO_EXPORT_SETTINGS = Object.freeze({
  fps: FPS,
  maxDurationSeconds: null,
  streamingPreferred: true,
  landscape: Object.freeze({ width: 1920, height: 1080 }),
  portrait: Object.freeze({ width: 1080, height: 1920 })
});
