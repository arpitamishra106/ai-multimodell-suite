// Page Content Extractor for Summarization
// This utility extracts content from different pages for AI summarization

export const pageContents = {
  about: {
    title: "About This Project",
    content: `The AI Fusion Hub is a unified frontend playground that demonstrates multiple on-device AI capabilities — including text generation, voice recognition, and speech synthesis.

It uses:
• Phi-3-mini-4k-instruct-q4f16_1-MLC — Local chat LLM for intelligent conversations
• Whisper-tiny — Speech-to-text transcription for voice input
• Kokoro-82M-v1.0-ONNX — Text-to-speech synthesis for natural voice output

Built entirely with React and runs fully in your browser (CPU only, no backend required). This project showcases the power of client-side AI processing without requiring server infrastructure.`
  },

  home: {
    title: "AI Multimodel Suite",
    content: `Experience the future of AI interaction with our unified intelligent assistant that combines text generation, speech recognition, and voice synthesis in one seamless interface.

Features:
• Phi-3 Mini Intelligence: Advanced conversational AI powered by Microsoft's Phi-3 model for intelligent responses and natural dialogue
• Voice Input (STT): Speak naturally and watch your words transform into text using advanced speech recognition technology
• Kokoro Voice Synthesis: High-quality text-to-speech powered by Kokoro TTS for natural-sounding voice responses

How to Interact:
1. Type your message or use voice input by clicking the microphone
2. The AI will process your request and provide intelligent responses
3. Listen to responses with natural voice synthesis
4. Enjoy seamless multimodal AI interaction`
  },

  phi: {
    title: "Phi-3 Mini Chat Model",
    content: `Interact with Phi-3 Mini (MLC), a lightweight yet capable LLM that runs entirely in your browser!

The Phi-3 Mini model is Microsoft's compact language model designed for efficient on-device processing. It provides:
• Intelligent conversational capabilities
• Fast response times
• Privacy-focused local processing
• No internet connection required after initial load
• Optimized for browser environments

This model can handle various tasks including answering questions, creative writing, code assistance, and general conversation while maintaining high performance in a compact form factor.`
  },

  kokoro: {
    title: "Kokoro 82M — Text to Speech",
    content: `Type any text below, and the Kokoro TTS model will generate lifelike speech using ONNX.

Kokoro TTS Features:
• High-quality voice synthesis
• Natural-sounding speech generation
• ONNX-based processing for browser compatibility
• Real-time text-to-speech conversion
• Multiple voice characteristics
• Efficient processing with 82M parameter model

The Kokoro model excels at producing human-like speech with proper intonation, rhythm, and clarity, making it ideal for accessibility features, content narration, and interactive applications.`
  },

  whisper: {
    title: "Whisper STT — Speech Recognition",
    content: `Experience advanced speech-to-text capabilities with OpenAI's Whisper model running directly in your browser.

Whisper STT Features:
• Accurate speech recognition
• Multiple language support
• Real-time transcription
• Noise-robust processing
• Browser-based processing
• No server required

The Whisper model provides state-of-the-art speech recognition capabilities, converting spoken words into accurate text transcriptions with support for various accents, languages, and audio conditions.`
  }
};

/**
 * Extract content for a specific page
 * @param {string} pageName - Name of the page (about, home, phi, kokoro, whisper)
 * @returns {object} Page content object with title and content
 */
export function getPageContent(pageName) {
  const normalizedName = pageName.toLowerCase().trim();
  return pageContents[normalizedName] || null;
}

/**
 * Get all available page names
 * @returns {string[]} Array of available page names
 */
export function getAvailablePages() {
  return Object.keys(pageContents);
}

/**
 * Search for pages containing specific keywords
 * @param {string} keywords - Keywords to search for
 * @returns {object[]} Array of matching page content objects
 */
export function searchPageContent(keywords) {
  const searchTerms = keywords.toLowerCase().split(' ');
  const results = [];

  Object.entries(pageContents).forEach(([pageName, pageData]) => {
    const searchText = `${pageData.title} ${pageData.content}`.toLowerCase();
    const matches = searchTerms.some(term => searchText.includes(term));
    
    if (matches) {
      results.push({
        pageName,
        ...pageData
      });
    }
  });

  return results;
}