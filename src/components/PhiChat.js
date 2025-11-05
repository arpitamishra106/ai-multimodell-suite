import React, { useEffect, useState } from "react";
import { getPhiEngine } from "../workers/phiEngine";
import { getPageContent, getAvailablePages, searchPageContent } from "../utils/pageContentExtractor";
import './PhiChat.css';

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

  const processUserMessage = (userInput) => {
    const input = userInput.toLowerCase().trim();
    
    // Check for page listing requests
    if (input.includes('what pages') || input.includes('available pages') || input.includes('list pages')) {
      return {
        type: 'list_pages',
        isSummary: false
      };
    }
    
    // Check for summarization requests
    const summaryKeywords = ['summarize', 'summary', 'tell me about', 'details about', 'explain', 'describe'];
    const pageKeywords = ['about', 'home', 'phi', 'kokoro', 'whisper'];
    
    const hasSummaryKeyword = summaryKeywords.some(keyword => input.includes(keyword));
    const pageMatch = pageKeywords.find(page => input.includes(page));
    
    if (hasSummaryKeyword && pageMatch) {
      return {
        type: 'summarize',
        page: pageMatch,
        isSummary: true
      };
    }
    
    return {
      type: 'chat',
      isSummary: false
    };
  };

  const sendMessage = async () => {
    if (!model) return alert("Model not ready yet!");
    
    const processedMessage = processUserMessage(input);
    
    if (processedMessage.type === 'summarize') {
      // Handle page summarization
      const pageContent = getPageContent(processedMessage.page);
      if (pageContent) {
        const summarizationPrompt = `Please provide a comprehensive summary of the following page content:

Title: ${pageContent.title}
Content: ${pageContent.content}

Please summarize this information in a clear, concise manner that covers the key points and features mentioned.`;

        try {
          const reply = await model.chat.completions.create({
            messages: [{ role: "user", content: summarizationPrompt }],
          });
          
          const summary = reply.choices[0].message.content;
          setMessages([...messages, { 
            user: input, 
            bot: `📄 **${pageContent.title} Summary:**\n\n${summary}`,
            type: 'summary'
          }]);
        } catch (error) {
          console.error('Error generating summary:', error);
          setMessages([...messages, { 
            user: input, 
            bot: `❌ Sorry, I couldn't generate a summary for the ${processedMessage.page} page. Please try again.`,
            type: 'error'
          }]);
        }
      } else {
        setMessages([...messages, { 
          user: input, 
          bot: `❌ Sorry, I couldn't find information about the "${processedMessage.page}" page. Available pages are: ${getAvailablePages().join(', ')}.`,
          type: 'error'
        }]);
      }
    } else if (processedMessage.type === 'list_pages') {
      // Handle page listing
      const availablePages = getAvailablePages();
      const pageList = availablePages.map(page => {
        const content = getPageContent(page);
        return `• **${content.title}** (${page})`;
      }).join('\n');
      
      setMessages([...messages, { 
        user: input, 
        bot: `📋 **Available Pages for Summarization:**\n\n${pageList}\n\nYou can ask me to summarize any of these pages by saying something like "summarize the about page" or "tell me about the home page".`,
        type: 'info'
      }]);
    } else {
      // Handle regular chat
      try {
        const reply = await model.chat.completions.create({
          messages: [{ role: "user", content: input }],
        });
        setMessages([...messages, { 
          user: input, 
          bot: reply.choices[0].message.content,
          type: 'default'
        }]);
      } catch (error) {
        console.error('Error in chat:', error);
        setMessages([...messages, { 
          user: input, 
          bot: "❌ Sorry, I encountered an error processing your message. Please try again.",
          type: 'error'
        }]);
      }
    }
    
    setInput("");
  };

  return (
    <div>
      <h2>Phi-3 Chat Model</h2>
      <div className="chat-messages">
        {messages.map((m, i) => (
          <div key={i} className={`message-container ${m.type || 'default'}`}>
            <div className="user-message">
              <b>You:</b> {m.user}
            </div>
            <div className="bot-message">
              <b>Bot:</b> 
              <div className="bot-content" dangerouslySetInnerHTML={{
                __html: m.bot.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
                              .replace(/\n/g, '<br/>')
              }} />
            </div>
          </div>
        ))}
      </div>
      <div className="input-container">
        <input 
          value={input} 
          onChange={(e) => setInput(e.target.value)}
          onKeyPress={(e) => e.key === 'Enter' && sendMessage()}
          placeholder="Ask me anything or request page summaries (e.g., 'summarize about page')"
        />
        <button onClick={sendMessage} disabled={!model}>
          {model ? 'Send' : 'Loading...'}
        </button>
      </div>
      <div className="help-text">
        <small>
          💡 Try: "summarize about page", "tell me about home page", "what pages are available?"
        </small>
      </div>
    </div>
  );
}
