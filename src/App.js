import React from "react";
import { BrowserRouter as Router, Routes, Route } from "react-router-dom";
import Home from "./pages/Home";
import PhiPage from "./pages/PhiPage";
import WhisperPage from "./pages/WhisperPage";
import KokoroPage from "./pages/KokoroPage";
import About from "./pages/About";
import Navbar from "./components/Navbar";
import Chatbot from "./components/Chatbot";
import "./App.css";

function App() {
  return (
    <Router>
      <div className="app-container">
        {/* Animated background particles */}
        <div className="background-particles">
          <div className="particle"></div>
          <div className="particle"></div>
          <div className="particle"></div>
          <div className="particle"></div>
          <div className="particle"></div>
          <div className="particle"></div>
        </div>
        
        <Navbar />
        
        <main className="main-content">
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/phi" element={<PhiPage />} />
            <Route path="/whisper" element={<WhisperPage />} />
            <Route path="/kokoro" element={<KokoroPage />} />
            <Route path="/about" element={<About />} />
          </Routes>
        </main>
        
        {/* Enhanced integrated chatbot */}
        <Chatbot />
        
        {/* Footer with branding */}
        <footer className="app-footer">
          <div className="footer-content">
            <p>AI Multimodel Suite - Powered by Advanced AI Technologies</p>
            <div className="tech-badges">
              <span className="tech-badge">Phi-3 Mini</span>
              <span className="tech-badge">Whisper STT</span>
              <span className="tech-badge">Kokoro TTS</span>
            </div>
          </div>
        </footer>
      </div>
    </Router>
  );
}

export default App;
