import React from "react";
import PhiChat from "../components/PhiChat";
import "./PageStyle.css";

export default function PhiPage() {
  return (
    <div className="page-container">
      <h1 className="highlight">Phi-3 Mini Chat Model 🤖</h1>
      <p>
        Interact with <b>Phi-3 Mini (MLC)</b>, a lightweight yet capable LLM that runs entirely in your browser!
      </p>
      <PhiChat />
    </div>
  );
}
