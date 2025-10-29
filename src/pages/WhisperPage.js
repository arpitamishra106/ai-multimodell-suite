import React from "react";
import WhisperSTT from "../components/WhisperSTT";
import "./PageStyle.css";

export default function WhisperPage() {
  return (
    <div className="page-container">
      <h1 className="highlight">Whisper Tiny — Speech to Text 🎙️</h1>
      <p>
        Speak naturally, and the <b>Whisper Tiny model</b> will transcribe your voice in real time.
      </p>
      <WhisperSTT />
    </div>
  );
}
