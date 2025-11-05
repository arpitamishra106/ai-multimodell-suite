import * as webllm from "https://esm.run/@mlc-ai/web-llm";

export async function loadPhiModel() {
  console.log("🧠 Loading Phi model...");
  const modelId = "phi-3-mini-4k-instruct-q4f16-1";
  const engine = await webllm.CreateMLCEngine(modelId, {
    initProgressCallback: (progress) =>
      console.log(`Phi loading: ${progress.progress * 100}%`),
  });
  await engine.reload(modelId);
  console.log("✅ Phi model ready");
  return engine;
}
