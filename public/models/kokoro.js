import * as webllm from "https://esm.run/@mlc-ai/web-llm";

export async function loadKokoroModel() {
  console.log("🔊 Loading Kokoro model...");
  const modelId = "Kokoro-82M-v1.0-ONNX";
  const engine = await webllm.CreateMLCEngine(modelId, {
    initProgressCallback: (progress) =>
      console.log(`Kokoro loading: ${progress.progress * 100}%`),
  });
  await engine.reload(modelId);
  console.log("✅ Kokoro model ready");
  return engine;
}
