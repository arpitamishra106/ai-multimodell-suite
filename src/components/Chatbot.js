import React, { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { getPhiEngine } from "../workers/phiEngine";
import { KokoroTTS } from "kokoro-js";
import WhisperSTT from "./WhisperSTT";
import "./chatbot.css";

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
  const [useWhisper, setUseWhisper] = useState(false);
  const currentAudioRef = useRef(null); // Track current audio for stopping
  
  // Model states
  const [phiModel, setPhiModel] = useState(null);
  const [kokoroModel, setKokoroModel] = useState(null);
  const [modelsLoading, setModelsLoading] = useState({
    phi: true,
    kokoro: true,
    whisper: true
  });
  const [speechSupported, setSpeechSupported] = useState(false);
  
  const navigate = useNavigate();
  const messagesEndRef = useRef(null);
  const recognitionRef = useRef(null);

  // Initialize AI models
  useEffect(() => {
    const loadModels = async () => {
      // Show initial loading notification
      setMessages(prev => [...prev, { 
        type: 'system', 
        content: '🔄 Loading AI models... This may take a moment. If models fail to load, I\'ll switch to offline mode with full functionality.' 
      }]);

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
            setMessages(prev => [...prev, { 
              type: 'system', 
              content: `✅ Phi-3 model loaded successfully! Full AI capabilities are now available.` 
            }]);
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

  // Initialize speech recognition
  useEffect(() => {
    if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
      setSpeechSupported(true);
      const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
      const recognition = new SpeechRecognition();
      
      recognition.continuous = false;
      recognition.interimResults = true;
      recognition.lang = 'en-US';
      
      recognition.onstart = () => {
        setIsListening(true);
        setIsRecording(true);
      };
      
      recognition.onresult = (event) => {
        let interimTranscript = '';
        let finalTranscript = '';
        
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const transcript = event.results[i][0].transcript;
          if (event.results[i].isFinal) {
            finalTranscript += transcript;
          } else {
            interimTranscript += transcript;
          }
        }
        
        setSpeechText(finalTranscript || interimTranscript);
        
        if (finalTranscript) {
          setInput(finalTranscript);
          setSpeechText('');
        }
      };
      
      recognition.onerror = (event) => {
        console.error('Speech recognition error:', event.error);
        setIsListening(false);
        setIsRecording(false);
        setSpeechText('');
      };
      
      recognition.onend = () => {
        setIsListening(false);
        setIsRecording(false);
        setSpeechText('');
      };
      
      recognitionRef.current = recognition;
      window.speechRecognition = recognition;
      setModelsLoading(prev => ({ ...prev, whisper: false }));
    }
    else {
      // No browser STT; stop loading indicator and mark fallback
      setSpeechSupported(false);
      setModelsLoading(prev => ({ ...prev, whisper: false }));
    }
  }, []);

  const handleSend = async () => {
    if (!input.trim()) return;

    const userMessage = { type: 'user', content: input };
    setMessages(prev => [...prev, userMessage]);
    
    const userInput = input.toLowerCase();
    setInput("");

    // Navigation commands
    if (userInput.includes("home")) {
      navigate("/");
      const botReply = { type: 'bot', content: "Navigating to Home Page 🏠" };
      setMessages(prev => [...prev, botReply]);
      return;
    } else if (userInput.includes("phi")) {
      navigate("/phi");
      const botReply = { type: 'bot', content: "Opening Phi Chat 🤖" };
      setMessages(prev => [...prev, botReply]);
      return;
    } else if (userInput.includes("whisper")) {
      navigate("/whisper");
      const botReply = { type: 'bot', content: "Opening Whisper (Speech to Text) 🎤" };
      setMessages(prev => [...prev, botReply]);
      return;
    } else if (userInput.includes("kokoro")) {
      navigate("/kokoro");
      const botReply = { type: 'bot', content: "Opening Kokoro TTS 🗣️" };
      setMessages(prev => [...prev, botReply]);
      return;
    } else if (userInput.includes("about")) {
      navigate("/about");
      const botReply = { type: 'bot', content: "Taking you to About Page ℹ️" };
      setMessages(prev => [...prev, botReply]);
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
        
        botReply = {
          type: 'bot',
          content: reply.choices[0].message.content
        };
      }
      
      setMessages(prev => [...prev, botReply]);
      
      // Auto-speak the response if TTS is available
      if (kokoroModel) {
        setTimeout(() => handleSpeak(botReply.content), 500);
      }
    } catch (error) {
      console.error("Error generating response:", error);
      const errorReply = {
        type: 'bot',
        content: "I encountered an error while processing your request. Please try again or use voice commands for navigation."
      };
      setMessages(prev => [...prev, errorReply]);
    }
  };

  const startVoiceInput = async () => {
    console.log('Starting voice input - useWhisper:', useWhisper, 'whisperModel:', !!whisperModel);
    
    if (useWhisper && whisperModel) {
      // Use Whisper for voice input
      try {
        console.log('Using Whisper for voice input');
        setIsListening(true);
        setIsRecording(true);
        
        // Start recording with Whisper
        const stream = await navigator.mediaDevices.getUserMedia({ 
          audio: { 
            sampleRate: 16000,
            channelCount: 1,
            echoCancellation: true,
            noiseSuppression: true
          } 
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
          
          console.log('Using alternative MIME type:', mimeType);
        }
        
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

              // Convert blob to Float32Array for Whisper
              const arrayBuffer = await audioBlob.arrayBuffer();
              console.log("📊 Audio buffer details:", {
                byteLength: arrayBuffer.byteLength,
                sizeInKB: (arrayBuffer.byteLength / 1024).toFixed(2)
              });

              const audioContext = new (window.AudioContext || window.webkitAudioContext)();
              const audioBuffer = await audioContext.decodeAudioData(arrayBuffer);
              
              console.log("🔊 Decoded audio buffer:", {
                sampleRate: audioBuffer.sampleRate,
                numberOfChannels: audioBuffer.numberOfChannels,
                duration: audioBuffer.duration.toFixed(2) + 's',
                length: audioBuffer.length
              });

              // Get audio data as Float32Array (mono channel)
              const audioData = audioBuffer.getChannelData(0);
              
              console.log("📈 Audio data for Whisper:", {
                type: audioData.constructor.name,
                length: audioData.length,
                duration: (audioData.length / audioBuffer.sampleRate).toFixed(2) + 's',
                firstSamples: Array.from(audioData.slice(0, 5)),
                maxAmplitude: Math.max(...audioData),
                minAmplitude: Math.min(...audioData)
              });

              // Validate Whisper model before transcription
              if (!whisperModel || typeof whisperModel.transcribe !== 'function') {
                throw new Error('Whisper model not properly initialized or missing transcribe method');
              }

              console.log("🚀 Calling Whisper transcribe...");
              const result = await whisperModel.transcribe(audioData);
              
              console.log("📝 Whisper transcription result:", {
                result,
                resultType: typeof result,
                hasText: !!(result?.text),
                text: result?.text || result || 'No text found'
              });

              const transcriptionText = result?.text || result || '';
              
              if (!transcriptionText.trim()) {
                console.warn("⚠️ Empty transcription result, falling back to browser STT");
                fallbackToWebSpeech();
                return;
              }

              // Update UI with transcription
              setSpeechText(transcriptionText);
              setInput(transcriptionText);
              setMessages(prev => [...prev, { 
                type: 'system', 
                content: `🎤 Whisper heard: "${transcriptionText}"` 
              }]);
              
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
                content: '❌ Whisper transcription failed. Trying browser STT...' 
              }]);
              
              // Fallback to browser speech recognition
              fallbackToWebSpeech();
            }
          
          // Stop all tracks
          stream.getTracks().forEach(track => track.stop());
          setIsListening(false);
          setIsRecording(false);
        };
        
        // Store recorder reference for stopping
        recognitionRef.current = mediaRecorder;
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
        // Fallback to browser STT
        fallbackToWebSpeech();
      }
    } else {
      // Fallback to browser speech recognition
      console.log('Using browser STT as fallback');
      fallbackToWebSpeech();
    }
  };

  const fallbackToWebSpeech = () => {
    if (!speechSupported) {
      console.warn('Speech recognition not supported');
      setMessages(prev => [...prev, { 
        type: 'system', 
        content: '❌ Speech recognition not supported in this browser.' 
      }]);
      return;
    }

    try {
      // Ensure recognition is properly initialized
      if (!recognitionRef.current) {
        console.error('Speech recognition not initialized');
        setMessages(prev => [...prev, { 
          type: 'system', 
          content: '❌ Speech recognition not available.' 
        }]);
        return;
      }
      
      // Check if recognition has start method
      if (typeof recognitionRef.current.start !== 'function') {
        console.error('Speech recognition start method not available');
        setMessages(prev => [...prev, { 
          type: 'system', 
          content: '❌ Speech recognition start method not available.' 
        }]);
        return;
      }
      
      // Check if already listening
      if (isListening) {
        console.log('Already listening, stopping first');
        recognitionRef.current.stop();
        setTimeout(() => {
          recognitionRef.current.start();
          setIsListening(true);
          setIsRecording(true);
        }, 100);
      } else {
        recognitionRef.current.start();
        setIsListening(true);
        setIsRecording(true);
      }
    } catch (error) {
      console.error('Error starting speech recognition:', error);
      setIsListening(false);
      setIsRecording(false);
      setMessages(prev => [...prev, { 
        type: 'system', 
        content: `❌ Speech recognition error: ${error.message}` 
      }]);
    }
  };

  const stopVoiceInput = () => {
    if (useWhisper && recognitionRef.current && recognitionRef.current.stop) {
      // Stop Whisper recording
      recognitionRef.current.stop();
    } else if (recognitionRef.current && recognitionRef.current.stop) {
      // Stop browser speech recognition
      recognitionRef.current.stop();
    }
    setIsListening(false);
    setIsRecording(false);
  };

  const handleVoiceInput = () => {
    // Prioritize Whisper if available, otherwise use browser STT
    if (useWhisper && whisperModel) {
      if (isRecording) {
        stopVoiceInput();
      } else {
        startVoiceInput();
      }
    } else if (speechSupported) {
      if (isRecording) {
        stopVoiceInput();
      } else {
        startVoiceInput();
      }
    } else {
      console.warn('No voice input method available');
      setMessages(prev => [...prev, { 
        type: 'system', 
        content: '❌ Voice input not available. Please check your microphone permissions or wait for models to load.' 
      }]);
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
            setUseWhisper(true);
            setModelsLoading(prev => ({ ...prev, whisper: false }));
            // Show success message
            setMessages(prev => [...prev, { 
              type: 'system', 
              content: '🎤 Whisper STT model loaded! Voice input now uses advanced speech recognition.' 
            }]);
          }}
          onTranscription={(text) => {
            console.log('Whisper transcription received:', text);
            setSpeechText(text);
            setInput(text);
          }}
          onError={(error) => {
            console.error('Whisper model error:', error);
            setUseWhisper(false);
            setModelsLoading(prev => ({ ...prev, whisper: false }));
            // Show fallback message
            setMessages(prev => [...prev, { 
              type: 'system', 
              content: '⚠️ Whisper model failed to load. Using browser speech recognition as fallback.' 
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
                <span className={`status-dot ${!modelsLoading.whisper ? (useWhisper ? 'loaded' : (speechSupported ? 'fallback' : 'error')) : 'loading'}`}></span>
                {modelsLoading.phi || modelsLoading.kokoro || modelsLoading.whisper ? 'Loading...' : 
                  (phiModel === 'fallback' || kokoroModel === 'browser-tts' || (!speechSupported && !useWhisper) ? 'Fallback Mode' : 'Ready')}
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
                className={`voice-btn ${isRecording ? 'recording' : ''} ${(!speechSupported && !useWhisper) ? 'disabled' : ''} ${useWhisper ? 'whisper-enabled' : ''}`}
                disabled={!speechSupported && !useWhisper}
                title={
                  isRecording 
                    ? (useWhisper ? 'Stop Whisper recording' : 'Stop recording')
                    : (useWhisper ? 'Start Whisper voice input' : 'Start voice input')
                }
              >
                {isRecording ? (
                  <div className="recording-indicator">
                    <span className="pulse-dot"></span>
                    {useWhisper ? '🎙️' : '🎤'}
                  </div>
                ) : (
                  <div className="voice-icon">
                    {useWhisper ? '🎙️' : '🎤'}
                    {useWhisper && <span className="whisper-badge">W</span>}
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
