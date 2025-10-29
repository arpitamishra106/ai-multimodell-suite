import React from "react";
import { Link } from "react-router-dom";
import "./Navbar.css";

export default function Navbar() {
  return (
    <nav className="navbar">
      <h2 className="logo">AI Fusion Hub</h2>
      <ul>
        <li><Link to="/">Home</Link></li>
        <li><Link to="/phi">Phi Chat</Link></li>
        <li><Link to="/whisper">Speech to Text</Link></li>
        <li><Link to="/kokoro">Text to Speech</Link></li>
        <li><Link to="/about">About</Link></li>
      </ul>
    </nav>
  );
}
