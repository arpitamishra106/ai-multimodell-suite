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
        console.log("⏳ Loading Whisper-tiny model (optimized for browser)...");
        setIsLoading(true);
        
        // Try to load with fallback configurations - using base model for better accuracy
        let model;
        try {
          // First try whisper-base for better accuracy than tiny
          console.log("⏳ Attempting to load Whisper-base model for better accuracy...");
          model = await pipeline(
            "automatic-speech-recognition",
            "Xenova/whisper-base",
            {
              dtype: {
                encoder_model: 'fp16',
                decoder_model_merged: 'q4',
              },
              device: 'webgpu',
            }
          );
          console.log("✅ Whisper-base model loaded successfully!");
        } catch (webgpuError) {
          console.warn('Whisper-base WebGPU failed, trying WASM:', webgpuError);
          try {
            // Fallback to WASM with base model
            model = await pipeline(
              "automatic-speech-recognition",
              "Xenova/whisper-base",
              {
                dtype: 'fp32',
                device: 'wasm',
              }
            );
            console.log("✅ Whisper-base WASM model loaded successfully!");
          } catch (baseError) {
            console.warn('Whisper-base failed, falling back to tiny model:', baseError);
            // Final fallback to tiny model
            model = await pipeline(
              "automatic-speech-recognition",
              "Xenova/whisper-tiny",
              {
                dtype: 'fp32',
                device: 'wasm',
              }
            );
            console.log("✅ Whisper-tiny fallback model loaded successfully!");
          }
        }
        
        transcriberRef.current = model;
        console.log("✅ Whisper-tiny model loaded successfully!");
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
        console.log('✅ Whisper model loaded, creating wrapper...');
        
        // Create a proper wrapper object with transcribe method
        const whisperWrapper = {
          // Direct transcribe method that the chatbot expects
          transcribe: async (audioData) => {
            try {
              if (!transcriberRef.current) {
                throw new Error('Whisper model not loaded');
              }
              
              console.log('🎤 Starting Whisper transcription with optimized parameters:', {
                length: audioData.length,
                sampleRate: 16000,
                duration: audioData.length / 16000,
                type: audioData.constructor.name
              });
              
              // Validate audio data
              if (!audioData || audioData.length === 0) {
                throw new Error('No audio data provided');
              }
              
              if (audioData.length < 1600) { // Less than 0.1 seconds at 16kHz
                throw new Error('Audio too short for transcription');
              }
              
              // Ensure audio data is properly formatted
              const processedAudio = new Float32Array(audioData);
              
              // Advanced normalization for optimal Whisper performance
              const rms = Math.sqrt(processedAudio.reduce((sum, val) => sum + val * val, 0) / processedAudio.length);
              if (rms > 0) {
                // Target RMS level that works best with Whisper
                const targetRMS = 0.1;
                const rmsNormalizationFactor = targetRMS / rms;
                
                // Apply normalization with soft limiting
                for (let i = 0; i < processedAudio.length; i++) {
                  processedAudio[i] *= rmsNormalizationFactor;
                  // Soft clipping to preserve audio quality
                  if (processedAudio[i] > 0.95) {
                    processedAudio[i] = 0.95;
                  } else if (processedAudio[i] < -0.95) {
                    processedAudio[i] = -0.95;
                  }
                }
              }
              
              // Simplified transcription parameters for maximum accuracy
              const result = await transcriberRef.current(processedAudio, {
                language: 'english',
                task: 'transcribe',
                return_timestamps: false,
                // Core parameters for accuracy - removed complex settings that reduce accuracy
                temperature: 0.0, // Deterministic for consistency
                best_of: 1, // Single best result
                beam_size: 1, // Fast processing
                condition_on_previous_text: false, // Prevent hallucination
                compression_ratio_threshold: 2.4,
                logprob_threshold: -1.0,
                no_speech_threshold: 0.6
              });
              
              console.log('✅ Whisper transcription result:', result);
              
              const text = result?.text || result || '';
              const cleanedText = text.trim();
              
              // Enhanced post-processing for better text quality
              let finalText = cleanedText;
              
              // Remove common Whisper artifacts and hallucinations
              finalText = finalText
                .replace(/\[BLANK_AUDIO\]/g, '') // Remove blank audio markers
                .replace(/\(.*?\)/g, '') // Remove parenthetical content (often hallucinations)
                .replace(/\[.*?\]/g, '') // Remove bracketed content
                .replace(/\s+/g, ' ') // Normalize whitespace
                .replace(/\.{2,}/g, '.') // Replace multiple dots with single dot
                .replace(/,{2,}/g, ',') // Replace multiple commas with single comma
                .replace(/\?{2,}/g, '?') // Replace multiple question marks
                .replace(/!{2,}/g, '!') // Replace multiple exclamation marks
                .replace(/^[.,!?]+\s*/, '') // Remove leading punctuation
                .trim();
              
              // Filter out common hallucinations and repetitive patterns
              const hallucinations = [
                'thank you for watching',
                'thanks for watching',
                'subscribe',
                'like and subscribe',
                'please subscribe',
                'don\'t forget to subscribe',
                'hit the bell',
                'notification bell',
                'see you next time',
                'see you in the next video',
                'bye bye',
                'goodbye',
                'music',
                'applause',
                'laughter',
                'silence',
                'inaudible',
                'unintelligible'
              ];
              
              // Remove hallucinations (case insensitive)
              for (const hallucination of hallucinations) {
                const regex = new RegExp(hallucination, 'gi');
                finalText = finalText.replace(regex, '');
              }
              
              // Remove repetitive patterns (words repeated more than 3 times)
              finalText = finalText.replace(/\b(\w+)(\s+\1){3,}\b/gi, '$1');
              
              // Capitalize first letter and fix basic punctuation
              if (finalText.length > 0) {
                finalText = finalText.charAt(0).toUpperCase() + finalText.slice(1);
                
                // Add period if no ending punctuation
                if (!/[.!?]$/.test(finalText)) {
                  finalText += '.';
                }
              }
              
              // Final quality check - reject if too short or likely hallucination
              if (finalText.length < 3 || 
                  finalText.toLowerCase().includes('you') && finalText.length < 10) {
                console.warn('⚠️ Transcription appears to be hallucination or too short, rejecting');
                finalText = '';
              }
              
              console.log('🎯 Final processed transcription:', finalText);
              return { text: finalText };
            } catch (error) {
              console.error('❌ Whisper transcribe error:', error);
              return { text: '' };
            }
          },
          
          // Also support direct function call (for compatibility)
          call: async (audioData, options = {}) => {
            try {
              console.log('🎤 Whisper direct call with options:', options);
              
              if (!audioData) {
                console.warn('⚠️ Whisper call: No audio data provided');
                return { text: '' };
              }
              
              if (!(audioData instanceof Float32Array) && !Array.isArray(audioData)) {
                console.warn('⚠️ Whisper call: Invalid audio data type:', audioData?.constructor?.name);
                return { text: '' };
              }
              
              if (audioData.length === 0) {
                console.warn('⚠️ Whisper call: Empty audio data');
                return { text: '' };
              }

              // Use the raw model with options
              const result = await transcriberRef.current(audioData, {
                task: 'transcribe',
                language: 'en',
                sampling_rate: options.sampling_rate || 16000,
                ...options
              });
              
              console.log('✅ Whisper direct call result:', result);
              return result;
            } catch (error) {
              console.error('❌ Whisper direct call error:', error);
              return { text: '' };
            }
          },
          
          // Expose the raw model for advanced usage
          model: transcriberRef.current,
          
          // Model info
          isLoaded: true,
          modelName: 'Xenova/whisper-tiny'
        };
        
        console.log('🚀 Passing Whisper wrapper to parent:', {
          hasTranscribe: typeof whisperWrapper.transcribe === 'function',
          hasCall: typeof whisperWrapper.call === 'function',
          hasModel: !!whisperWrapper.model,
          methods: Object.keys(whisperWrapper)
        });
        
        // Pass the wrapper to the parent
        onModelLoad(whisperWrapper);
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
      const transcriptionPromise = transcriberRef.current(audioData, {
        task: 'transcribe',
        language: 'en',
        sampling_rate: 16000,
        return_timestamps: false
        // Removed advanced parameters that cause ONNX runtime issues
      });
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
      
      // Handle specific ONNX runtime errors
      if (error.message.includes('OrtRun') || error.message.includes('ONNX')) {
        console.error("🔧 ONNX Runtime Error detected. This may be due to:");
        console.error("   - Audio data format incompatibility");
        console.error("   - Memory constraints in browser");
        console.error("   - Model configuration issues");
        
        // Try to reload the model for next attempt
        transcriberRef.current = null;
        setIsLoading(false);
        
        // Return empty result instead of throwing to prevent app crash
        const fallbackResult = { text: "" };
        if (onTranscription) {
          onTranscription("");
        }
        return fallbackResult;
      }
      
      if (onError) {
        onError(error);
      }
      throw error;
    }
  }

  // 🎙 Start recording with optimized audio constraints
  async function startRecording() {
    await loadModel();
    
    // Simplified audio constraints for maximum quality
    const audioConstraints = {
      audio: {
        sampleRate: 16000, // Exact sample rate for Whisper
        channelCount: 1, // Mono
        echoCancellation: false, // Let Whisper handle this
        noiseSuppression: false, // Let Whisper handle this
        autoGainControl: false, // Let Whisper handle this
        volume: 1.0
      }
    };
    
    console.log('🎤 Requesting audio with optimized constraints:', audioConstraints);
    const stream = await navigator.mediaDevices.getUserMedia(audioConstraints);
    
    // Use simple recording options
    const options = {
      mimeType: 'audio/webm;codecs=opus'
    };
    
    // Fallback to default if the preferred format isn't supported
    let mediaRecorder;
    try {
      mediaRecorder = new MediaRecorder(stream, options);
    } catch (e) {
      console.warn('Preferred recording options not supported, using defaults:', e);
      mediaRecorder = new MediaRecorder(stream);
    }
    
    mediaRecorderRef.current = mediaRecorder;
    audioChunksRef.current = [];

    mediaRecorder.ondataavailable = (e) => audioChunksRef.current.push(e.data);
    mediaRecorder.onstop = handleRecordingStop;
    
    // Record in smaller chunks for better processing
    mediaRecorder.start(100); // 100ms chunks
    setIsRecording(true);
    console.log("🎙 High-quality recording started with optimized settings...");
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