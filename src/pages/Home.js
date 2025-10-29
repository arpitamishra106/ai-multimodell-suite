import React from "react";
import "./PageStyle.css";

export default function Home() {
  return (
    <div className="page-content">
      <h1>AI Multimodel Suite 🚀</h1>
      
      <div className="hero-section">
        <p className="hero-text">
          Experience the future of AI interaction with our unified intelligent assistant that combines 
          <strong> text generation</strong>, <strong>speech recognition</strong>, and <strong>voice synthesis</strong> 
          in one seamless interface.
        </p>
      </div>

      <div className="features-grid">
        <div className="feature-card">
          <div className="feature-icon">🧠</div>
          <h3>Phi-3 Mini Intelligence</h3>
          <p>Advanced conversational AI powered by Microsoft's Phi-3 model for intelligent responses and natural dialogue.</p>
          <div className="feature-status">
            <span className="status-indicator loading">●</span>
            <span>Loading in chatbot...</span>
          </div>
        </div>

        <div className="feature-card">
          <div className="feature-icon">🎤</div>
          <h3>Voice Input (STT)</h3>
          <p>Speak naturally and watch your words transform into text using advanced speech recognition technology.</p>
          <div className="feature-status">
            <span className="status-indicator ready">●</span>
            <span>Ready to use</span>
          </div>
        </div>

        <div className="feature-card">
          <div className="feature-icon">🗣️</div>
          <h3>Kokoro Voice Synthesis</h3>
          <p>High-quality text-to-speech powered by Kokoro TTS for natural-sounding voice responses.</p>
          <div className="feature-status">
            <span className="status-indicator loading">●</span>
            <span>Loading in chatbot...</span>
          </div>
        </div>
      </div>

      <div className="interaction-guide">
        <h2>How to Interact</h2>
        <div className="guide-grid">
          <div className="guide-item">
            <div className="guide-number">1</div>
            <div className="guide-content">
              <h4>Open the AI Assistant</h4>
              <p>Click on the chatbot in the bottom-right corner to start your AI-powered conversation.</p>
            </div>
          </div>
          
          <div className="guide-item">
            <div className="guide-number">2</div>
            <div className="guide-content">
              <h4>Type or Speak</h4>
              <p>Use the microphone button for voice input or type your message directly in the chat.</p>
            </div>
          </div>
          
          <div className="guide-item">
            <div className="guide-number">3</div>
            <div className="guide-content">
              <h4>Listen to Responses</h4>
              <p>Click the speaker icon next to AI responses to hear them spoken aloud with natural voice.</p>
            </div>
          </div>
        </div>
      </div>

      <div className="navigation-commands">
        <h3>Voice Navigation Commands</h3>
        <div className="commands-list">
          <div className="command-item">
            <span className="command">"Go to Phi Chat"</span>
            <span className="description">Access the dedicated Phi-3 chat interface</span>
          </div>
          <div className="command-item">
            <span className="command">"Open Whisper"</span>
            <span className="description">Try the standalone speech-to-text demo</span>
          </div>
          <div className="command-item">
            <span className="command">"Go to Kokoro"</span>
            <span className="description">Test the text-to-speech functionality</span>
          </div>
          <div className="command-item">
            <span className="command">"Show About"</span>
            <span className="description">Learn more about this project</span>
          </div>
        </div>
      </div>

      <div className="cta-section">
        <h3>Ready to Experience AI?</h3>
        <p>Start chatting with our AI assistant now! It can understand your voice, respond intelligently, and speak back to you.</p>
        <div className="cta-arrow">
          <span>👇 Look for the chatbot in the bottom-right corner</span>
        </div>
      </div>
    </div>
  );
}
