import * as webllm from "https://esm.run/@mlc-ai/web-llm";
import { loadPhiModel } from "./models/phi.js";
import { loadWhisperModel } from "./models/whisper.js";
import { loadKokoroModel } from "./models/kokoro.js";

let phiEngine = null;
let whisperEngine = null;
let kokoroEngine = null;

export const AIEngine = {
  // 1️⃣ Initialize all models
  async initAll() {
    console.log("🧠 Initializing all models...");
    phiEngine = await loadPhiModel();
    whisperEngine = await loadWhisperModel();
    kokoroEngine = await loadKokoroModel();
    console.log("✅ All models initialized successfully");
  },

  // 2️⃣ Text generation using Phi
  async generateText(prompt) {
    if (!phiEngine) throw new Error("Phi model not loaded yet!");
    console.log("📝 Generating text from Phi model...");
    const output = await phiEngine.chat.completions.create({
      messages: [{ role: "user", content: prompt }],
    });
    const text = output.choices[0].message.content;
    console.log("✅ Text generated:", text);
    return text;
  },

  // 3️⃣ Optional: Transcription using Whisper (for later)
  async transcribeAudio(audioBlob) {
    if (!whisperEngine) throw new Error("Whisper model not loaded yet!");
    console.log("🎙️ Transcribing audio...");
    // Placeholder logic — can be expanded later
    return "Transcribed text placeholder";
  },

  // 4️⃣ Text-to-speech using Kokoro
  async synthesizeSpeech(text) {
    if (!kokoroEngine) throw new Error("Kokoro model not loaded yet!");
    console.log("🔊 Synthesizing speech...");
    // Placeholder: real Kokoro TTS logic here
    const utterance = new SpeechSynthesisUtterance(text);
    speechSynthesis.speak(utterance);
  },

  // 5️⃣ Make `speak()` an alias for synthesizeSpeech() (for your widget)
  async speak(text) {
    await this.synthesizeSpeech(text);
  },
};
