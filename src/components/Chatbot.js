import React, { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { getPhiEngine } from "../workers/phiEngine";
import { KokoroTTS } from "kokoro-js";
import WhisperSTT from "./WhisperSTT";
import "./chatbot.css";

// Simplified audio preprocessing for maximum accuracy
function preprocessAudioForWhisper(audioData) {
  console.log('Starting simplified audio preprocessing for Whisper...');
  
  // Convert to Float32Array if needed
  let processedData = audioData instanceof Float32Array ? audioData : new Float32Array(audioData);
  
  // 1. Basic normalization - the most important step
  let maxAmplitude = 0;
  for (let i = 0; i < processedData.length; i++) {
    const absValue = Math.abs(processedData[i]);
    if (absValue > maxAmplitude) {
      maxAmplitude = absValue;
    }
  }
  
  if (maxAmplitude > 0) {
    const normalizationFactor = 0.8 / maxAmplitude; // Leave some headroom
    for (let i = 0; i < processedData.length; i++) {
      processedData[i] *= normalizationFactor;
    }
  }
  
  // 2. Simple noise reduction - just remove very quiet sections
  const noiseThreshold = 0.01;
  for (let i = 0; i < processedData.length; i++) {
    if (Math.abs(processedData[i]) < noiseThreshold) {
      processedData[i] *= 0.5; // Reduce by half instead of removing completely
    }
  }
  
  // 3. Ensure valid range for ONNX
  for (let i = 0; i < processedData.length; i++) {
    processedData[i] = Math.max(-1.0, Math.min(1.0, processedData[i]));
    if (!isFinite(processedData[i])) {
      processedData[i] = 0.0;
    }
  }
  
  console.log('Audio preprocessing complete:', {
    processedLength: processedData.length,
    maxAmplitude: maxAmplitude,
    normalizedMax: Math.max(...processedData.map(Math.abs))
  });
  
  return processedData;
}

export default function Chatbot() {
  const [messages, setMessages] = useState([
    { type: 'bot', content: 'Hello! I\'m your AI assistant with voice capabilities. I can chat, listen to your voice, and speak back to you. How can I help you today?' }
  ]);
  const [input, setInput] = useState("");
  const [isMinimized, setIsMinimized] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [speechText, setSpeechText] = useState('');
  const [whisperModel, setWhisperModel] = useState(null);
  const currentAudioRef = useRef(null); // Track current audio for stopping
  
  // Model states
  const [phiModel, setPhiModel] = useState(null);
  const [kokoroModel, setKokoroModel] = useState(null);
  const [modelsLoading, setModelsLoading] = useState({
    phi: true,
    kokoro: true,
    whisper: true
  });
  
  const navigate = useNavigate();
  const messagesEndRef = useRef(null);
  const whisperRecorderRef = useRef(null); // MediaRecorder for Whisper

  // Initialize AI models
  useEffect(() => {
    const loadModels = async () => {
      // Load models silently without notifications

      // Load Phi-3 model (shared engine) with retry
      const loadPhiModel = async (retries = 3) => {
        for (let attempt = 1; attempt <= retries; attempt++) {
          try {
            console.log(`Initializing shared Phi-3 engine (attempt ${attempt}/${retries})...`);
            const engine = await getPhiEngine((progress) => {
              console.log("Phi-3 loading progress:", progress);
            });
            setPhiModel(engine);
            setModelsLoading(prev => ({ ...prev, phi: false }));
            console.log(`Phi-3 engine ready`);
            return;
          } catch (error) {
            console.error(`Phi-3 engine initialization attempt ${attempt} failed:`, error);
            if (attempt < retries) {
              await new Promise(resolve => setTimeout(resolve, 2000));
            } else {
              console.log("Phi-3 failed to initialize after retries, switching to offline mode");
              setPhiModel('fallback');
              setModelsLoading(prev => ({ ...prev, phi: false }));
              setMessages(prev => [...prev, { 
                type: 'system', 
                content: '⚠️ Phi-3 could not load. Switched to **Offline Mode**. You can still navigate, ask about features, and chat.' 
              }]);
            }
          }
        }
      };

      // Load Kokoro TTS model with fallback
      const loadKokoroModel = async () => {
        try {
          console.log('Loading Kokoro TTS model...');
          const tts = new KokoroTTS({
            modelUrl: "https://huggingface.co/hexgrad/Kokoro-82M-v1.0-ONNX/resolve/main/model.onnx",
          });
          if (typeof tts.load === 'function') {
            await tts.load();
          }
          setKokoroModel(tts);
          console.log('Kokoro TTS model loaded successfully!');
        } catch (error) {
          console.error('Error loading Kokoro model:', error);
          console.log('Using browser TTS as fallback');
          setKokoroModel('browser-tts');
        } finally {
          setModelsLoading(prev => ({ ...prev, kokoro: false }));
        }
      };

      // Load models concurrently
      await Promise.all([
        loadPhiModel(),
        loadKokoroModel()
      ]);
    };

    loadModels();
  }, []);

  // Auto-scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Helper function to add bot message and auto-speak it
  const addBotMessage = (content) => {
    const botReply = { type: 'bot', content };
    setMessages(prev => [...prev, botReply]);
    
    // Auto-speak the response if Kokoro TTS is available
    if (kokoroModel) {
      setTimeout(() => handleSpeak(content), 500);
    }
    
    return botReply;
  };

  // Whisper model will be loaded via WhisperSTT component
  // No browser STT initialization needed

  const handleSend = async () => {
    if (!input.trim()) return;

    const userMessage = { type: 'user', content: input };
    setMessages(prev => [...prev, userMessage]);
    
    const userInput = input.toLowerCase();
    setInput("");

    // Navigation intent detection: robust verbs + pages, avoid collisions with summarization
    const lowerInput = userInput.toLowerCase();
    const navVerbs = ["go to","navigate to","open","show","show me","take me","bring me","go"];
    const summaryVerbs = ["summarize","summary","tell me about","details about","explain","describe"];
    const hasNavVerb = navVerbs.some(v => lowerInput.includes(v));
    const hasSummaryVerb = summaryVerbs.some(v => lowerInput.includes(v));
    const pages = ["home","main","phi","whisper","kokoro","about"];
    const targetPage = pages.find(p => lowerInput.includes(p));

    // Only navigate when a navigation verb is present and no summarization intent is detected
    if (((hasNavVerb && !hasSummaryVerb) && (targetPage === "home" || targetPage === "main")) || lowerInput.match(/^(home|main)$/i)) {
      navigate("/");
      addBotMessage("Navigating to Home Page 🏠");
      return;
    } else if (((hasNavVerb && !hasSummaryVerb) && targetPage === "phi") || lowerInput.match(/^phi$/i)) {
      navigate("/phi");
      addBotMessage("Opening Phi Chat 🤖");
      return;
    } else if (((hasNavVerb && !hasSummaryVerb) && targetPage === "whisper") || lowerInput.match(/^whisper$/i)) {
      navigate("/whisper");
      addBotMessage("Opening Whisper (Speech to Text) 🎤");
      return;
    } else if (((hasNavVerb && !hasSummaryVerb) && targetPage === "kokoro") || lowerInput.match(/^kokoro$/i)) {
      navigate("/kokoro");
      addBotMessage("Opening Kokoro TTS 🗣️");
      return;
    } else if (((hasNavVerb && !hasSummaryVerb) && targetPage === "about") || lowerInput.match(/^about$/i)) {
      navigate("/about");
      addBotMessage("Taking you to About Page ℹ️");
      return;
    }

    // Generate AI response
    await generateResponse(input);
  };

  const generateResponse = async (userMessage) => {
    if (!phiModel) {
      const fallbackReply = {
        type: 'bot',
        content: "I'm still loading my AI model. Please wait a moment and try again, or I can help you navigate using voice commands like 'go to home' or 'show features'."
      };
      setMessages(prev => [...prev, fallbackReply]);
      return;
    }

    try {
      let botReply;
      
      if (phiModel === 'fallback') {
        // Comprehensive offline AI responses
        const lowerInput = userMessage.toLowerCase();
        let responseContent;
        
        // Greetings and introductions
        if (lowerInput.includes('hello') || lowerInput.includes('hi') || lowerInput.includes('hey') || lowerInput.includes('good morning') || lowerInput.includes('good afternoon')) {
          const greetings = [
            "Hello! I'm your AI assistant running in offline mode. I can still help you navigate, explain features, and have conversations!",
            "Hi there! While my advanced models are loading, I'm here to assist with app navigation and answer your questions.",
            "Hey! I'm operating in offline mode but still fully functional. What can I help you with today?"
          ];
          responseContent = greetings[Math.floor(Math.random() * greetings.length)];
        }
        // Help and capabilities
        else if (lowerInput.includes('help') || lowerInput.includes('what can you do') || lowerInput.includes('capabilities')) {
          responseContent = "🤖 **I can help you with:**\n\n• **Voice Commands**: Say 'home', 'phi', 'kokoro', 'whisper', or 'about' to navigate\n• **Text-to-Speech**: I can speak my responses aloud\n• **App Navigation**: Guide you through all features\n• **Feature Explanations**: Tell you about each AI model\n• **General Conversation**: Chat about various topics\n\n**Try asking**: 'Tell me about Phi-3' or 'How does voice recognition work?'";
        }
        // App features and explanations
        else if (lowerInput.includes('feature') || lowerInput.includes('app') || lowerInput.includes('about this')) {
          responseContent = "🚀 **AI Multimodel Suite Features:**\n\n• **Phi-3 Chat**: Microsoft's advanced language model for conversations\n• **Kokoro TTS**: High-quality Japanese-inspired text-to-speech\n• **Whisper STT**: OpenAI's speech-to-text recognition\n• **Voice Navigation**: Control the app with voice commands\n• **Offline Mode**: Fallback functionality when models are unavailable\n\nWhich feature would you like to explore?";
        }
        // Specific model questions
        else if (lowerInput.includes('phi') && (lowerInput.includes('what') || lowerInput.includes('tell me'))) {
          responseContent = "🧠 **Phi-3 Mini** is Microsoft's compact language model:\n\n• 3.8B parameters optimized for efficiency\n• Excellent reasoning and conversation abilities\n• Runs locally in your browser\n• Perfect for privacy-focused AI interactions\n\nWould you like to try the dedicated Phi-3 chat page?";
        }
        else if (lowerInput.includes('kokoro') && (lowerInput.includes('what') || lowerInput.includes('tell me'))) {
          responseContent = "🎵 **Kokoro TTS** is a high-quality text-to-speech system:\n\n• Natural-sounding voice synthesis\n• Optimized for emotional expression\n• Runs efficiently in browsers\n• Great for accessibility and voice interfaces\n\nTry the Kokoro page to hear it in action!";
        }
        else if (lowerInput.includes('whisper') && (lowerInput.includes('what') || lowerInput.includes('tell me'))) {
          responseContent = "🎤 **Whisper STT** is OpenAI's speech recognition model:\n\n• Highly accurate speech-to-text conversion\n• Supports multiple languages\n• Works with various audio qualities\n• Perfect for voice interfaces\n\nVisit the Whisper page to test speech recognition!";
        }
        // Technical questions
        else if (lowerInput.includes('how') && lowerInput.includes('work')) {
          responseContent = "⚙️ **How it works:**\n\nThis app uses WebAssembly and WebGL to run AI models directly in your browser:\n\n• **No server required** - everything runs locally\n• **Privacy-first** - your data never leaves your device\n• **Offline capable** - works without internet (after initial load)\n• **Cross-platform** - runs on any modern browser\n\nIt's like having a personal AI assistant that respects your privacy!";
        }
        // Navigation help
        else if (lowerInput.includes('navigate') || lowerInput.includes('go to') || lowerInput.includes('page')) {
          responseContent = "🧭 **Navigation Help:**\n\n**Voice Commands:**\n• Say 'home' → Go to main page\n• Say 'phi' → Open Phi-3 chat\n• Say 'kokoro' → Try text-to-speech\n• Say 'whisper' → Test speech recognition\n• Say 'about' → Learn more about the app\n\n**Or use the navigation bar at the top!**";
        }
        // Conversation starters
        else if (lowerInput.includes('tell me') && lowerInput.includes('joke')) {
          const jokes = [
            "Why don't AI models ever get tired? Because they run on coffee... I mean, electricity! ⚡",
            "What do you call an AI that sings? A neural network! 🎵",
            "Why did the chatbot go to therapy? It had too many deep learning issues! 🤖"
          ];
          responseContent = jokes[Math.floor(Math.random() * jokes.length)];
        }
        // Default intelligent response
        else {
          const responses = [
            `I understand you're asking about "${userMessage}". While running in offline mode, I can help with app navigation, feature explanations, and general conversation. What specific aspect interests you?`,
            `That's an interesting question about "${userMessage}". In offline mode, I can guide you through the app features or explain how the AI models work. What would you like to explore?`,
            `Thanks for asking about "${userMessage}". I'm currently in offline mode but still here to help! Try asking about the app features or use voice commands to navigate.`
          ];
          responseContent = responses[Math.floor(Math.random() * responses.length)];
        }
        
        botReply = {
          type: 'bot',
          content: responseContent
        };
      } else {
        const reply = await phiModel.chat.completions.create({
          messages: [
            { role: "system", content: "You are a helpful AI assistant integrated into a multimodel AI suite. You can help users with questions and provide navigation assistance. Keep responses concise and helpful." },
            { role: "user", content: userMessage }
          ],
          temperature: 0.7,
          max_tokens: 150
        });
        
        addBotMessage(reply.choices[0].message.content);
      }
    } catch (error) {
      console.error("Error generating response:", error);
      addBotMessage("I encountered an error while processing your request. Please try again or use voice commands for navigation.");
    }
  };

  const startVoiceInput = async () => {
    console.log('Starting voice input - whisperModel:', !!whisperModel);
    
    if (whisperModel) {
      // Use Whisper for voice input
      try {
        console.log('Using Whisper for voice input');
        setIsListening(true);
        setIsRecording(true);
        
        // Start recording with improved audio constraints
        const stream = await navigator.mediaDevices.getUserMedia({ 
          audio: { 
            sampleRate: { ideal: 16000, min: 8000, max: 48000 },
            channelCount: 1,
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
            volume: 1.0
          } 
        });
        
        console.log('Audio stream obtained:', {
          tracks: stream.getAudioTracks().length,
          settings: stream.getAudioTracks()[0]?.getSettings()
        });
        
        // Check MediaRecorder support and find compatible MIME type
        let mimeType = 'audio/webm;codecs=opus';
        if (!MediaRecorder.isTypeSupported(mimeType)) {
          // Try alternative MIME types
          const alternatives = [
            'audio/webm',
            'audio/mp4',
            'audio/wav',
            'audio/ogg;codecs=opus',
            'audio/ogg'
          ];
          
          mimeType = alternatives.find(type => MediaRecorder.isTypeSupported(type));
          
          if (!mimeType) {
            throw new Error('No supported audio MIME type found for MediaRecorder');
          }
          
          console.log('Using fallback MIME type:', mimeType);
        }
        
        console.log('Using MIME type:', mimeType);
        
        const mediaRecorder = new MediaRecorder(stream, { mimeType });
        const audioChunks = [];
        
        mediaRecorder.ondataavailable = (event) => {
          if (event.data.size > 0) {
            audioChunks.push(event.data);
          }
        };
        
        mediaRecorder.onstop = async () => {
          console.log('Whisper recording stopped, processing...');
          
          // Validate audio chunks
          if (!audioChunks || audioChunks.length === 0) {
            console.error('No audio data recorded');
            setMessages(prev => [...prev, { 
              type: 'system', 
              content: '❌ No audio recorded. Please try again.' 
            }]);
            setIsListening(false);
            setIsRecording(false);
            return;
          }
          
          const audioBlob = new Blob(audioChunks, { type: 'audio/webm' });
          
          // Validate blob size
          if (audioBlob.size === 0) {
            console.error('Empty audio blob');
            setMessages(prev => [...prev, { 
              type: 'system', 
              content: '❌ Empty audio recording. Please try again.' 
            }]);
            setIsListening(false);
            setIsRecording(false);
            return;
          }
          
          try {
              console.log("🎤 Processing audio with Whisper...", {
                blobSize: audioBlob.size,
                blobType: audioBlob.type,
                whisperModelLoaded: !!whisperModel
              });

              // Convert blob to Float32Array for Whisper with improved processing
              const arrayBuffer = await audioBlob.arrayBuffer();
              console.log("📊 Audio buffer details:", {
                byteLength: arrayBuffer.byteLength,
                sizeInKB: (arrayBuffer.byteLength / 1024).toFixed(2)
              });

              const audioContext = new (window.AudioContext || window.webkitAudioContext)({
                sampleRate: 16000 // Prefer 16kHz for Whisper
              });
              
              let audioBuffer;
              try {
                audioBuffer = await audioContext.decodeAudioData(arrayBuffer);
              } catch (decodeError) {
                console.error('Audio decode error:', decodeError);
                throw new Error('Failed to decode audio data');
              }
              
              console.log("🔊 Decoded audio buffer:", {
                sampleRate: audioBuffer.sampleRate,
                numberOfChannels: audioBuffer.numberOfChannels,
                duration: audioBuffer.duration.toFixed(2) + 's',
                length: audioBuffer.length
              });

              // Validate audio duration
              if (audioBuffer.duration < 0.1) {
                throw new Error('Audio too short (minimum 0.1 seconds required)');
              }

              // Get audio data as Float32Array (mono channel)
              const sourceData = audioBuffer.getChannelData(0);
              
              // Improved resampling to 16kHz for Whisper
              const sourceRate = audioBuffer.sampleRate;
              const targetRate = 16000;
              let audioData;
              
              if (sourceRate !== targetRate) {
                console.log(`Resampling from ${sourceRate}Hz to ${targetRate}Hz`);
                const ratio = sourceRate / targetRate;
                const newLength = Math.round(sourceData.length / ratio);
                const resampled = new Float32Array(newLength);
                
                // Use linear interpolation for better quality
                for (let i = 0; i < newLength; i++) {
                  const sourceIndex = i * ratio;
                  const index = Math.floor(sourceIndex);
                  const fraction = sourceIndex - index;
                  
                  if (index + 1 < sourceData.length) {
                    resampled[i] = sourceData[index] * (1 - fraction) + sourceData[index + 1] * fraction;
                  } else {
                    resampled[i] = sourceData[index] || 0;
                  }
                }
                audioData = resampled;
              } else {
                audioData = new Float32Array(sourceData);
              }
              
              // Enhanced audio preprocessing for better accuracy
              audioData = preprocessAudioForWhisper(audioData);
              
              console.log("📈 Processed audio data for Whisper:", {
                type: audioData.constructor.name,
                length: audioData.length,
                duration: (audioData.length / targetRate).toFixed(2) + 's',
                firstSamples: Array.from(audioData.slice(0, 5)),
                maxAmplitude: (() => {
                  let max = 0;
                  for (let i = 0; i < audioData.length; i++) {
                    if (Math.abs(audioData[i]) > max) max = Math.abs(audioData[i]);
                  }
                  return max;
                })(),
                minAmplitude: (() => {
                  let min = Infinity;
                  for (let i = 0; i < audioData.length; i++) {
                    if (audioData[i] < min) min = audioData[i];
                  }
                  return min;
                })(),
                rms: Math.sqrt(audioData.reduce((sum, val) => sum + val * val, 0) / audioData.length)
              });

              // Validate Whisper model before transcription
              if (!whisperModel || !whisperModel.transcribe) {
                throw new Error('Whisper model not properly initialized or missing transcribe method');
              }

              console.log("🚀 Calling Whisper transcribe with model:", {
                hasTranscribe: typeof whisperModel.transcribe === 'function',
                hasCall: typeof whisperModel.call === 'function',
                modelInfo: whisperModel.getModelInfo ? whisperModel.getModelInfo() : 'No model info available'
              });
              
              // Add timeout for transcription
              const transcriptionPromise = whisperModel.transcribe(audioData);
              const timeoutPromise = new Promise((_, reject) => {
                setTimeout(() => reject(new Error('Transcription timeout after 30 seconds')), 30000);
              });
              
              const result = await Promise.race([transcriptionPromise, timeoutPromise]);
              
              console.log("📝 Whisper transcription result:", {
                result,
                resultType: typeof result,
                hasText: !!(result?.text),
                text: result?.text || result || 'No text found'
              });

              let transcriptionText = '';
              if (typeof result === 'string') {
                transcriptionText = result.trim();
              } else if (result && typeof result === 'object' && result.text) {
                transcriptionText = result.text.trim();
              } else {
                console.warn("⚠️ Unexpected transcription result format:", result);
                throw new Error('Invalid transcription result format');
              }
              
              if (!transcriptionText) {
                console.warn("⚠️ Empty transcription result from Whisper");
                setMessages(prev => [...prev, { 
                  type: 'system', 
                  content: '🔇 No speech detected. Please speak clearly and try again.' 
                }]);
                return;
              }

              // Update UI with transcription
              setSpeechText(transcriptionText);
              setInput(transcriptionText);
              
              console.log("✅ Whisper transcription successful:", transcriptionText);
              
            } catch (error) {
              console.error('❌ Whisper transcription error details:', {
                message: error.message,
                stack: error.stack,
                whisperModelAvailable: !!whisperModel,
                whisperModelType: typeof whisperModel,
                whisperModelMethods: whisperModel ? Object.keys(whisperModel) : 'N/A',
                audioBlobSize: audioBlob?.size,
                audioBlobType: audioBlob?.type
              });
              
              setMessages(prev => [...prev, { 
                type: 'system', 
                content: '❌ Whisper transcription failed. Please try again or check your microphone.' 
              }]);
            }
          
          // Stop all tracks
          stream.getTracks().forEach(track => track.stop());
          setIsListening(false);
          setIsRecording(false);
        };
        
        // Store Whisper recorder reference separately
        whisperRecorderRef.current = mediaRecorder;
        mediaRecorder.start();
        
        // Auto-stop after 15 seconds for better transcription
        setTimeout(() => {
          if (mediaRecorder.state === 'recording') {
            console.log('Auto-stopping Whisper recording after 15 seconds');
            mediaRecorder.stop();
          }
        }, 15000);
        
      } catch (error) {
        console.error('Error starting Whisper recording:', error);
        setIsListening(false);
        setIsRecording(false);
        setMessages(prev => [...prev, { 
          type: 'system', 
          content: '❌ Microphone access failed. Please check permissions.' 
        }]);
      }
    }
  };

  const stopVoiceInput = () => {
    if (whisperRecorderRef.current && whisperRecorderRef.current.state === 'recording') {
      // Stop Whisper recording
      try { whisperRecorderRef.current.stop(); } catch (_) {}
    }
    setIsListening(false);
    setIsRecording(false);
  };

  const handleVoiceInput = () => {
    if (isRecording) {
      stopVoiceInput();
    } else {
      // Only use Whisper for voice input
      if (whisperModel && whisperModel.transcribe) {
        startVoiceInput();
      } else {
        console.warn('⚠️ Whisper model is not loaded yet. Please wait for it to initialize.');
      }
    }
  };

  const handleSpeak = (text) => {
    if (!text) return;
    
    // Stop any currently playing audio
    if (currentAudioRef.current) {
      currentAudioRef.current.pause();
      currentAudioRef.current = null;
    }
    
    // Stop browser speech synthesis if active
    if ('speechSynthesis' in window) {
      speechSynthesis.cancel();
    }
    
    setIsSpeaking(true);
    
    try {
      if (kokoroModel && kokoroModel !== 'browser-tts' && typeof kokoroModel.speak === 'function') {
        (async () => {
          try {
            const audioData = await kokoroModel.speak(text);
            const audioBlob = new Blob([audioData], { type: 'audio/wav' });
            const url = URL.createObjectURL(audioBlob);
            const audio = new Audio(url);
            currentAudioRef.current = audio;
            
            audio.onended = () => {
              setIsSpeaking(false);
              currentAudioRef.current = null;
              URL.revokeObjectURL(url);
            };
            
            audio.onerror = () => {
              setIsSpeaking(false);
              currentAudioRef.current = null;
              URL.revokeObjectURL(url);
            };
            
            await audio.play();
          } catch (error) {
            console.error('Kokoro TTS error:', error);
            setIsSpeaking(false);
          }
        })();
      } else {
        // Fallback to browser's built-in speech synthesis
        if ('speechSynthesis' in window) {
          const utterance = new SpeechSynthesisUtterance(text);
          utterance.rate = 0.9;
          utterance.pitch = 1;
          utterance.volume = 0.8;
          
          utterance.onend = () => setIsSpeaking(false);
          utterance.onerror = () => setIsSpeaking(false);
          
          const voices = speechSynthesis.getVoices();
          const preferredVoice = voices.find(voice => voice.lang.startsWith('en'));
          if (preferredVoice) utterance.voice = preferredVoice;
          speechSynthesis.speak(utterance);
        } else {
          console.warn('Speech synthesis not supported in this browser');
          setIsSpeaking(false);
        }
      }
    } catch (error) {
      console.error('Error in speech synthesis:', error);
      setIsSpeaking(false);
    }
  };

  const handleStopSpeaking = () => {
    // Stop Kokoro audio
    if (currentAudioRef.current) {
      currentAudioRef.current.pause();
      currentAudioRef.current = null;
    }
    
    // Stop browser speech synthesis
    if ('speechSynthesis' in window) {
      speechSynthesis.cancel();
    }
    
    setIsSpeaking(false);
  };

  const handleKeyPress = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <div className={`chatbot ${isMinimized ? 'minimized' : ''}`}>
      {/* Hidden WhisperSTT component for voice functionality */}
      <div style={{ display: 'none' }}>
        <WhisperSTT 
          onModelLoad={(model) => {
            console.log('Whisper model loaded successfully:', model);
            setWhisperModel(model);
            setModelsLoading(prev => ({ ...prev, whisper: false }));
          }}
          onTranscription={(text) => {
            console.log('Whisper transcription received:', text);
            setSpeechText(text);
            setInput(text);
          }}
          onError={(error) => {
            console.error('Whisper model error:', error);
            setModelsLoading(prev => ({ ...prev, whisper: false }));
            // Show error message
            setMessages(prev => [...prev, { 
              type: 'system', 
              content: '❌ Whisper model failed to load. Please refresh the page to try again.' 
            }]);
          }}
        />
      </div>
      
      <div className="chatbot-header">
        <div className="header-content" onClick={() => setIsMinimized(!isMinimized)}>
          <div className="bot-avatar">🤖</div>
          <div className="header-text">
            <h4>AI Assistant</h4>
            <div className="model-status">
                <span className={`status-dot ${!modelsLoading.phi ? (phiModel === 'fallback' ? 'fallback' : 'loaded') : 'loading'}`}></span>
                <span className={`status-dot ${!modelsLoading.kokoro ? (kokoroModel === 'browser-tts' ? 'fallback' : 'loaded') : 'loading'}`}></span>
                <span className={`status-dot ${!modelsLoading.whisper ? (whisperModel ? 'loaded' : 'error') : 'loading'}`}></span>
                {modelsLoading.phi || modelsLoading.kokoro || modelsLoading.whisper ? 'Loading...' : 
                  (phiModel === 'fallback' || kokoroModel === 'browser-tts' || !whisperModel ? 'Partial Mode' : 'Ready')}
              </div>
          </div>
        </div>
        <div className="close-btn" onClick={() => setIsMinimized(!isMinimized)}>
          ✕
        </div>
      </div>

      {!isMinimized && (
        <>
          <div className="chat-window">
            {messages.map((message, index) => (
              <div key={index} className={`message ${message.type}`}>
                <div className="message-content">
                  {message.content}
                  {kokoroModel && (
                    <div className="message-controls">
                      <button 
                        className="speak-btn"
                        onClick={() => handleSpeak(message.content)}
                        title="Speak this message"
                        disabled={isSpeaking}
                      >
                        🔈
                      </button>
                      {isSpeaking && (
                        <button 
                          className="stop-speak-btn"
                          onClick={handleStopSpeaking}
                          title="Stop speaking"
                        >
                          ⏹️
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            ))}
            <div ref={messagesEndRef} />
          </div>

          <div className="chat-input-container">
            <div className="input-controls">
              <button
                onClick={handleVoiceInput}
                className={`voice-btn ${isRecording ? 'recording' : ''} ${!whisperModel ? 'disabled' : ''} whisper-enabled`}
                disabled={!whisperModel}
                title={
                  isRecording 
                    ? 'Stop Whisper recording'
                    : 'Start Whisper voice input'
                }
              >
                {isRecording ? (
                  <div className="recording-indicator">
                    <span className="pulse-dot"></span>
                    🎙️
                  </div>
                ) : (
                  <div className="voice-icon">
                    🎙️
                    <span className="whisper-badge">W</span>
                  </div>
                )}
              </button>
              <textarea
                  value={speechText || input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyPress={handleKeyPress}
                  placeholder={isListening ? "Listening..." : "Type your message or use voice input..."}
                  className={`chat-input ${isListening ? 'listening' : ''}`}
                  rows="2"
                />
              <button 
                onClick={() => {
                  setInput('');
                  setSpeechText('');
                }}
                className="clear-btn"
                disabled={!input.trim() && !speechText.trim()}
                title="Clear text"
              >
                🗑️
              </button>
              <button 
                onClick={handleSend}
                className="send-btn"
                disabled={!input.trim()}
              >
                ➤
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
