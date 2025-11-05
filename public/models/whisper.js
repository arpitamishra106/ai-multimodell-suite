import * as webllm from "https://esm.run/@mlc-ai/web-llm";

export async function loadWhisperModel() {
  console.log("🎙️ Loading Whisper model...");
  const modelId = "whisper-tiny";
  const engine = await webllm.CreateMLCEngine(modelId, {
    initProgressCallback: (progress) =>
      console.log(`Whisper loading: ${progress.progress * 100}%`),
  });
  await engine.reload(modelId);
  console.log("✅ Whisper model ready");
  return engine;
}
