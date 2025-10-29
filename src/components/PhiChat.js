import React, { useEffect, useState } from "react";
import { getPhiEngine } from "../workers/phiEngine";

export default function PhiChat() {
  const [model, setModel] = useState(null);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");

  useEffect(() => {
    async function attachModel() {
      try {
        const engine = await getPhiEngine(console.log);
        setModel(engine);
      } catch (e) {
        console.error("Phi model initialization failed in PhiChat:", e);
      }
    }
    attachModel();
  }, []);

  const sendMessage = async () => {
    if (!model) return alert("Model not ready yet!");
    const reply = await model.chat.completions.create({
      messages: [{ role: "user", content: input }],
    });
    setMessages([...messages, { user: input, bot: reply.choices[0].message.content }]);
    setInput("");
  };

  return (
    <div>
      <h2>Phi-3 Chat Model</h2>
      <div>
        {messages.map((m, i) => (
          <p key={i}><b>You:</b> {m.user} <br /><b>Bot:</b> {m.bot}</p>
        ))}
      </div>
      <input value={input} onChange={(e) => setInput(e.target.value)} />
      <button onClick={sendMessage}>Send</button>
    </div>
  );
}
