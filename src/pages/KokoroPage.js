import React from "react";
import KokoroTTS from "../components/KokoroTTS";
import "./PageStyle.css";

export default function KokoroPage() {
  return (
    <div className="page-container">
      <h1 className="highlight">Kokoro 82M — Text to Speech 🗣️</h1>
      <p>
        Type any text below, and the <b>Kokoro TTS model</b> will generate lifelike speech using ONNX.
      </p>
      <KokoroTTS />
    </div>
  );
}
