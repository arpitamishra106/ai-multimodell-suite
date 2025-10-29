import React, { useState, useEffect } from "react";
import { KokoroTTS } from "kokoro-js";

export default function KokoroTTSComponent() {
  const [kokoro, setKokoro] = useState(null);
  const [text, setText] = useState("Hello, I am Kokoro speaking!");
  const [loading, setLoading] = useState(true);

  // ✅ Load model once
  useEffect(() => {
    const loadModel = async () => {
      try {
        const tts = new KokoroTTS({
          modelUrl: "https://huggingface.co/hexgrad/Kokoro-82M-v1.0-ONNX/resolve/main/model.onnx",
        });
        // Guard against versions where load() is not implemented
        if (typeof tts.load === "function") {
          await tts.load();
        }
        setKokoro(tts);
        setLoading(false);
      } catch (err) {
        console.error("Error loading Kokoro model:", err);
        setLoading(false);
      }
    };

    loadModel();
  }, []);

  const handleSpeak = async () => {
    if (!kokoro) return;
    try {
      if (typeof kokoro.speak === "function") {
        const audioData = await kokoro.speak(text);
        const audioBlob = new Blob([audioData], { type: "audio/wav" });
        const url = URL.createObjectURL(audioBlob);
        const audio = new Audio(url);
        audio.play();
      } else if ("speechSynthesis" in window) {
        const utterance = new SpeechSynthesisUtterance(text);
        speechSynthesis.speak(utterance);
      } else {
        console.warn("No TTS available to speak text.");
      }
    } catch (err) {
      console.error("Speech synthesis error:", err);
    }
  };

  return (
    <div style={{ padding: "30px", textAlign: "center" }}>
      <h2>Kokoro TTS (ONNX)</h2>
      {loading ? (
        <p>Loading Kokoro model... please wait ⏳</p>
      ) : (
        <>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows="4"
            cols="50"
            placeholder="Type something to speak..."
            style={{ fontSize: "16px", padding: "10px" }}
          />
          <br />
          <button
            onClick={handleSpeak}
            style={{
              backgroundColor: "#007bff",
              color: "white",
              padding: "10px 20px",
              border: "none",
              borderRadius: "6px",
              cursor: "pointer",
              marginTop: "10px",
            }}
          >
            🔊 Speak
          </button>
        </>
      )}
    </div>
  );
}
