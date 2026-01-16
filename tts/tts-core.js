
let ttsState = {
  isPlaying: false,
  isPaused: false,
  currentUtterance: null,
  availableVoices: [],
  selectedVoice: null,
  rate: 1.0,
  pitch: 1.0,
  volume: 1.0,
  currentEffect: "normal",
  smartPunctuation: true,
  currentSentence: 0,
  totalSentences: 0,
};

// Voice Effects Lib
const voiceEffects = {
  normal: {
    name: "Normal",
    icon: "🎙️",
    apply: (utterance) => {
      utterance.rate = ttsState.rate;
      utterance.pitch = ttsState.pitch;
    },
  },
  robot: {
    name: "Robot",
    icon: "🤖",
    apply: (utterance) => {
      utterance.pitch = 0.5;
      utterance.rate = ttsState.rate * 0.9;
    },
  },
  storyteller: {
    name: "Storyteller",
    icon: "📖",
    apply: (utterance) => {
      utterance.pitch = 1.3;
      utterance.rate = ttsState.rate * 0.85;
      utterance.volume = ttsState.volume * 1.1;
    },
  },
  dramatic: {
    name: "Dramatic",
    icon: "🎭",
    apply: (utterance) => {
      utterance.pitch = 1.1;
      utterance.rate = ttsState.rate * 0.7;
      // Add pauses for dramatic effect
      utterance.text = addDramaticPauses(utterance.text);
    },
  },
  news: {
    name: "News Anchor",
    icon: "📰",
    apply: (utterance) => {
      utterance.pitch = 1.0;
      utterance.rate = ttsState.rate * 1.1;
      utterance.volume = ttsState.volume * 0.9;
    },
  },
  whisper: {
    name: "Whisper",
    icon: "👁️",
    apply: (utterance) => {
      utterance.pitch = 1.4;
      utterance.rate = ttsState.rate * 0.8;
      utterance.volume = ttsState.volume * 0.7;
    },
  },
};

const punctuationDelays = {
  ".": 350, // Full stop
  "!": 400, // Exclamation
  "?": 400, // Question
  ",": 200, // Comma
  ";": 250, // Semicolon
  ":": 200, // Colon
  "\n": 300, // New line
  "-": 150, // Dash
};

function addDramaticPauses(text) {
  // Add SSML-like tags for dramatic pauses
  const sentences = text.split(/([.!?])/g);
  let result = "";

  for (let i = 0; i < sentences.length; i += 2) {
    result += sentences[i] + (sentences[i + 1] || "");
    if (sentences[i + 1] === "!" || sentences[i + 1] === "?") {
      result += " [[pause:500]]";
    }
  }

  return result.replace(/\[\[pause:(\d+)\]\]/g, (match, ms) => {
    return ` [[slower]]${parseInt(ms)}ms[[normal]]`;
  });
}

function speakTextWithEffects(text, options = {}) {
  if (!speechSynthesis) {
    console.error("TTS not available");
    return null;
  }

  stopSpeech();

  let processedText = text;

  // apply smart punctuation processing
  if (ttsState.smartPunctuation) {
    processedText = preprocessTextForSmartReading(text);
    ttsState.totalSentences = (processedText.match(/[.!?]/g) || []).length;
    ttsState.currentSentence = 0;
  }

  const utterance = new SpeechSynthesisUtterance(processedText);

  // apply base settings
  utterance.voice = options.voice || ttsState.selectedVoice;
  utterance.rate = options.rate || ttsState.rate;
  utterance.pitch = options.pitch || ttsState.pitch;
  utterance.volume = options.volume || ttsState.volume;


  if (voiceEffects[ttsState.currentEffect]) {
    voiceEffects[ttsState.currentEffect].apply(utterance);
  }

  utterance.onstart = () => {
    ttsState.isPlaying = true;
    ttsState.isPaused = false;
    ttsState.currentUtterance = utterance;
    updateEnhancedUI("playing");
  };

  utterance.onend = () => {
    ttsState.isPlaying = false;
    ttsState.isPaused = false;
    ttsState.currentUtterance = null;
    ttsState.currentSentence = 0;
    updateEnhancedUI("stopped");
  };

  utterance.onpause = () => {
    ttsState.isPaused = true;
    updateEnhancedUI("paused");
  };

  utterance.onresume = () => {
    ttsState.isPaused = false;
    updateEnhancedUI("playing");
  };


  if (ttsState.smartPunctuation) {
    let currentCharPosition = 0;
    const sentences = text.split(/([.!?]+)/g).filter((s) => s.trim());
    let sentenceBoundaries = [];

  
    let charCount = 0;
    sentences.forEach((sentence) => {
      sentenceBoundaries.push(charCount);
      charCount += sentence.length;
    });

    utterance.onboundary = (event) => {
      if (event.name === "word") {
        currentCharPosition = event.charIndex + event.charLength;

  
        const nextSentenceIndex = sentenceBoundaries.findIndex(
          (boundary) =>
            currentCharPosition >= boundary &&
            currentCharPosition < boundary + 50
        );

        if (
          nextSentenceIndex > -1 &&
          nextSentenceIndex !== ttsState.currentSentence
        ) {
          ttsState.currentSentence = nextSentenceIndex;

          // update UI
          const progressPercent =
            (ttsState.currentSentence / sentenceBoundaries.length) * 100;
          const progressFill = document.getElementById("tts-progress-fill");
          const progressText = document.getElementById("progress-text");

          if (progressFill) progressFill.style.width = `${progressPercent}%`;
          if (progressText)
            progressText.textContent = `${Math.round(progressPercent)}%`;

          // update active sentence in navigator
          const sentenceItems = document.querySelectorAll(".sentence-item");
          sentenceItems.forEach((item, index) => {
            if (index === ttsState.currentSentence) {
              item.classList.add("active");
              item.scrollIntoView({ behavior: "smooth", block: "nearest" });
            } else {
              item.classList.remove("active");
            }
          });
        }
      }
    };
  }

  speechSynthesis.speak(utterance);
  return utterance;
}

function updateSentenceProgress() {
  if (ttsState.totalSentences === 0) return;

  const progressPercent =
    (ttsState.currentSentence / ttsState.totalSentences) * 100;

  // update progress bar
  const progressFill = document.getElementById("tts-progress-fill");
  const progressText = document.getElementById("progress-text");

  if (progressFill) {
    progressFill.style.width = `${progressPercent}%`;
  }

  if (progressText) {
    progressText.textContent = `${Math.round(progressPercent)}%`;
  }

  // update sentence navigation
  const sentenceItems = document.querySelectorAll(".sentence-item");
  sentenceItems.forEach((item, index) => {
    const sentenceIndex = parseInt(item.dataset.index);
    if (sentenceIndex < ttsState.currentSentence) {
      item.classList.add("completed");
      item.classList.remove("active");
    } else if (sentenceIndex === ttsState.currentSentence) {
      item.classList.add("active");
      item.classList.remove("completed");
    } else {
      item.classList.remove("active", "completed");
    }
  });

  // update word count 
  updateWordCountProgress();
}


function updateWordCountProgress() {

  if (ttsState.totalSentences > 0) {
    const wordsPerSentence = 15;
    const wordsCompleted = ttsState.currentSentence * wordsPerSentence;

    const wordCountElement = document.getElementById("word-count-progress");
    if (wordCountElement) {
      wordCountElement.textContent = `${wordsCompleted}+ words`;
    }
  }
}

function preprocessTextForSmartReading(text) {
  if (!ttsState.smartPunctuation) {
    return text; 
  }

  let cleanText = text.replace(
    /\[\[(pause|shortpause|longpause|slower|normal)\]\]/g,
    ""
  );

  // remove any Ssml like tags if present
  cleanText = cleanText.replace(/<break[^>]*>/gi, "");

  // remove extra whitespace that might cause issue
  cleanText = cleanText.replace(/\s+/g, " ").trim();

  return cleanText;
}


// init TTS Voice
function initTTS() {
  return new Promise((resolve) => {
    if (!("speechSynthesis" in window)) {
      console.warn("TTS not supported");
      resolve(false);
      return;
    }

    // Load voices
    const voices = speechSynthesis.getVoices();
    if (voices.length > 0) {
      ttsState.availableVoices = voices;
      ttsState.selectedVoice = voices.find((v) => v.default) || voices[0];
      resolve(true);
    } else {
      speechSynthesis.onvoiceschanged = () => {
        const updatedVoices = speechSynthesis.getVoices();
        ttsState.availableVoices = updatedVoices;
        ttsState.selectedVoice =
          updatedVoices.find((v) => v.default) || updatedVoices[0];
        resolve(true);
      };
    }
  });
}

// control Functions
function pauseSpeech() {
  if (speechSynthesis.speaking) {
    speechSynthesis.pause();
    ttsState.isPaused = true;
  }
}

function resumeSpeech() {
  if (speechSynthesis.paused) {
    speechSynthesis.resume();
    ttsState.isPaused = false;
  }
}

function stopSpeech() {
  speechSynthesis.cancel();
  ttsState.isPlaying = false;
  ttsState.isPaused = false;
  ttsState.currentUtterance = null;
}



// Settings Functions
function setVoice(voiceName) {
  const voice = ttsState.availableVoices.find((v) => v.name === voiceName);
  if (voice) {
    ttsState.selectedVoice = voice;
    if (ttsState.currentUtterance) {
      ttsState.currentUtterance.voice = voice;
    }
  }
}

// Set voice effect
function setVoiceEffect(effectName) {
  if (voiceEffects[effectName]) {
    ttsState.currentEffect = effectName;
    if (ttsState.currentUtterance) {
      // Reapply effect to current utterance
      voiceEffects[effectName].apply(ttsState.currentUtterance);
    }
    return true;
  }
  return false;
}

// Toggle smart punctuation
function toggleSmartPunctuation() {
  ttsState.smartPunctuation = !ttsState.smartPunctuation;
  return ttsState.smartPunctuation;
}

// Sentence navigation
function jumpToSentence(sentenceIndex) {
  if (!ttsState.smartPunctuation) return;

  ttsState.currentSentence = Math.max(
    0,
    Math.min(sentenceIndex, ttsState.totalSentences - 1)
  );

  if (ttsState.isPlaying) {
    console.log(`Jumping to sentence ${sentenceIndex + 1}`);
  }
}

function setRate(newRate) {
  ttsState.rate = Math.max(0.1, Math.min(10, newRate));
  if (ttsState.currentUtterance) {
    ttsState.currentUtterance.rate = ttsState.rate;
  }
}

function setPitch(newPitch) {
  ttsState.pitch = Math.max(0, Math.min(2, newPitch));
  if (ttsState.currentUtterance) {
    ttsState.currentUtterance.pitch = ttsState.pitch;
  }
}

function setVolume(newVolume) {
  ttsState.volume = Math.max(0, Math.min(1, newVolume));
  if (ttsState.currentUtterance) {
    ttsState.currentUtterance.volume = ttsState.volume;
  }
}


function getVoicesByLanguage(lang = "en") {
  return ttsState.availableVoices.filter((voice) =>
    voice.lang.startsWith(lang)
  );
}

// get current state
function getTTSState() {
  return { ...ttsState };
}

// text processing utilities
function extractReadableText(htmlString) {
  const tempDiv = document.createElement("div");
  tempDiv.innerHTML = htmlString;

  // remove script and style tags
  const scripts = tempDiv.querySelectorAll("script, style");
  scripts.forEach((el) => el.remove());

  // get text and clean it
  return tempDiv.textContent.replace(/\s+/g, " ").trim();
}

function splitTextForChunkedReading(text, chunkSize = 200) {
  const sentences = text.match(/[^.!?]+[.!?]+/g) || [text];
  const chunks = [];
  let currentChunk = "";

  for (const sentence of sentences) {
    if ((currentChunk + sentence).length <= chunkSize) {
      currentChunk += sentence;
    } else {
      if (currentChunk) chunks.push(currentChunk.trim());
      currentChunk = sentence;
    }
  }

  if (currentChunk) chunks.push(currentChunk.trim());
  return chunks;
}
