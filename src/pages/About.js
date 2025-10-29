import React from "react";
import "./PageStyle.css";

export default function About() {
  return (
    <div className="page-container">
      <h1 className="highlight">About This Project ⚙️</h1>
      <p>
        The <b>AI Fusion Hub</b> is a unified frontend playground that demonstrates multiple
        on-device AI capabilities — including text generation, voice recognition, and speech synthesis.
      </p>
      <p>
        It uses:
      </p>
      <ul className="feature-list">
        <li>🧠 <b>Phi-3-mini-4k-instruct-q4f16_1-MLC</b> — Local chat LLM</li>
        <li>🎤 <b>Whisper-tiny</b> — Speech-to-text transcription</li>
        <li>🗣️ <b>Kokoro-82M-v1.0-ONNX</b> — Text-to-speech synthesis</li>
      </ul>
      <p>
        Built entirely with <b>React</b> and runs fully in your browser (CPU only, no backend 🚀).
      </p>
    </div>
  );
}
