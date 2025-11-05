import { AIEngine } from "./ai-engine.js";

class AIMultimodelWidget extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
  }

  connectedCallback() {
    this.shadowRoot.innerHTML = `
      <style>
        :host {
          display: block;
          max-width: 400px;
          font-family: system-ui, sans-serif;
          border: 1px solid #ccc;
          border-radius: 12px;
          padding: 16px;
          box-shadow: 0 4px 12px rgba(0,0,0,0.1);
        }
        h3 {
          text-align: center;
          margin-top: 0;
        }
        textarea {
          width: 100%;
          height: 80px;
          padding: 8px;
          border-radius: 8px;
          border: 1px solid #ccc;
          resize: none;
        }
        button {
          margin-top: 10px;
          width: 100%;
          background-color: #4A90E2;
          color: white;
          border: none;
          border-radius: 8px;
          padding: 10px;
          cursor: pointer;
          font-size: 1rem;
        }
        button:hover {
          background-color: #357ABD;
        }
        .result {
          margin-top: 15px;
          padding: 10px;
          border-radius: 8px;
          background: #f9f9f9;
          min-height: 50px;
          white-space: pre-wrap;
        }
      </style>

      <h3>AI Multimodel Suite</h3>
      <textarea id="userInput" placeholder="Type something..."></textarea>
      <button id="runBtn">Run</button>
      <div class="result" id="result"></div>
    `;

    const runBtn = this.shadowRoot.getElementById("runBtn");
    const input = this.shadowRoot.getElementById("userInput");
    const resultDiv = this.shadowRoot.getElementById("result");

    runBtn.addEventListener("click", async () => {
      const text = input.value.trim();
      if (!text) {
        resultDiv.textContent = "Please enter text first.";
        return;
      }

      resultDiv.textContent = "Processing...";
      try {
        const response = await AIEngine.generateText(text);
        resultDiv.textContent = response;
        await AIEngine.speak(response); // uses Kokoro for TTS
      } catch (err) {
        resultDiv.textContent = "Error: " + err.message;
      }
    });
  }
}

// Register custom element
customElements.define("ai-multimodel-widget", AIMultimodelWidget);
