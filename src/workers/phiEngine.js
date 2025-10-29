import * as webllm from "@mlc-ai/web-llm";

let engineInstance = null;
let enginePromise = null;

export async function getPhiEngine(initProgressCallback) {
  if (engineInstance) return engineInstance;
  if (!enginePromise) {
    enginePromise = webllm.CreateMLCEngine(
      "Phi-3-mini-4k-instruct-q4f16_1-MLC",
      {
        initProgressCallback: initProgressCallback || ((p) => console.log("Phi-3 loading progress:", p)),
      }
    )
      .then((engine) => {
        engineInstance = engine;
        return engine;
      })
      .catch((err) => {
        enginePromise = null;
        throw err;
      });
  }
  return await enginePromise;
}

export function disposePhiEngine() {
  try {
    if (engineInstance && typeof engineInstance.dispose === "function") {
      engineInstance.dispose();
    }
  } catch (e) {
    console.warn("Error disposing Phi engine:", e);
  }
  engineInstance = null;
  enginePromise = null;
}