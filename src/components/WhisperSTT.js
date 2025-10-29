import React, { useState, useRef, useEffect } from "react";
import { pipeline, env } from "@xenova/transformers";

// ✅ Correct environment configuration
env.allowRemoteModels = true;
env.useBrowserCache = false;
env.allowLocalModels = false;

export default function WhisperSTT({ onModelLoad, onTranscription, onError }) {
  const [transcript, setTranscript] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);
  const transcriberRef = useRef(null);
  const [voices, setVoices] = useState([]);
  const [selectedVoice, setSelectedVoice] = useState(null);
  const [autoSpeak, setAutoSpeak] = useState(true);

  // ✅ Load model safely and notify parent component
  async function loadModel() {
    if (!transcriberRef.current) {
      try {
        console.log("⏳ Loading Whisper-tiny model (CPU mode)...");
        setIsLoading(true);
        transcriberRef.current = await pipeline(
          "automatic-speech-recognition",
          "Xenova/whisper-tiny", // multilingual
          { device: "cpu" }
        );
        console.log("✅ Whisper-tiny model loaded!");
        setIsLoading(false);
        
        // Don't call onModelLoad here - let the useEffect handle it
        // This prevents double initialization
      } catch (error) {
        console.error("❌ Failed to load Whisper model:", error);
        setIsLoading(false);
        if (onError) {
          onError(error);
        }
      }
    }
    return transcriberRef.current;
  }

  // Load model on component mount and expose to parent when ready
  useEffect(() => {
    const initializeModel = async () => {
      await loadModel();
      // After model is loaded, expose it to parent
      if (transcriberRef.current && onModelLoad) {
        // Create a wrapper function that properly handles the transcription
        const modelWithTranscribe = async (audioData) => {
          // Comprehensive validation to prevent any errors during React's lifecycle
          try {
            // Check if audioData is valid
            if (!audioData) {
              console.warn('Whisper model called with null/undefined audio data, returning empty result');
              return { text: '' };
            }
            
            // Check if audioData is the correct type
            if (typeof audioData !== 'object') {
              console.warn('Whisper model called with non-object audio data:', typeof audioData, 'returning empty result');
              return { text: '' };
            }
            
            // Check if audioData has length property
            if (!audioData.hasOwnProperty('length')) {
              console.warn('Whisper model called with audio data without length property, returning empty result');
              return { text: '' };
            }
            
            // Check if audioData has valid length
            if (audioData.length === 0) {
              console.warn('Whisper model called with empty audio data, returning empty result');
              return { text: '' };
            }
            
            // Check if it's a Float32Array or regular array
            if (!(audioData instanceof Float32Array) && !Array.isArray(audioData)) {
              console.warn('Whisper model called with invalid audio data type:', audioData.constructor.name, 'returning empty result');
              return { text: '' };
            }
            
            console.log('Whisper model called with valid audio data, proceeding with transcription');
            return await transcribeAudio(audioData);
          } catch (error) {
            console.error("Model wrapper error:", error);
            // Return safe default instead of throwing
            return { text: '' };
          }
        };
        
        // Add the transcribe method for direct access
        modelWithTranscribe.transcribe = async (audioData) => {
          // Same comprehensive validation for the transcribe method
          try {
            if (!audioData) {
              console.warn('Whisper transcribe called with null/undefined audio data, returning empty result');
              return '';
            }
            
            if (typeof audioData !== 'object') {
              console.warn('Whisper transcribe called with non-object audio data:', typeof audioData, 'returning empty result');
              return '';
            }
            
            if (!audioData.hasOwnProperty('length')) {
              console.warn('Whisper transcribe called with audio data without length property, returning empty result');
              return '';
            }
            
            if (audioData.length === 0) {
              console.warn('Whisper transcribe called with empty audio data, returning empty result');
              return '';
            }
            
            if (!(audioData instanceof Float32Array) && !Array.isArray(audioData)) {
              console.warn('Whisper transcribe called with invalid audio data type:', audioData.constructor.name, 'returning empty result');
              return '';
            }
            
            console.log('Whisper transcribe called with valid audio data, proceeding with transcription');
            const result = await transcribeAudio(audioData);
            return result?.text || result || '';
          } catch (error) {
            console.error("Transcribe method error:", error);
            // Return safe default instead of throwing
            return '';
          }
        };
        
        // Pass the wrapper to the parent
        onModelLoad(modelWithTranscribe);
      }
    };
    
    initializeModel();
  }, []);

  // ✅ Transcribe audio function that can be called externally
  async function transcribeAudio(audioData) {
    try {
      console.log("🎤 Starting transcription with audio data:", {
        type: audioData?.constructor?.name,
        length: audioData?.length,
        isFloat32Array: audioData instanceof Float32Array,
        isArray: Array.isArray(audioData),
        firstFewSamples: audioData?.slice ? audioData.slice(0, 5) : 'N/A'
      });

      // Validate input audio data
      if (!audioData) {
        throw new Error("No audio data provided");
      }

      if (!(audioData instanceof Float32Array) && !Array.isArray(audioData)) {
        throw new Error(`Audio data must be Float32Array or array, got ${audioData.constructor.name}`);
      }

      if (audioData.length === 0) {
        throw new Error("Audio data is empty");
      }

      // Ensure model is loaded
      if (!transcriberRef.current) {
        console.log("🔄 Model not loaded, attempting to load...");
        await loadModel();
      }

      if (!transcriberRef.current) {
        throw new Error("Whisper model failed to load");
      }

      console.log("🎤 Transcribing audio with Whisper...", {
        dataType: audioData.constructor.name,
        length: audioData.length,
        sampleData: audioData.slice(0, 5),
        modelLoaded: !!transcriberRef.current
      });

      // Add timeout to prevent hanging
      const transcriptionPromise = transcriberRef.current(audioData);
      const timeoutPromise = new Promise((_, reject) => 
        setTimeout(() => reject(new Error('Transcription timeout after 30 seconds')), 30000)
      );

      const result = await Promise.race([transcriptionPromise, timeoutPromise]);

      if (!result) {
        throw new Error("Whisper returned null result");
      }

      console.log("🔍 Raw Whisper result:", result);

      const transcriptionText = result.text || result || "";

      console.log("✅ Final transcription result:", {
        text: transcriptionText,
        length: transcriptionText.length,
        isEmpty: !transcriptionText.trim()
      });

      setTranscript(transcriptionText);

      // Notify parent component of transcription
      if (onTranscription) {
        onTranscription(transcriptionText);
      }

      return { text: transcriptionText };
    } catch (error) {
      console.error("❌ Transcription error details:", {
        message: error.message,
        stack: error.stack,
        audioDataInfo: {
          provided: !!audioData,
          type: audioData?.constructor?.name,
          length: audioData?.length
        },
        modelLoaded: !!transcriberRef.current
      });
      
      if (onError) {
        onError(error);
      }
      throw error;
    }
  }

  // 🎙 Start recording
  async function startRecording() {
    await loadModel();
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const mediaRecorder = new MediaRecorder(stream);
    mediaRecorderRef.current = mediaRecorder;
    audioChunksRef.current = [];

    mediaRecorder.ondataavailable = (e) => audioChunksRef.current.push(e.data);
    mediaRecorder.onstop = handleRecordingStop;
    mediaRecorder.start();
    setIsRecording(true);
    console.log("🎙 Recording started...");
  }

  // ⏹ Stop recording
  function stopRecording() {
    if (mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      console.log("⏹ Recording stopped.");
    }
  }

  // 🎧 Convert WebM → Float32Array for Whisper
  async function decodeAndResample(blob) {
    const arrayBuffer = await blob.arrayBuffer();
    const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    const audioBuffer = await audioCtx.decodeAudioData(arrayBuffer);
    const channelData = audioBuffer.getChannelData(0);
    const srcRate = audioBuffer.sampleRate;
    const targetRate = 16000;
    const ratio = srcRate / targetRate;
    const newLength = Math.round(channelData.length / ratio);
    const resampled = new Float32Array(newLength);
    for (let i = 0; i < newLength; i++) {
      resampled[i] = channelData[Math.round(i * ratio)];
    }
    return resampled;
  }

  // 🔊 Speak text using a female voice (Web Speech API)
  function speakText(text) {
    if (!('speechSynthesis' in window) || !text) return;
    const utterance = new SpeechSynthesisUtterance(text);
    if (selectedVoice) utterance.voice = selectedVoice;
    utterance.lang = selectedVoice?.lang || 'en-US';
    utterance.pitch = 1.2; // slightly higher pitch for a more feminine tone
    utterance.rate = 1.0;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utterance);
  }

  // 🧠 Handle stop and transcribe
  async function handleRecordingStop() {
    setIsLoading(true);
    const audioBlob = new Blob(audioChunksRef.current, { type: "audio/webm" });

    try {
      const audioData = await decodeAndResample(audioBlob);
      const transcriber = transcriberRef.current;
      console.log("🔊 Transcribing...");
      const result = await transcriber(audioData, { task: 'transcribe', language: 'en', sampling_rate: 16000 });
      console.log("✅ Result:", result.text);
      setTranscript(result.text);
      if (autoSpeak && result.text) {
        speakText(result.text);
      }
    } catch (err) {
      console.error("❌ Transcription error:", err);
      setTranscript("⚠ Transcription failed.");
    } finally {
      setIsLoading(false);
    }
  }

  // Preload model once when app mounts and load voices
  useEffect(() => {
    loadModel();

    function loadVoices() {
      const available = window.speechSynthesis?.getVoices() || [];
      setVoices(available);
      if (!selectedVoice && available.length) {
        const femaleByName = available.find((v) => /female/i.test(v.name));
        const enVoices = available.filter((v) => /en/i.test(v.lang));
        const heuristic = enVoices.find((v) => /Zira|Jenny|Aria|Susan|Allison|Female|UK English Female/i.test(v.name));
        setSelectedVoice(femaleByName || heuristic || available[0]);
      }
    }

    if ("speechSynthesis" in window) {
      window.speechSynthesis.onvoiceschanged = loadVoices;
      loadVoices();
    }
  }, [selectedVoice]);

  return (
    <div
      style={{
        minHeight: "100vh",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        background: "#f9fafb",
        padding: 20,
        fontFamily: "system-ui",
      }}
    >
      <h1>🎧 Whisper-Tiny Speech-to-Text (CPU)</h1>

      <button
        onClick={isRecording ? stopRecording : startRecording}
        style={{
          background: isRecording ? "#dc2626" : "#2563eb",
          color: "white",
          border: "none",
          padding: "12px 24px",
          borderRadius: "9999px",
          fontSize: "1.1rem",
          cursor: "pointer",
          boxShadow: "0 4px 8px rgba(0,0,0,0.1)",
        }}
      >
        {isRecording ? "⏹ Stop Recording" : "🎙 Start Recording"}
      </button>

      <div style={{ marginTop: 16 }}>
        <label style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <input
            type="checkbox"
            checked={autoSpeak}
            onChange={(e) => setAutoSpeak(e.target.checked)}
          />
          🔊 Auto speak with female voice
        </label>
        <div style={{ marginTop: 8 }}>
          <label style={{ marginRight: 8 }}>Voice:</label>
          <select
            value={selectedVoice?.name || ""}
            onChange={(e) =>
              setSelectedVoice(
                voices.find((v) => v.name === e.target.value) || null
              )
            }
            style={{ padding: "6px 10px", borderRadius: 8 }}
          >
            {voices.map((v) => (
              <option key={v.name} value={v.name}>
                {v.name} ({v.lang})
              </option>
            ))}
          </select>
        </div>
      </div>

      {isLoading && <p style={{ marginTop: 20 }}>⏳ Transcribing...</p>}

      {transcript && !isLoading && (
        <div
          style={{
            marginTop: 30,
            background: "#fff",
            padding: 20,
            borderRadius: 12,
            boxShadow: "0 0 10px rgba(0,0,0,0.1)",
            maxWidth: 600,
          }}
        >
          <h3>📝 Transcription Result:</h3>
          <p>{transcript}</p>
        </div>
      )}
    </div>
  );
}