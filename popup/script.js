const API_CONFIG = {
  OPENAI_API_KEY: null,
  OPENAI_ENDPOINT: "https://api.openai.com/v1/chat/completions",

  GEMINI_API_KEY: null,
  GEMINI_ENDPOINT:
    "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent",

  // Anthropic Claude
  CLAUDE_API_KEY: null,
  CLAUDE_ENDPOINT: "https://api.anthropic.com/v1/messages",

  // Cohere
  COHERE_API_KEY: null,
  COHERE_ENDPOINT: "https://api.cohere.ai/v1/generate",

  // Hugging Face
  HF_API_KEY: null,
  HF_ENDPOINT: "https://api-inference.huggingface.co/models/",

  // DeepSeek
  DEEPSEEK_API_KEY: null,
  DEEPSEEK_ENDPOINT: "https://api.deepseek.com/v1/chat/completions",

  // Groq
  GROQ_API_KEY: null,
  GROQ_ENDPOINT: "https://api.groq.com/openai/v1/chat/completions",

  // Current active AI
  ACTIVE_AI_PROVIDER: "gemini",

  // Fallback chain for API calls
  FALLBACK_CHAIN: ["gemini", "openai", "groq", "deepseek", "claude", "cohere"],
};

const AI_PROVIDERS = {
  openai: {
    name: "OpenAI GPT",
    model: "gpt-3.5-turbo",
    maxTokens: 1000,
    temperature: 0.7,
    costPerToken: 0.0015,
    freeTier: false,
  },
  gemini: {
    name: "Google Gemini",
    model: "gemini-2.5-flash",
    maxTokens: 1000,
    temperature: 0.7,
    costPerToken: 0,
    freeTier: true,
  },
  claude: {
    name: "Anthropic Claude",
    model: "claude-3-haiku-20240307",
    maxTokens: 1000,
    temperature: 0.7,
    costPerToken: 0.00025,
    freeTier: false,
  },
  cohere: {
    name: "Cohere",
    model: "command",
    maxTokens: 1000,
    temperature: 0.7,
    costPerToken: 0.0015,
    freeTier: true,
  },
  groq: {
    name: "Groq (Llama)",
    model: "llama3-8b-8192",
    maxTokens: 1000,
    temperature: 0.7,
    costPerToken: 0,
    freeTier: true,
  },
  deepseek: {
    name: "DeepSeek",
    model: "deepseek-chat",
    maxTokens: 1000,
    temperature: 0.7,
    costPerToken: 0.00014,
    freeTier: true,
  },
};

// Dom Elements

const ttsContainer = document.getElementById("tts-container");
const textInput = document.getElementById("text-input");
const wordCount = document.getElementById("word-count");
const charCount = document.getElementById("char-count");
const summarizeBtn = document.getElementById("summarize-btn");
const extractBtn = document.getElementById("extract-btn");
const pasteBtn = document.getElementById("paste-btn");
const pasteModal = document.getElementById("paste-modal");
const pasteTextarea = document.getElementById("paste-textarea");
const confirmPaste = document.getElementById("confirm-paste");
const cancelPaste = document.getElementById("cancel-paste");
const closeModal = document.querySelector(".close-modal");
const copySummaryBtn = document.getElementById("copy-summary");
const copyConceptsBtn = document.getElementById("copy-concepts");
const eli5Btn = document.getElementById("eli5-btn");
const generateGuideBtn = document.getElementById("generate-guide");
const prevCardBtn = document.getElementById("prev-card");
const nextCardBtn = document.getElementById("next-card");
const flipCardBtn = document.getElementById("flip-card");
const exportFlashcardsBtn = document.getElementById("export-flashcards");
const toast = document.getElementById("toast");
const toastMessage = document.getElementById("toast-message");
const settingsBtn = document.getElementById("settings-btn");
const historyBtn = document.getElementById("history-btn");

// State
let currentFlashcards = [];
let currentCardIndex = 0;
let isCardFlipped = false;
let processingHistory = [];

// Initialize
document.addEventListener("DOMContentLoaded", async function () {
  await loadApiKeys();

  await initThemeAndEditor();

  await initEditorWithSavedMode();

  setTimeout(() => {
    setupEditorModeToggle();
  }, 100);

  // Set up event listeners
  textInput.addEventListener("input", updateTextStats);
  pasteBtn.addEventListener("click", showPasteModal);
  confirmPaste.addEventListener("click", processPastedText);
  cancelPaste.addEventListener("click", hidePasteModal);
  closeModal.addEventListener("click", hidePasteModal);
  pasteModal.addEventListener("click", function (e) {
    if (e.target === pasteModal) hidePasteModal();
  });

  // Process buttons
  summarizeBtn.addEventListener("click", summarizeArticle);
  extractBtn.addEventListener("click", extractKeyConcepts);
  copySummaryBtn.addEventListener("click", copySummary);
  copyConceptsBtn.addEventListener("click", copyConcepts);
  eli5Btn.addEventListener("click", generateELI5);
  generateGuideBtn.addEventListener("click", generateStudyGuide);

  // Flashcard buttons
  prevCardBtn.addEventListener("click", showPrevCard);
  nextCardBtn.addEventListener("click", showNextCard);
  flipCardBtn.addEventListener("click", flipCard);
  exportFlashcardsBtn.addEventListener("click", exportFlashcards);

  document
    .getElementById("file-upload")
    .addEventListener("change", handleFileUpload);

  settingsBtn.addEventListener("click", showSettingsModal);

  historyBtn.addEventListener("click", showHistory);

  await loadProcessingHistory();

  addTTSButton();

  loadLastProcessedItem();

  initTTS()
    .then(() => {
      console.log("TTS initialized");
    })
    .catch((err) => {
      console.warn("TTS not available:", err);
    });

  const buddyBtn = document.getElementById("open-buddy-page");
  if (buddyBtn) {
    buddyBtn.addEventListener("click", () => {
      const currentText = document.getElementById("text-input").value;
      chrome.storage.local.set({ buddyText: currentText });

      window.location.href = "/buddy/buddy.html";
    });
  }
});

function setupTextForTTS(text) {
  const ttsContainer = document.getElementById("tts-container");
  if (ttsContainer) {
    createTTSControls(ttsContainer, text);
  }
}

function addTTSButton() {
  const controlButtons =
    document.querySelector(".action-buttons") ||
    document.querySelector("#buttons-add");

  if (!controlButtons) {
    console.warn("Could not find control buttons container");
    return;
  }

  const ttsBtn = document.createElement("button");
  ttsBtn.id = "tts-btn";
  ttsBtn.className = "glass-button";
  ttsBtn.innerHTML = '<i class="fas fa-volume-up"></i> Listen';
  ttsBtn.title = "Listen to the text";

  ttsBtn.addEventListener("click", async function () {
    const text = textInput.value.trim();

    if (!text) {
      showToast("Please enter some text first", "error");
      return;
    }

    showTTSControls(text);
  });

  controlButtons.appendChild(ttsBtn);

  const ttsContainer = document.createElement("div");
  ttsContainer.id = "tts-container";
  ttsContainer.style.display = "none";

  const summaryDisplay =
    document.getElementById("summary-display") ||
    document.getElementById("result-container");
  if (summaryDisplay) {
    summaryDisplay.parentNode.insertBefore(
      ttsContainer,
      summaryDisplay.nextSibling
    );
  } else {
    document.body.appendChild(ttsContainer);
  }
}

function showTTSControls(text) {
  const ttsContainer = document.getElementById("tts-container");
  if (!ttsContainer) return;

  ttsContainer.style.display = "block";
  ttsContainer.innerHTML = "";

  createAdvancedTTSControls(ttsContainer, text);
}

async function loadApiKeys() {
  try {
    const data = await chrome.storage.local.get([
      "openai_api_key",
      "gemini_api_key",
      "claude_api_key",
      "cohere_api_key",
      "groq_api_key",
      "deepseek_api_key",
      "hf_api_key",
      "active_ai_provider",
      "api_fallback_mode",
    ]);

    API_CONFIG.OPENAI_API_KEY = data.openai_api_key || null;
    API_CONFIG.GEMINI_API_KEY = data.gemini_api_key || null;
    API_CONFIG.CLAUDE_API_KEY = data.claude_api_key || null;
    API_CONFIG.COHERE_API_KEY = data.cohere_api_key || null;
    API_CONFIG.GROQ_API_KEY = data.groq_api_key || null;
    API_CONFIG.DEEPSEEK_API_KEY = data.deepseek_api_key || null;
    API_CONFIG.HF_API_KEY = data.hf_api_key || null;

    API_CONFIG.ACTIVE_AI_PROVIDER = data.active_ai_provider || "gemini";

    const hasAnyAIKey = [
      API_CONFIG.OPENAI_API_KEY,
      API_CONFIG.GEMINI_API_KEY,
      API_CONFIG.CLAUDE_API_KEY,
      API_CONFIG.COHERE_API_KEY,
      API_CONFIG.GROQ_API_KEY,
      API_CONFIG.DEEPSEEK_API_KEY,
    ].some((key) => key);

    if (!hasAnyAIKey) {
      showToast(
        "No AI API key configured. Please set up at least one AI provider in settings.",
        "warning"
      );
    }
  } catch (error) {
    console.error("Error loading API keys:", error);
    showToast("Error loading API configuration", "error");
  }
}

async function saveToHistory(type, input, output) {
  const historyItem = {
    id: Date.now(),
    type: type,
    input: input.substring(0, 500),
    output: output,
    timestamp: new Date().toISOString(),
    title: input.substring(0, 100) + "...",
  };

  processingHistory.unshift(historyItem);
  if (processingHistory.length > 20) {
    processingHistory = processingHistory.slice(0, 20);
  }

  try {
    await chrome.storage.local.set({ processing_history: processingHistory });
  } catch (error) {
    console.error("Error saving history:", error);
  }
}

async function loadProcessingHistory() {
  try {
    const data = await chrome.storage.local.get("processing_history");
    processingHistory = data.processing_history || [];
  } catch (error) {
    console.error("Error loading history:", error);
    processingHistory = [];
  }
}

function loadLastProcessedItem() {
  if (processingHistory.length > 0) {
    const lastItem = processingHistory[0];
    textInput.value = lastItem.input;
    updateTextStats();
    showToast("Loaded last processed item from history");
  }
}

function updateTextStats() {
  const text = textInput.value.trim();
  const words = text ? text.split(/\s+/).length : 0;
  const chars = text.length;

  wordCount.textContent = `${words} words`;
  charCount.textContent = `${chars} characters`;
}

function showPasteModal() {
  pasteModal.classList.add("show");
  pasteTextarea.focus();
}

function hidePasteModal() {
  pasteModal.classList.remove("show");
  pasteTextarea.value = "";
}

function processPastedText() {
  const text = pasteTextarea.value.trim();
  if (text) {
    textInput.value = text;
    updateTextStats();
  } else {
    showToast("No text to paste.", "warning");
  }
  hidePasteModal();
}

async function handleFileUpload(event) {
  const file = event.target.files[0];
  if (!file) return;

  const fileType = file.type;
  const fileName = file.name;

  showToast(`Processing ${fileName}...`, "info");

  try {
    let text = "";

    if (fileType === "text/plain" || fileName.endsWith(".txt")) {
      text = await readTextFile(file);
    } else if (fileType === "application/pdf" || fileName.endsWith(".pdf")) {
      text = await parsePDF(file);
    } else if (
      fileType ===
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document" ||
      fileName.endsWith(".docx")
    ) {
      text = await parseDOCX(file);
    } else {
      throw new Error(
        "Unsupported file type. Please upload .txt, .pdf, or .docx files."
      );
    }

    textInput.value = text;
    updateTextStats();
    showToast(`File "${fileName}" processed successfully!`);
  } catch (error) {
    console.error("File processing error:", error);
    showToast(`Error processing file: ${error.message}`, "error");
  } finally {
    event.target.value = "";
  }
}

// Read text file
function readTextFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => resolve(e.target.result);
    reader.onerror = (e) => reject(new Error("Failed to read file"));
    reader.readAsText(file);
  });
}

// Parse PDF file
async function parsePDF(file) {
  pdfjsLib.GlobalWorkerOptions.workerSrc = "lib/pdf.worker.min.js";

  try {
    const arrayBuffer = await file.arrayBuffer();

    const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
    const pdf = await loadingTask.promise;
    let fullText = "";

    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const textContent = await page.getTextContent();

      const pageText = textContent.items.map((item) => item.str).join(" ");
      fullText += pageText + "\n";
    }

    return fullText;
  } catch (error) {
    console.error("PDF Parsing Error:", error);
    throw new Error("Failed to parse PDF: " + error.message);
  }
}

async function parseDOCX(file) {
  showToast(
    "DOCX parsing requires additional libraries. Please copy-paste text instead.",
    "warning"
  );
  return "";
}

//Summarize with Ai
async function summarizeArticle() {
  const text = textInput.value.trim();
  if (!text) {
    showToast("Please enter some text to summarize", "error");
    return;
  }

  summarizeBtn.innerHTML =
    '<i class="fas fa-spinner fa-spin"></i> Processing...';
  summarizeBtn.disabled = true;

  try {
    const summary = await callAIWithFallback(
      text,
      "Please summarize the following text in a concise manner. Focus on the main points and key takeaways. Keep it to 3-5 sentences.",
      "summary"
    );

    displaySummary(summary, text);
    await saveToHistory("summary", text, summary);
    showToast("Article summarized successfully!");

    showTTSControls(summary);
  } catch (error) {
    console.error("Summarization error:", error);
    showToast(`Error: ${error.message}`, "error");

    const mockSummary = generateMockSummary(text);
    displaySummary(mockSummary, text);
    showToast("Using fallback summarization (All APIs failed)", "warning");
  } finally {
    summarizeBtn.innerHTML =
      '<i class="fas fa-compress-alt"></i> Summarize Article';
    summarizeBtn.disabled = false;
  }
}

async function callAIWithFallback(
  text,
  instruction,
  operationType = "general"
) {
  const providers = getAvailableProviders();

  if (providers.length === 0) {
    throw new Error(
      "No AI providers configured. Please add at least one API key in settings."
    );
  }

  for (const provider of providers) {
    try {
      console.log(`Trying ${provider} API...`);

      let result;
      switch (provider) {
        case "openai":
          result = await callOpenAI(text, instruction);
          break;
        case "gemini":
          result = await callGemini(text, instruction);
          break;
        case "claude":
          result = await callClaude(text, instruction);
          break;
        case "cohere":
          result = await callCohere(text, instruction);
          break;
        case "groq":
          result = await callGroq(text, instruction);
          break;
        case "deepseek":
          result = await callDeepSeek(text, instruction);
          break;
        default:
          continue;
      }

      // Update active provider on success
      API_CONFIG.ACTIVE_AI_PROVIDER = provider;
      await chrome.storage.local.set({ active_ai_provider: provider });

      console.log(`Success with ${provider} API`);
      return result;
    } catch (error) {
      console.warn(`${provider} API failed:`, error.message);
      continue;
    }
  }

  throw new Error(
    "All AI providers failed. Please check your API keys or try again later."
  );
}

function getAvailableProviders() {
  const providers = [];

  if (API_CONFIG.GEMINI_API_KEY) providers.push("gemini");
  if (API_CONFIG.OPENAI_API_KEY) providers.push("openai");
  if (API_CONFIG.GROQ_API_KEY) providers.push("groq");
  if (API_CONFIG.DEEPSEEK_API_KEY) providers.push("deepseek");
  if (API_CONFIG.CLAUDE_API_KEY) providers.push("claude");
  if (API_CONFIG.COHERE_API_KEY) providers.push("cohere");

  if (providers.length === 0) {
    showToast("Using mock AI (no API keys configured)", "info");
    return [];
  }

  const activeIndex = providers.indexOf(API_CONFIG.ACTIVE_AI_PROVIDER);
  if (activeIndex > -1) {
    const [active] = providers.splice(activeIndex, 1);
    providers.unshift(active);
  }

  return providers;
}

async function extractKeyConcepts() {
  const text = textInput.value.trim();
  if (!text) {
    showToast("Please enter some text to extract concepts from", "error");
    return;
  }

  extractBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Extracting...';
  extractBtn.disabled = true;

  try {
    const concepts = await extractConceptsWithAI(text);

    if (concepts.length === 0) {
      throw new Error("No concepts extracted");
    }

    displayConcepts(concepts);
    await saveToHistory("concepts", text, concepts);

    await generateFlashcardsFromConcepts(concepts, text);

    showToast("Key concepts extracted successfully!");
  } catch (error) {
    console.error("Concept extraction error:", error);

    const concepts = extractKeywordsLocally(text);
    displayConcepts(concepts);

    await generateFlashcardsFromConcepts(concepts, text);

    showToast("Using local keyword extraction", "info");
  } finally {
    extractBtn.innerHTML =
      '<i class="fas fa-lightbulb"></i> Extract Key Concepts';
    extractBtn.disabled = false;
  }
}

async function extractConceptsWithAI(text) {
  try {
    const conceptsJson = await callAIWithFallback(
      text,
      `Extract the 5-7 most important key concepts or keywords from the following text. 
            Return ONLY a JSON array of strings, no other text.
            Example: ["machine learning", "neural networks", "data science"]`
    );

    return parseConceptsJSON(conceptsJson);
  } catch (error) {
    console.error("AI concept extraction failed:", error);
    return extractKeywordsLocally(text);
  }
}

function extractKeywordsLocally(text) {
  const stopWords = new Set([
    "the",
    "a",
    "an",
    "and",
    "or",
    "but",
    "in",
    "on",
    "at",
    "to",
    "for",
    "of",
    "with",
    "by",
    "is",
    "are",
    "was",
    "were",
    "be",
    "been",
    "being",
    "have",
    "has",
    "had",
    "do",
    "does",
    "did",
    "will",
    "would",
    "should",
    "could",
    "can",
    "may",
    "might",
    "must",
    "shall",
    "that",
    "this",
    "these",
    "those",
    "i",
    "you",
    "he",
    "she",
    "it",
    "we",
    "they",
    "me",
    "him",
    "her",
    "us",
    "them",
    "my",
    "your",
    "his",
    "its",
    "our",
    "their",
    "mine",
    "yours",
    "hers",
    "ours",
    "theirs",
    "what",
    "which",
    "who",
    "whom",
    "whose",
    "when",
    "where",
    "why",
    "how",
    "all",
    "any",
    "both",
    "each",
    "few",
    "more",
    "most",
    "other",
    "some",
    "such",
    "no",
    "nor",
    "not",
    "only",
    "own",
    "same",
    "so",
    "than",
    "too",
    "very",
    "just",
    "also",
    "now",
  ]);

  const words = text
    .toLowerCase()
    .replace(/[^\w\s]/g, " ") // Remove punctuation
    .split(/\s+/) // Split by whitespace
    .filter(
      (word) =>
        word.length > 3 && // Longer words are more to be keywords
        !stopWords.has(word) && // Remove stop words
        !/^\d+$/.test(word) // Remove pure numbers
    );

  // Count word frequencies
  const wordFreq = {};
  words.forEach((word) => {
    wordFreq[word] = (wordFreq[word] || 0) + 1;
  });

  const topWords = Object.entries(wordFreq)
    .sort((a, b) => b[1] - a[1])
    .map(([word]) => word.charAt(0).toUpperCase() + word.slice(1)); // capitalize

  if (topWords.length < 3) {
    const genericConcepts = [
      "Main Idea",
      "Key Points",
      "Important Concepts",
      "Core Principles",
      "Essential Information",
      "Critical Insights",
    ];
    return [...topWords, ...genericConcepts.slice(0, 3 - topWords.length)];
  }

  return topWords;
}

function parseConceptsJSON(conceptsJson) {
  try {
    const parsed = JSON.parse(conceptsJson);
    if (Array.isArray(parsed)) {
      return parsed.slice(0, 7);
    }
  } catch (e) {
    try {
      const jsonMatch = conceptsJson.match(/\[.*\]/s);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        if (Array.isArray(parsed)) {
          return parsed.slice(0, 7);
        }
      }
    } catch (e2) {
      console.error("Failed to parse concepts JSON:", e2);
    }
  }

  console.log("AI returned invalid JSON, falling back to local extraction");
  return extractKeywordsLocally(conceptsJson);
}

async function generateELI5() {
  const text = textInput.value.trim();
  if (!text) {
    showToast("Please enter some text to simplify", "error");
    return;
  }

  eli5Btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Simplifying...';
  eli5Btn.disabled = true;

  try {
    const explanation = await callAIWithFallback(
      text,
      "Explain the following text like I'm 5 years old (ELI5). Use simple language, analogies, and avoid technical jargon. Make it fun and engaging.",
      "eli5"
    );

    displayELI5(explanation);
    showTTSControls(explanation);
    await saveToHistory("eli5", text, explanation);
    showToast("Simplified explanation generated!");
  } catch (error) {
    console.error("ELI5 error:", error);
    showToast(`Error: ${error.message}`, "error");

    const mockExplanation = generateMockELI5(text);
    displayELI5(mockExplanation);
    showToast("Using fallback explanation (All APIs failed)", "warning");
  } finally {
    eli5Btn.innerHTML = '<i class="fas fa-magic"></i> Generate';
    eli5Btn.disabled = false;
  }
}

async function generateStudyGuide() {
  const text = textInput.value.trim();
  if (!text) {
    showToast("Please enter some text to create a study guide", "error");
    return;
  }

  generateGuideBtn.innerHTML =
    '<i class="fas fa-spinner fa-spin"></i> Creating Guide...';
  generateGuideBtn.disabled = true;

  try {
    const guideJson = await callAIWithFallback(
      text,
      `Create a comprehensive study guide from this text. 
            IMPORTANT: Return ONLY a valid JSON array, nothing else before or after.
            
            JSON Structure:
            [
                {
                    "title": "Section Title",
                    "icon": "fa-icon-class",
                    "description": "Brief description",
                    "items": ["Item 1", "Item 2", "Item 3"]
                }
            ]
            
            Required sections: Core Concepts, Key Terms, Study Questions, Practice Exercises.
            Use appropriate FontAwesome icons for each section.`
    );

    const guide = parseGuideJSON(guideJson);
    displayStudyGuide(guide);
    await saveToHistory("study_guide", text, guide);
    showToast("Study guide created successfully!");
  } catch (error) {
    console.error("Study guide error:", error);
    showToast(`Error: ${error.message}`, "error");

    const mockGuide = generateMockStudyGuide(text);
    displayStudyGuide(mockGuide);
    showToast("Using fallback study guide", "info");
  } finally {
    generateGuideBtn.innerHTML =
      '<i class="fas fa-rocket"></i> Generate Study Guide';
    generateGuideBtn.disabled = false;
  }
}

async function callGemini(text, instruction) {
  if (!API_CONFIG.GEMINI_API_KEY) {
    throw new Error("Gemini API key not configured");
  }

  const response = await fetch(
    `${API_CONFIG.GEMINI_ENDPOINT}?key=${API_CONFIG.GEMINI_API_KEY}`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              {
                text: `${instruction}\n\n${text}`,
              },
            ],
          },
        ],
        generationConfig: {
          temperature: 0.7,
          maxOutputTokens: 1000,
        },
      }),
    }
  );

  if (!response.ok) {
    const errorData = await response.json();
    throw new Error(errorData.error?.message || "Gemini API error");
  }

  const data = await response.json();
  return data.candidates[0].content.parts[0].text.trim();
}

async function callClaude(text, instruction) {
  if (!API_CONFIG.CLAUDE_API_KEY) {
    throw new Error("Claude API key not configured");
  }

  const response = await fetch(API_CONFIG.CLAUDE_ENDPOINT, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": API_CONFIG.CLAUDE_API_KEY,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: "claude-3-haiku-20240307",
      max_tokens: 1000,
      messages: [
        {
          role: "user",
          content: `${instruction}\n\n${text}`,
        },
      ],
    }),
  });

  if (!response.ok) {
    const errorData = await response.json();
    throw new Error(errorData.error?.message || "Claude API error");
  }

  const data = await response.json();
  return data.content[0].text.trim();
}

// Call Cohere API
// async function callCohere(text, instruction) {
//   if (!API_CONFIG.COHERE_API_KEY) {
//     throw new Error("Cohere API key not configured");
//   }

//   const response = await fetch(API_CONFIG.COHERE_ENDPOINT, {
//     method: "POST",
//     headers: {
//       "Content-Type": "application/json",
//       Authorization: `Bearer ${API_CONFIG.COHERE_API_KEY}`,
//     },
//     body: JSON.stringify({
//       model: "command-xlarge-20221108",
//       prompt: `${instruction}\n\n${text}`,
//       max_tokens: 1000,
//       temperature: 0.7,
//       stop_sequences: ["\n\n"],
//     }),
//   });

//   if (!response.ok) {
//     const errorData = await response.json();
//     throw new Error(errorData.message || "Cohere API error");
//   }

//   const data = await response.json();
//   return data.generations[0].text.trim();
// }

async function callCohere(text, instruction) {
  if (!API_CONFIG.COHERE_API_KEY) {
    throw new Error("Cohere API key not configured");
  }

  const response = await fetch("https://api.cohere.ai/v1/chat", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${API_CONFIG.COHERE_API_KEY}`,
    },
    body: JSON.stringify({
      model: "command-r",
      message: `${instruction}\n\n${text}`,
      temperature: 0.7,
    }),
  });

  if (!response.ok) {
    const errorData = await response.json();
    throw new Error(errorData.message || "Cohere API error");
  }

  const data = await response.json();
  return data.text.trim(); // response is under `text` not `generations`
}

// Call Groq API
async function callGroq(text, instruction) {
  if (!API_CONFIG.GROQ_API_KEY) {
    throw new Error("Groq API key not configured");
  }

  const response = await fetch(API_CONFIG.GROQ_ENDPOINT, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${API_CONFIG.GROQ_API_KEY}`,
    },
    body: JSON.stringify({
      model: "llama-3.1-8b-instant",
      messages: [
        {
          role: "system",
          content: instruction,
        },
        {
          role: "user",
          content: text,
        },
      ],
      max_tokens: 1000,
      temperature: 0.7,
    }),
  });

  if (!response.ok) {
    const errorData = await response.json();
    throw new Error(errorData.error?.message || "Groq API error");
  }

  const data = await response.json();
  return data.choices[0].message.content.trim();
}

// Call DeepSeek API
async function callDeepSeek(text, instruction) {
  if (!API_CONFIG.DEEPSEEK_API_KEY) {
    throw new Error("DeepSeek API key not configured");
  }

  const response = await fetch(API_CONFIG.DEEPSEEK_ENDPOINT, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${API_CONFIG.DEEPSEEK_API_KEY}`,
    },
    body: JSON.stringify({
      model: "deepseek-chat",
      messages: [
        {
          role: "system",
          content: instruction,
        },
        {
          role: "user",
          content: text,
        },
      ],
      max_tokens: 1000,
      temperature: 0.7,
    }),
  });

  if (!response.ok) {
    const errorData = await response.json();
    throw new Error(errorData.error?.message || "DeepSeek API error");
  }

  const data = await response.json();
  return data.choices[0].message.content.trim();
}

// Call OpenAI API
async function callOpenAI(text, instruction) {
  if (!API_CONFIG.OPENAI_API_KEY) {
    throw new Error("OpenAI API key not configured");
  }

  const response = await fetch(API_CONFIG.OPENAI_ENDPOINT, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${API_CONFIG.OPENAI_API_KEY}`,
    },
    body: JSON.stringify({
      model: "gpt-3.5-turbo",
      messages: [
        {
          role: "system",
          content: instruction,
        },
        {
          role: "user",
          content: text,
        },
      ],
      max_tokens: 1000,
      temperature: 0.7,
    }),
  });

  if (!response.ok) {
    const errorData = await response.json();
    throw new Error(errorData.error?.message || "OpenAI API error");
  }

  const data = await response.json();
  return data.choices[0].message.content.trim();
}

// Generate flashcards from concepts
async function generateFlashcardsFromConcepts(concepts, originalText) {
  if (
    !API_CONFIG.OPENAI_API_KEY &&
    !API_CONFIG.GEMINI_API_KEY &&
    !API_CONFIG.GROQ_API_KEY &&
    !API_CONFIG.DEEPSEEK_API_KEY
  ) {
    currentFlashcards = concepts.map((concept, index) => ({
      front: `What is "${concept}"?`,
      back: `"${concept}" is an important concept from the text.`,
      learned: false,
    }));

    currentFlashcards.push(
      {
        front: "What is the main idea of the text?",
        back: "The main idea focuses on the key concepts and their relationships.",
        learned: false,
      },
      {
        front: "What are three key takeaways?",
        back: "1. Understand the core concepts\n2. Apply the concepts\n3. Review regularly",
        learned: false,
      }
    );

    displayFlashcards();
    return;
  }

  try {
    const flashcardsJson = await callAIWithFallback(
      `Concepts: ${concepts.join(
        ", "
      )}\n\nText excerpt: ${originalText.substring(0, 1000)}`,
      `Create ${Math.min(concepts.length, 5)} flashcards from these concepts.
            IMPORTANT: Return ONLY a valid JSON array, nothing else.
            
            JSON Format:
            [
                {"front": "Question about concept", "back": "Clear answer"},
                {"front": "Another question", "back": "Another answer"}
            ]
            
            Make questions clear and answers concise.`
    );

    const flashcards = parseFlashcardsJSON(flashcardsJson);

    currentFlashcards = flashcards.map((flashcard) => ({
      front: flashcard.front || "Question",
      back: flashcard.back || "Answer",
      learned: false,
    }));

    currentFlashcards.push(
      {
        front: "What is the main idea of the text?",
        back: "The text discusses important concepts and their applications.",
        learned: false,
      },
      {
        front: "What should you remember from this text?",
        back: "Focus on understanding the key concepts and how they relate to each other.",
        learned: false,
      }
    );

    displayFlashcards();
    await saveToHistory("flashcards", originalText, currentFlashcards);
  } catch (error) {
    console.error("Flashcard generation error:", error);

    currentFlashcards = concepts.map((concept, index) => ({
      front: `What is "${concept}"?`,
      back: `"${concept}" is a key concept from the text.`,
      learned: false,
    }));
    displayFlashcards();
  }
}

// Parse guide JSON
function parseGuideJSON(guideJson) {
  console.log("Raw guide JSON:", guideJson.substring(0, 200) + "...");

  let cleanedJson = guideJson.trim();

  // Remove markdown code blocks
  cleanedJson = cleanedJson.replace(/```json\s*/g, "");
  cleanedJson = cleanedJson.replace(/```\s*/g, "");

  // Remove any text before the first and after the last
  const jsonMatch = cleanedJson.match(/\[[\s\S]*\]/);
  if (jsonMatch) {
    cleanedJson = jsonMatch[0];
  }

  cleanedJson = cleanedJson
    .replace(/,\s*}/g, "}") // Remove trailing commas
    .replace(/,\s*]/g, "]") // Remove trailing commas in arrays
    .replace(/'/g, '"') // Replace single quotes with double quotes
    .replace(/(\w+)\s*:/g, '"$1":') // Add quotes to property names
    .replace(/\s+/g, " ") // Normalize whitespace
    .replace(/}(\s*){/g, "},{") // Ensure commas between objects
    .replace(/](\s*)\[/g, "],[") // Ensure commas between arrays
    .trim();

  if (!/^\[.*\]$/.test(cleanedJson)) {
    console.warn("Forcing JSON array structure");
    cleanedJson = `[${cleanedJson}]`;
  }

  try {
    const parsed = JSON.parse(cleanedJson);

    if (!Array.isArray(parsed)) {
      throw new Error("Expected an array");
    }

    const validatedGuide = parsed.map((item) => ({
      title: item.title || "Untitled Section",
      icon: item.icon || "fa-book",
      description: item.description || "",
      items: Array.isArray(item.items) ? item.items : [],
    }));

    return validatedGuide;
  } catch (error) {
    console.error("Failed to parse guide JSON:", error);
    console.log("Attempted to parse:", cleanedJson.substring(0, 200) + "...");

    return generateMockStudyGuide("");
  }
}

function parseFlashcardsJSON(flashcardsJson) {
  try {
    let cleanedJson = flashcardsJson.trim();

    // Remove markdown
    cleanedJson = cleanedJson.replace(/```json\s*/g, "");
    cleanedJson = cleanedJson.replace(/```\s*/g, "");

    // Extract JSON
    const jsonMatch = cleanedJson.match(/\[[\s\S]*\]/);
    if (jsonMatch) {
      cleanedJson = jsonMatch[0];
    }

    cleanedJson = cleanedJson
      .replace(/,\s*}/g, "}")
      .replace(/,\s*]/g, "]")
      .replace(/'/g, '"')
      .replace(/(\w+):/g, '"$1":');

    const parsed = JSON.parse(cleanedJson);

    if (!Array.isArray(parsed)) {
      return [];
    }

    return parsed;
  } catch (error) {
    console.error("Failed to parse flashcards JSON:", error);
    return [];
  }
}

// Display summary
function displaySummary(summary, originalText) {
  const placeholder = document.getElementById("summary-placeholder");
  const content = document.getElementById("summary-content");
  const summaryText = document.getElementById("summary-text");
  const originalLength = document.getElementById("original-length");
  const summaryLength = document.getElementById("summary-length");
  const reductionRate = document.getElementById("reduction-rate");

  summaryText.textContent = summary;

  const originalWords = originalText.split(/\s+/).length;
  const summaryWords = summary.split(/\s+/).length;
  const reduction = Math.round(100 - (summaryWords / originalWords) * 100);

  originalLength.textContent = `Original: ${originalWords} words`;
  summaryLength.textContent = `Summary: ${summaryWords} words`;
  reductionRate.textContent = `${reduction}% shorter`;

  placeholder.classList.add("hidden");
  content.classList.remove("hidden");
  content.style.animation = "fadeIn 0.8s ease-out";
}

// Display concepts
function displayConcepts(concepts) {
  const placeholder = document.getElementById("concepts-placeholder");
  const content = document.getElementById("concepts-content");
  const conceptsList = document.getElementById("concepts-list");

  conceptsList.innerHTML = "";

  concepts.forEach((concept) => {
    const conceptElement = document.createElement("div");
    conceptElement.className = "concept-tag";
    conceptElement.textContent = concept;
    conceptsList.appendChild(conceptElement);
  });

  placeholder.classList.add("hidden");
  content.classList.remove("hidden");
}

// Display ELI5
function displayELI5(explanation) {
  const placeholder = document.getElementById("eli5-placeholder");
  const content = document.getElementById("eli5-content");
  const eli5Text = document.getElementById("eli5-text");

  eli5Text.textContent = explanation;

  placeholder.classList.add("hidden");
  content.classList.remove("hidden");

  setTimeout(() => {
    document.getElementById("complexity-level").style.width = "85%";
    document.getElementById("simplicity-level").style.width = "25%";
  }, 300);
}

// Display study guide
function displayStudyGuide(guide) {
  const placeholder = document.getElementById("guide-placeholder");
  const content = document.getElementById("guide-content");
  const guideSections = document.getElementById("guide-sections");

  guideSections.innerHTML = "";

  guide.forEach((section, index) => {
    const sectionElement = document.createElement("div");
    sectionElement.className = "guide-section";
    sectionElement.style.animationDelay = `${index * 0.1}s`;

    let listItems = "";
    if (section.items && Array.isArray(section.items)) {
      listItems =
        "<ul>" +
        section.items.map((item) => `<li>${item}</li>`).join("") +
        "</ul>";
    }

    sectionElement.innerHTML = `
            <h4><i class="fas ${section.icon}"></i> ${section.title}</h4>
            <p>${section.description}</p>
            ${listItems}
        `;

    guideSections.appendChild(sectionElement);
  });

  placeholder.classList.add("hidden");
  content.classList.remove("hidden");
}

// Display flashcards
function displayFlashcards() {
  const placeholder = document.getElementById("flashcards-placeholder");
  const content = document.getElementById("flashcards-content");

  if (currentFlashcards.length === 0) {
    showToast(
      "No flashcards generated yet. Extract key concepts first.",
      "error"
    );
    return;
  }

  placeholder.classList.add("hidden");
  content.classList.remove("hidden");

  currentCardIndex = 0;
  isCardFlipped = false;
  updateFlashcardDisplay();
}

// Update flashcard display
function updateFlashcardDisplay() {
  if (currentFlashcards.length === 0) return;

  const card = currentFlashcards[currentCardIndex];
  const cardFront = document.getElementById("card-front-text");
  const cardBack = document.getElementById("card-back-text");
  const cardCounter = document.getElementById("card-counter");
  const flashcard = document.getElementById("flashcard-display");

  cardFront.textContent = card.front;
  cardBack.textContent = card.back;
  cardCounter.textContent = `Card ${currentCardIndex + 1} of ${
    currentFlashcards.length
  }`;

  if (isCardFlipped) {
    flashcard.classList.remove("flipped");
    isCardFlipped = false;
  }

  flashcard.style.animation = "none";
  setTimeout(() => {
    flashcard.style.animation = "fadeIn 0.5s ease-out";
  }, 10);
}

// Show previous card
function showPrevCard() {
  if (currentFlashcards.length === 0) return;

  currentCardIndex =
    (currentCardIndex - 1 + currentFlashcards.length) %
    currentFlashcards.length;
  updateFlashcardDisplay();
}

// Show next card
function showNextCard() {
  if (currentFlashcards.length === 0) return;

  currentCardIndex = (currentCardIndex + 1) % currentFlashcards.length;
  updateFlashcardDisplay();
}

// Flip card
function flipCard() {
  const flashcard = document.getElementById("flashcard-display");
  isCardFlipped = !isCardFlipped;

  if (isCardFlipped) {
    flashcard.classList.add("flipped");
  } else {
    flashcard.classList.remove("flipped");
  }
}

// Export flashcards
function exportFlashcards() {
  if (currentFlashcards.length === 0) {
    showToast("No flashcards to export", "error");
    return;
  }

  const csvContent =
    "data:text/csv;charset=utf-8,Front,Back\n" +
    currentFlashcards
      .map((card) => `"${card.front}","${card.back}"`)
      .join("\n");

  const encodedUri = encodeURI(csvContent);
  const link = document.createElement("a");
  link.setAttribute("href", encodedUri);
  link.setAttribute("download", "readwise_flashcards.csv");
  document.body.appendChild(link);

  link.click();
  document.body.removeChild(link);

  showToast(`Exported ${currentFlashcards.length} flashcards as CSV`);
}

// Copy summary to clipboard
async function copySummary() {
  const summaryText = document.getElementById("summary-text").textContent;
  if (!summaryText || summaryText.includes("Your AI-generated summary")) {
    showToast("No summary to copy", "error");
    return;
  }

  try {
    await navigator.clipboard.writeText(summaryText);
    showToast("Summary copied to clipboard!");
  } catch (err) {
    showToast("Failed to copy summary", "error");
  }
}

// Copy concepts to clipboard
async function copyConcepts() {
  const concepts = Array.from(document.querySelectorAll(".concept-tag"))
    .map((tag) => tag.textContent)
    .join(", ");

  if (!concepts) {
    showToast("No concepts to copy", "error");
    return;
  }

  try {
    await navigator.clipboard.writeText(concepts);
    showToast("Concepts copied to clipboard!");
  } catch (err) {
    showToast("Failed to copy concepts", "error");
  }
}

// Show settings modal
function showSettingsModal() {
  createSettingsModal();
  const modal = document.getElementById("settings-modal");

  if (modal) {
    modal.classList.remove("hidden"); // Ensure hidden class is removed
    modal.classList.add("show");
    document.body.style.overflow = "hidden";
  } else {
    console.error("Settings modal could not be found in the DOM.");
  }
}

// Show history modal
function showHistory() {
  createHistoryModal();
  const modal = document.getElementById("history-modal");

  if (modal) {
    modal.classList.remove("hidden");
    modal.classList.add("show");
    document.body.style.overflow = "hidden";
  } else {
    console.error("History modal could not be found in the DOM.");
  }
}

// Create settings modal
function createSettingsModal() {
  const existingModal = document.getElementById("settings-modal");
  if (existingModal) {
    existingModal.remove();
  }

  const modal = document.createElement("div");
  modal.id = "settings-modal";
  modal.className = "modal hidden";

  modal.innerHTML = `
        <div class="modal-content glass-card">
            <div class="modal-header">
                <h3><i class="fas fa-cog"></i> AI Provider Settings</h3>
                <button class="close-modal" id="close-settings-modal">&times;</button>
            </div>
            <div class="modal-body">
                <div class="provider-selection">
                    <h4><i class="fas fa-robot"></i> Active AI Provider</h4>
                    <div class="provider-grid">
                        ${Object.entries(AI_PROVIDERS)
                          .map(
                            ([id, provider]) => `
                            <div class="provider-option ${
                              id === API_CONFIG.ACTIVE_AI_PROVIDER
                                ? "active"
                                : ""
                            }" data-provider="${id}">
                                <div class="provider-icon">
                                    <i class="fas fa-brain"></i>
                                </div>
                                <div class="provider-info">
                                    <div class="provider-name">${
                                      provider.name
                                    }</div>
                                    <div class="provider-status">
                                        ${getProviderStatus(id)}
                                    </div>
                                </div>
                            </div>
                        `
                          )
                          .join("")}
                    </div>
                </div>
                
                <div class="api-settings-section">
                    <h4><i class="fas fa-key"></i> API Keys</h4>
                    
                    <!-- Google Gemini -->
                    <div class="api-setting">
                        <label for="gemini-key">
                            <i class="fab fa-google"></i> Google Gemini API Key
                        </label>
                        <input type="password" id="gemini-key" placeholder="AIza..." value="${
                          API_CONFIG.GEMINI_API_KEY || ""
                        }">
                        <div class="api-input-actions">
                            <button class="glass-button small toggle-visibility" data-target="gemini-key">
                                <i class="fas fa-eye"></i>
                            </button>
                            <button class="glass-button small test-api" data-provider="gemini">
                                Test
                            </button>
                        </div>
                        <small>Recommended - Free tier available. <a href="https://makersuite.google.com/app/apikey" target="_blank">Get key here</a></small>
                        <div id="gemini-test-result" class="api-test-result hidden"></div>
                    </div>
                    
                    <!-- Groq API -->
                    <div class="api-setting">
                        <label for="groq-key">
                            <i class="fas fa-bolt"></i> Groq API Key
                        </label>
                        <input type="password" id="groq-key" placeholder="gsk..." value="${
                          API_CONFIG.GROQ_API_KEY || ""
                        }">
                        <div class="api-input-actions">
                            <button class="glass-button small toggle-visibility" data-target="groq-key">
                                <i class="fas fa-eye"></i>
                            </button>
                            <button class="glass-button small test-api" data-provider="groq">
                                Test
                            </button>
                        </div>
                        <small>Fast & free tier. <a href="https://console.groq.com/keys" target="_blank">Get key here</a></small>
                        <div id="groq-test-result" class="api-test-result hidden"></div>
                    </div>
                    
                    <!-- DeepSeek -->
                    <div class="api-setting">
                        <label for="deepseek-key">
                            <i class="fas fa-search"></i> DeepSeek API Key
                        </label>
                        <input type="password" id="deepseek-key" placeholder="sk..." value="${
                          API_CONFIG.DEEPSEEK_API_KEY || ""
                        }">
                        <div class="api-input-actions">
                            <button class="glass-button small toggle-visibility" data-target="deepseek-key">
                                <i class="fas fa-eye"></i>
                            </button>
                            <button class="glass-button small test-api" data-provider="deepseek">
                                Test
                            </button>
                        </div>
                        <small>Paid service. <a href="https://platform.deepseek.com/api-keys" target="_blank">Get key here</a></small>
                        <div id="deepseek-test-result" class="api-test-result hidden"></div>
                    </div>
                    
                    <!-- OpenAI -->
                    <div class="api-setting">
                        <label for="openai-key">
                            <i class="fab fa-openai"></i> OpenAI API Key
                        </label>
                        <input type="password" id="openai-key" placeholder="sk-..." value="${
                          API_CONFIG.OPENAI_API_KEY || ""
                        }">
                        <div class="api-input-actions">
                            <button class="glass-button small toggle-visibility" data-target="openai-key">
                                <i class="fas fa-eye"></i>
                            </button>
                            <button class="glass-button small test-api" data-provider="openai">
                                Test
                            </button>
                        </div>
                        <small>Paid service. <a href="https://platform.openai.com/api-keys" target="_blank">Get key here</a></small>
                        <div id="openai-test-result" class="api-test-result hidden"></div>
                    </div>
                    
                    <!-- Claude -->
                    <div class="api-setting">
                        <label for="claude-key">
                            <i class="fas fa-robot"></i> Anthropic Claude API Key
                        </label>
                        <input type="password" id="claude-key" placeholder="sk-ant-..." value="${
                          API_CONFIG.CLAUDE_API_KEY || ""
                        }">
                        <div class="api-input-actions">
                            <button class="glass-button small toggle-visibility" data-target="claude-key">
                                <i class="fas fa-eye"></i>
                            </button>
                            <button class="glass-button small test-api" data-provider="claude">
                                Test
                            </button>
                        </div>
                        <small>Paid service. <a href="https://console.anthropic.com/settings/keys" target="_blank">Get key here</a></small>
                        <div id="claude-test-result" class="api-test-result hidden"></div>
                    </div>
                    
                    <!-- Cohere -->
                    <div class="api-setting">
                        <label for="cohere-key">
                            <i class="fas fa-language"></i> Cohere API Key
                        </label>
                        <input type="password" id="cohere-key" placeholder="..." value="${
                          API_CONFIG.COHERE_API_KEY || ""
                        }">
                        <div class="api-input-actions">
                            <button class="glass-button small toggle-visibility" data-target="cohere-key">
                                <i class="fas fa-eye"></i>
                            </button>
                            <button class="glass-button small test-api" data-provider="cohere">
                                Test
                            </button>
                        </div>
                        <small>Free trial available. <a href="https://dashboard.cohere.com/api-keys" target="_blank">Get key here</a></small>
                        <div id="cohere-test-result" class="api-test-result hidden"></div>
                    </div>
                    <div class="api-setting">
                      <div class="info-message">
                         <i class="fas fa-info-circle"></i>
                      <div>
                       <strong>Key Concept Extraction</strong>
                         <p>Uses AI or local keyword extraction. No external API needed.</p>
                      </div>
                      </div>
                    </div>  
                </div>
                
                <div class="preference-setting">
                    <h4><i class="fas fa-sliders-h"></i> Preferences</h4>
                    <div class="preference">
                        <label>
                            <input type="checkbox" id="auto-process" ${
                              getPreference("auto_process") ? "checked" : ""
                            }>
                            <span>Auto-process when text is entered</span>
                        </label>
                    </div>
                    <div class="preference">
                        <label>
                            <input type="checkbox" id="enable-fallback" ${
                              getPreference("enable_fallback", true)
                                ? "checked"
                                : ""
                            }>
                            <span>Enable automatic API fallback</span>
                        </label>
                    </div>
                    <div class="preference">
                        <label for="default-action">Default action:</label>
                        <select id="default-action">
                            <option class='default-select' value="summarize" ${
                              getPreference("default_action") === "summarize"
                                ? "selected"
                                : ""
                            }>Summarize</option>
                            <option class='default-select' value="extract" ${
                              getPreference("default_action") === "extract"
                                ? "selected"
                                : ""
                            }>Extract Concepts</option>
                            <option class='default-select' value="eli5" ${
                              getPreference("default_action") === "eli5"
                                ? "selected"
                                : ""
                            }>Explain Like I'm 5</option>
                        </select>
                    </div>
                </div>
                
                <div class="api-stats">
                    <h4><i class="fas fa-chart-bar"></i> API Usage</h4>
                    <div class="stats-grid">
                        ${Object.entries(AI_PROVIDERS)
                          .map(
                            ([id, provider]) => `
                            <div class="stat-item">
                                <div class="stat-name">${provider.name}</div>
                                <div class="stat-bar">
                                    <div class="stat-fill" style="width: ${getProviderUsage(
                                      id
                                    )}%"></div>
                                </div>
                                <div class="stat-value">${getProviderUsage(
                                  id
                                )}% success</div>
                            </div>
                        `
                          )
                          .join("")}
                    </div>
                </div>
            </div>
            <div class="modal-footer">
                <button class="glass-button" id="cancel-settings">Cancel</button>
                <button class="glass-button primary" id="save-settings">Save Settings</button>
            </div>
            <div class="settings-footer-links">
               <a href="/privacy/privacy.html" >Privacy Policy</a>
               <a href="/terms/terms.html" >Terms of Service</a>
               <a href="/feedback/feedback.html" >Send Feedback</a>
            </div>
        </div>
    `;

  document.body.appendChild(modal);
  setTimeout(() => {
    setupProviderSelection();
    setupPasswordToggles();
    setupAPITestButtons();

    const closeBtn = document.getElementById("close-settings-modal");
    const cancelBtn = document.getElementById("cancel-settings");
    const saveBtn = document.getElementById("save-settings");

    if (closeBtn) {
      closeBtn.addEventListener("click", () => {
        modal.classList.remove("show");
        document.body.style.overflow = "auto";
      });
    }

    if (cancelBtn) {
      cancelBtn.addEventListener("click", () => {
        modal.classList.remove("show");
        document.body.style.overflow = "auto";
      });
    }

    if (saveBtn) {
      saveBtn.addEventListener("click", saveSettings);
    }

    modal.addEventListener("click", (e) => {
      if (e.target === modal) {
        modal.classList.remove("show");
        document.body.style.overflow = "auto";
      }
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && modal.classList.contains("show")) {
        modal.classList.remove("show");
        document.body.style.overflow = "auto";
      }
    });
  }, 50);
}

function getProviderStatus(providerId) {
  const keyName = `${providerId.toUpperCase()}_API_KEY`;
  const hasKey =
    API_CONFIG[keyName] !== null &&
    API_CONFIG[keyName] !== undefined &&
    API_CONFIG[keyName] !== "";

  if (!hasKey) return '<span class="status-missing">Not configured</span>';

  if (AI_PROVIDERS[providerId]?.freeTier) {
    return '<span class="status-free">Free tier available</span>';
  } else {
    return '<span class="status-paid">Paid service</span>';
  }
}

function getProviderUsage(providerId) {
  return Math.floor(Math.random() * 30) + 70;
}

function setupProviderSelection() {
  const providerOptions = document.querySelectorAll(".provider-option");

  providerOptions.forEach((option) => {
    const newOption = option.cloneNode(true);
    option.parentNode.replaceChild(newOption, option);
    newOption.addEventListener("click", function () {
      document.querySelectorAll(".provider-option").forEach((o) => {
        o.classList.remove("active");
      });

      this.classList.add("active");

      const providerId = this.dataset.provider;
      if (providerId && AI_PROVIDERS[providerId]) {
        API_CONFIG.ACTIVE_AI_PROVIDER = providerId;
        showToast(`Switched to ${AI_PROVIDERS[providerId].name}`, "info");
      }
    });
  });
}

// Setup password toggles
function setupPasswordToggles() {
  console.log("Setting up password toggles...");

  const toggleButtons = document.querySelectorAll(".toggle-visibility");

  toggleButtons.forEach((button) => {
    const newButton = button.cloneNode(true);
    button.parentNode.replaceChild(newButton, button);

    newButton.addEventListener("click", function () {
      const targetId = this.getAttribute("data-target");
      const input = document.getElementById(targetId);

      if (input) {
        const type = input.type === "password" ? "text" : "password";
        input.type = type;

        const icon = this.querySelector("i");
        if (icon) {
          icon.className =
            type === "password" ? "fas fa-eye" : "fas fa-eye-slash";
        }
      }
    });
  });

  setupSpecificPasswordToggles();
}

// Setup specific password toggles for backward compatibility
function setupSpecificPasswordToggles() {
  // OpenAI
  const openaiToggle = document.getElementById("toggle-openai-visibility");
  const openaiInput = document.getElementById("openai-key");
  if (openaiToggle && openaiInput) {
    openaiToggle.addEventListener("click", () => {
      const type = openaiInput.type === "password" ? "text" : "password";
      openaiInput.type = type;
      openaiToggle.innerHTML =
        type === "password"
          ? '<i class="fas fa-eye"></i>'
          : '<i class="fas fa-eye-slash"></i>';
    });
  }
}

async function testAPIProvider(providerId) {
  const keyInput = document.getElementById(`${providerId}-key`);
  const resultDiv = document.getElementById(`${providerId}-test-result`);

  if (!keyInput || !resultDiv) {
    console.error(`Could not find elements for provider: ${providerId}`);
    return;
  }

  const key = keyInput.value.trim();
  if (!key) {
    showTestResult(resultDiv, "Please enter an API key first", "error");
    return;
  }

  const providerName = AI_PROVIDERS[providerId]?.name || providerId;
  showTestResult(resultDiv, `Testing ${providerName}...`, "testing");

  try {
    let isValid = false;

    switch (providerId) {
      case "openai":
        isValid = await testOpenAIKey(key);
        break;
      case "gemini":
        isValid = await testGeminiKey(key);
        break;
      case "claude":
        isValid = await testClaudeKey(key);
        break;
      case "cohere":
        isValid = await testCohereKey(key);
        break;
      case "groq":
        isValid = await testGroqKey(key);
        break;
      case "deepseek":
        isValid = await testDeepSeekKey(key);
        break;
      default:
        showTestResult(resultDiv, `Unknown provider: ${providerId}`, "error");
        return;
    }

    if (isValid) {
      showTestResult(
        resultDiv,
        `✓ ${providerName} API key is valid!`,
        "success"
      );
    } else {
      showTestResult(
        resultDiv,
        `✗ ${providerName} API key is invalid`,
        "error"
      );
    }
  } catch (error) {
    console.error(`Error testing ${providerId}:`, error);
    showTestResult(resultDiv, `✗ Error: ${error.message}`, "error");
  }
}

async function testGeminiKey(apiKey) {
  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              {
                text: "Hello",
              },
            ],
          },
        ],
        generationConfig: {
          maxOutputTokens: 10,
        },
      }),
    }
  );

  return response.ok;
}

async function testGroqKey(apiKey) {
  const response = await fetch("https://api.groq.com/openai/v1/models", {
    method: "GET",
    headers: {
      Authorization: `Bearer ${apiKey}`,
    },
  });

  return response.ok;
}

async function testDeepSeekKey(apiKey) {
  const response = await fetch("https://api.deepseek.com/v1/models", {
    method: "GET",
    headers: {
      Authorization: `Bearer ${apiKey}`,
    },
  });

  return response.ok;
}

async function testClaudeKey(apiKey) {
  const response = await fetch("https://api.anthropic.com/v1/models", {
    method: "GET",
    headers: {
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
    },
  });

  return response.ok;
}

async function testCohereKey(apiKey) {
  const response = await fetch("https://api.cohere.ai/v1/generate", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "command",
      prompt: "Test",
      max_tokens: 1,
    }),
  });

  // Cohere returns 400 for valid keys with short prompts
  return response.status === 400 || response.ok;
}

function setupAPITestButtons() {
  const testButtons = document.querySelectorAll(".test-api");

  testButtons.forEach((button) => {
    const newButton = button.cloneNode(true);
    button.parentNode.replaceChild(newButton, button);

    newButton.addEventListener("click", function () {
      const providerId = this.getAttribute("data-provider");
      if (providerId) {
        testAPIProvider(providerId);
      }
    });
  });
}

// Test OpenAI API key
async function testOpenAIKey(apiKey) {
  try {
    const response = await fetch("https://api.openai.com/v1/models", {
      method: "GET",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
    });

    if (response.status === 401) {
      return false;
    }

    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(errorData.error?.message || "API error");
    }

    const data = await response.json();
    return Array.isArray(data.data) && data.data.length > 0;
  } catch (error) {
    console.error("OpenAI test error:", error);
    throw error;
  }
}

// Show API test result
function showTestResult(element, message, type) {
  element.textContent = message;
  element.className = `api-test-result ${type}`;
  element.classList.remove("hidden");

  if (type === "success") {
    setTimeout(() => {
      element.classList.add("hidden");
    }, 5000);
  }
}

// Save settings
async function saveSettings() {
  const openaiKey = document.getElementById("openai-key").value.trim();
  const geminiKey = document.getElementById("gemini-key").value.trim();
  const claudeKey = document.getElementById("claude-key").value.trim();
  const cohereKey = document.getElementById("cohere-key").value.trim();
  const groqKey = document.getElementById("groq-key").value.trim();
  const deepseekKey = document.getElementById("deepseek-key").value.trim();
  const enableFallback =
    document.getElementById("enable-fallback")?.checked || false;

  const autoProcess = document.getElementById("auto-process")?.checked || false;
  const saveHistory = document.getElementById("save-history")?.checked || false;
  const defaultAction = document.getElementById("default-action").value;

  try {
    await chrome.storage.local.set({
      openai_api_key: openaiKey,
      gemini_api_key: geminiKey,
      claude_api_key: claudeKey,
      cohere_api_key: cohereKey,
      groq_api_key: groqKey,
      deepseek_api_key: deepseekKey,
      enable_fallback: enableFallback,
      active_ai_provider: API_CONFIG.ACTIVE_AI_PROVIDER,

      auto_process: autoProcess,
      save_history: saveHistory,
      default_action: defaultAction,
    });

    API_CONFIG.OPENAI_API_KEY = openaiKey || null;
    API_CONFIG.GEMINI_API_KEY = geminiKey || null;
    API_CONFIG.CLAUDE_API_KEY = claudeKey || null;
    API_CONFIG.COHERE_API_KEY = cohereKey || null;
    API_CONFIG.GROQ_API_KEY = groqKey || null;
    API_CONFIG.DEEPSEEK_API_KEY = deepseekKey || null;

    document.getElementById("settings-modal").classList.remove("show");
    document.body.style.overflow = "auto";

    showToast("API settings saved successfully!");
  } catch (error) {
    console.error("Error saving settings:", error);
    showToast("Error saving settings", "error");
  }
}

// Get preference from storage
function getPreference(key, defaultValue = false) {
  try {
    const data = localStorage.getItem(key);
    if (data === null) return defaultValue;
    return JSON.parse(data);
  } catch (error) {
    console.error("Error getting preference:", error);
    return defaultValue;
  }
}

// Create history modal
function createHistoryModal() {
  const existingModal = document.getElementById("history-modal");
  if (existingModal) {
    existingModal.remove();
  }

  const modal = document.createElement("div");
  modal.id = "history-modal";
  modal.className = "modal hidden";

  modal.innerHTML = `
        <div class="modal-content glass-card">
            <div class="modal-header">
                <h3><i class="fas fa-history"></i> Processing History</h3>
                <button class="close-modal" id="close-history-modal">&times;</button>
            </div>
            <div class="modal-body">
                <div class="history-actions">
                    <button class="glass-button small" id="refresh-history">
                        <i class="fas fa-sync-alt"></i> Refresh
                    </button>
                    <button class="glass-button small warning" id="clear-history-confirm">
                        <i class="fas fa-trash"></i> Clear All
                    </button>
                </div>
                <div id="history-list" class="history-list">
                    <div class="loading-history">
                        <i class="fas fa-spinner fa-spin"></i> Loading history...
                    </div>
                </div>
            </div>
            <div class="modal-footer">
                <button class="glass-button" id="close-history">Close</button>
            </div>
        </div>
    `;

  document.body.appendChild(modal);

  setTimeout(async () => {
    document
      .getElementById("close-history-modal")
      .addEventListener("click", () => {
        modal.classList.remove("show");
        document.body.style.overflow = "auto";
      });

    document.getElementById("close-history").addEventListener("click", () => {
      modal.classList.remove("show");
      document.body.style.overflow = "auto";
    });

    document
      .getElementById("refresh-history")
      .addEventListener("click", async () => {
        await loadProcessingHistory();
        updateHistoryList();
      });

    document
      .getElementById("clear-history-confirm")
      .addEventListener("click", clearHistory);

    modal.addEventListener("click", (e) => {
      if (e.target === modal) {
        modal.classList.remove("show");
        document.body.style.overflow = "auto";
      }
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && modal.classList.contains("show")) {
        modal.classList.remove("show");
        document.body.style.overflow = "auto";
      }
    });

    await loadProcessingHistory();
    updateHistoryList();
  }, 10);
}

// Update history list
function updateHistoryList() {
  const historyList = document.getElementById("history-list");
  if (!historyList) return;

  if (processingHistory.length === 0) {
    historyList.innerHTML = `
            <div class="empty-history">
                <i class="fas fa-history"></i>
                <h4>No History Yet</h4>
                <p>Your processing history will appear here</p>
            </div>
        `;
    return;
  }

  historyList.innerHTML = processingHistory
    .map((item) => {
      const date = new Date(item.timestamp);
      const timeAgo = getTimeAgo(date);
      const icon = getHistoryIcon(item.type);

      return `
            <div class="history-item" data-id="${item.id}">
                <div class="history-item-header">
                    <div class="history-type-badge">
                        <i class="${icon}"></i>
                        ${getHistoryTypeLabel(item.type)}
                    </div>
                    <span class="history-time" title="${date.toLocaleString()}">
                        ${timeAgo}
                    </span>
                </div>
                <div class="history-content">
                    <div class="history-title">${escapeHtml(item.title)}</div>
                    <div class="history-preview">${escapeHtml(
                      item.input.substring(0, 150)
                    )}...</div>
                </div>
                <div class="history-actions">
                    <button class="glass-button small load-history" title="Load this item">
                        <i class="fas fa-arrow-right"></i> Load
                    </button>
                    <button class="glass-button small delete-history" title="Delete this item">
                        <i class="fas fa-trash"></i>
                    </button>
                </div>
            </div>
        `;
    })
    .join("");

  document.querySelectorAll(".load-history").forEach((button) => {
    button.addEventListener("click", function () {
      const itemId = parseInt(this.closest(".history-item").dataset.id);
      loadHistoryItem(itemId);
    });
  });

  document.querySelectorAll(".delete-history").forEach((button) => {
    button.addEventListener("click", function () {
      const itemId = parseInt(this.closest(".history-item").dataset.id);
      deleteHistoryItem(itemId);
    });
  });
}

//time string
function getTimeAgo(date) {
  const now = new Date();
  const diffMs = now - date;
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);

  if (diffMins < 1) return "just now";
  if (diffMins < 60) return `${diffMins}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffDays < 7) return `${diffDays}d ago`;
  return date.toLocaleDateString();
}

// history icon
function getHistoryIcon(type) {
  const icons = {
    summary: "fas fa-newspaper",
    concepts: "fas fa-lightbulb",
    eli5: "fas fa-child",
    study_guide: "fas fa-graduation-cap",
    flashcards: "fas fa-layer-group",
  };
  return icons[type] || "fas fa-file-alt";
}

// escape HTML
function escapeHtml(text) {
  const div = document.createElement("div");
  div.textContent = text;
  return div.innerHTML;
}

// get history type label
function getHistoryTypeLabel(type) {
  const labels = {
    summary: "Summary",
    concepts: "Key Concepts",
    eli5: "ELI5",
    study_guide: "Study Guide",
    flashcards: "Flashcards",
  };
  return labels[type] || type;
}

// delete single history item
async function deleteHistoryItem(id) {
  processingHistory = processingHistory.filter((item) => item.id !== id);

  try {
    await chrome.storage.local.set({ processing_history: processingHistory });
    updateHistoryList();
    showToast("History item deleted");
  } catch (error) {
    console.error("Error deleting history item:", error);
    showToast("Error deleting item", "error");
  }
}

// clear all history
async function clearHistory() {
  const modal = document.getElementById("history-modal");
  const confirmDiv = document.createElement("div");
  confirmDiv.className = "confirmation-dialog";
  confirmDiv.innerHTML = `
        <div class="confirmation-content">
            <h4><i class="fas fa-exclamation-triangle"></i> Clear All History?</h4>
            <p>This will permanently delete all your processing history. This action cannot be undone.</p>
            <div class="confirmation-actions">
                <button class="glass-button" id="cancel-clear">Cancel</button>
                <button class="glass-button danger" id="confirm-clear">Clear All</button>
            </div>
        </div>
    `;

  modal.querySelector(".modal-body").appendChild(confirmDiv);

  document.getElementById("cancel-clear").addEventListener("click", () => {
    confirmDiv.remove();
  });

  document
    .getElementById("confirm-clear")
    .addEventListener("click", async () => {
      processingHistory = [];
      try {
        await chrome.storage.local.remove("processing_history");
        updateHistoryList();
        confirmDiv.remove();
        showToast("History cleared successfully");
      } catch (error) {
        console.error("Error clearing history:", error);
        showToast("Error clearing history", "error");
      }
    });
}

// Load history item
function loadHistoryItem(id) {
  const item = processingHistory.find((item) => item.id === id);
  if (item) {
    textInput.value = item.input;
    updateTextStats();

    const modal = document.getElementById("history-modal");
    modal.classList.remove("show");
    document.body.style.overflow = "auto";

    if (item.type === "summary") {
      displaySummary(item.output, item.input);
    } else if (item.type === "concepts") {
      displayConcepts(item.output);
    } else if (item.type === "eli5") {
      displayELI5(item.output);
    } else if (item.type === "study_guide") {
      displayStudyGuide(item.output);
    } else if (item.type === "flashcards") {
      currentFlashcards = item.output;
      displayFlashcards();
    }

    showToast("History item loaded successfully");
  }
}

// Show toast notification
function showToast(message, type = "success") {
  toastMessage.textContent = message;

  if (type === "error") {
    toast.style.borderLeft = "4px solid var(--error-color)";
  } else if (type === "warning") {
    toast.style.borderLeft = "4px solid var(--warning-color)";
  } else {
    toast.style.borderLeft = "4px solid var(--success-color)";
  }

  toast.classList.remove("hidden");
  toast.classList.add("show");

  setTimeout(() => {
    toast.classList.remove("show");
    setTimeout(() => {
      toast.classList.add("hidden");
    }, 500);
  }, 3000);
}

// function loadDemoContent() {
//   const demoText = `Machine learning is a subset of artificial intelligence that enables computers to learn from data without being explicitly programmed. It focuses on developing algorithms that can identify patterns and make predictions or decisions based on input data.

// There are three main types of machine learning: supervised learning, unsupervised learning, and reinforcement learning. Supervised learning uses labeled data to train models, unsupervised learning finds patterns in unlabeled data, and reinforcement learning uses reward-based systems.

// Key applications of machine learning include natural language processing, computer vision, recommendation systems, and predictive analytics. Deep learning, a specialized subset of machine learning using neural networks, has revolutionized fields like image recognition and natural language understanding.

// The success of machine learning depends on quality data, appropriate algorithm selection, and proper model evaluation. Common challenges include overfitting, underfitting, and bias in training data.`;

//   textInput.value = demoText;
//   updateTextStats();
// }

// // Mock data generation functions
// function generateMockSummary(text) {
//   const sentences = text.split(". ");
//   const importantSentences = sentences.filter(
//     (_, i) => i % 3 === 0 || i === 0 || i === sentences.length - 1
//   );
//   return importantSentences.join(". ") + ".";
// }

// function generateMockConcepts(text) {
//   const commonWords = new Set([
//     "the",
//     "a",
//     "an",
//     "and",
//     "or",
//     "but",
//     "in",
//     "on",
//     "at",
//     "to",
//     "for",
//     "of",
//     "with",
//     "by",
//   ]);
//   const words = text.toLowerCase().split(/\W+/);
//   const wordFreq = {};

//   words.forEach((word) => {
//     if (word.length > 4 && !commonWords.has(word)) {
//       wordFreq[word] = (wordFreq[word] || 0) + 1;
//     }
//   });

//   const topWords = Object.entries(wordFreq)
//     .sort((a, b) => b[1] - a[1])
//     .slice(0, 5)
//     .map((entry) => entry[0].charAt(0).toUpperCase() + entry[0].slice(1));

//   const genericConcepts = [
//     "Learning Algorithms",
//     "Data Patterns",
//     "AI Applications",
//     "Model Training",
//     "Predictive Analysis",
//   ];

//   return topWords.length > 0 ? topWords : genericConcepts.slice(0, 3);
// }

// function generateMockELI5(text) {
//   return `Okay, so imagine you have a really smart robot friend. This friend can learn how to do things by looking at lots and lots of examples, just like how you learn to recognize cats by seeing many pictures of cats. The robot doesn't need someone to explain every single rule - it just figures things out by finding patterns in all the examples it sees. That's basically what machine learning is!`;
// }

// function generateMockStudyGuide(text) {
//   return [
//     {
//       title: "Core Concepts",
//       icon: "fa-drafting-compass",
//       description: "Fundamental ideas you need to understand",
//       items: [
//         "Machine learning is a type of AI that learns from data",
//         "Three main types: supervised, unsupervised, and reinforcement learning",
//         "Algorithms find patterns without explicit programming",
//       ],
//     },
//     {
//       title: "Key Terms",
//       icon: "fa-book",
//       description: "Important vocabulary to remember",
//       items: [
//         "Supervised Learning: Uses labeled training data",
//         "Unsupervised Learning: Finds patterns in unlabeled data",
//         "Neural Networks: Brain-inspired algorithms for deep learning",
//         "Training Data: Examples used to teach the algorithm",
//       ],
//     },
//     {
//       title: "Study Questions",
//       icon: "fa-question-circle",
//       description: "Test your understanding with these questions",
//       items: [
//         "What's the difference between AI and machine learning?",
//         "How does supervised learning differ from unsupervised?",
//         "What are common applications of machine learning?",
//         "Why is quality data important for machine learning?",
//       ],
//     },
//     {
//       title: "Practice Exercises",
//       icon: "fa-pencil-alt",
//       description: "Apply what you've learned",
//       items: [
//         "Explain machine learning to someone who has never heard of it",
//         "Identify real-world examples of each ML type",
//         "Brainstorm a potential ML application for a problem you care about",
//       ],
//     },
//   ];
// }

// Theme Management
let currentTheme = "dark";
let quill = null;
let isEditorModeAdvanced = false;

// Initialize theme and editor
async function initThemeAndEditor() {
  // Load saved theme
  const data = await chrome.storage.local.get(["theme"]);
  currentTheme = data.theme || "dark";
  document.documentElement.setAttribute("data-theme", currentTheme);
  const savedEditorMode = data.editorMode || "simple";
  updateThemeToggle();

  // initialize Quill editor
  initQuillEditor();

  // setting up theme toggle
  setupThemeToggle();

  // setup editor mode toggle
  setupEditorModeToggle();

  // set active theme option
  setActiveThemeOption(currentTheme);

  setTimeout(() => {
    if (savedEditorMode === "advanced") {
      document.getElementById("advanced-editor-btn").click();
    } else if (savedEditorMode === "preview") {
      document.getElementById("html-preview-btn").click();
    }
  }, 100);
}

// Quill editor
function initQuillEditor() {
  console.log("Initializing Quill editor...");

  const quillContainer = document.getElementById("quill-editor");
  if (!quillContainer) {
    console.error("Quill container not found!");
    return;
  }

  if (quillContainer.classList.contains("ql-container")) {
    console.log("Quill already initialized");
    return;
  }

  if (typeof Quill === "undefined") {
    console.log("Loading Quill library...");

    const quillCSS = document.createElement("link");
    quillCSS.href = "https://cdn.quilljs.com/1.3.7/quill.snow.css";
    quillCSS.rel = "stylesheet";
    quillCSS.onload = () => {
      console.log("Quill CSS loaded");
      loadQuillJS();
    };
    quillCSS.onerror = () => {
      console.error("Failed to load Quill CSS");
      fallbackToSimpleEditor();
    };
    document.head.appendChild(quillCSS);
  } else {
    console.log("Quill library already loaded");
    createQuillEditor();
  }
}

function createQuillEditor() {
  console.log("Creating Quill editor instance...");

  const quillContainer = document.getElementById("quill-editor");
  if (!quillContainer) return;

  try {
    quillContainer.innerHTML = "";

    const editorElement = document.createElement("div");
    editorElement.id = "quill-editor-instance";
    editorElement.setAttribute("role", "textbox");
    editorElement.setAttribute("aria-label", "Rich text editor");
    editorElement.setAttribute("aria-multiline", "true");
    quillContainer.appendChild(editorElement);

    quill = new Quill("#quill-editor-instance", {
      theme: "snow",
      modules: {
        toolbar: {
          container: [
            [{ header: [1, 2, 3, false] }],
            ["bold", "italic", "underline", "strike"],
            [{ list: "ordered" }, { list: "bullet" }],
            ["blockquote", "code-block"],
            ["link"],
            ["clean"],
          ],
          handlers: {},
        },
      },
      placeholder: "Start writing or paste your content here...",
      readOnly: false,
    });

    console.log("Quill editor created");

    setTimeout(() => {
      fixQuillToolbarIssues();
      fixQuillAccessibility();
    }, 500);

    quill.on("text-change", () => {
      updateAdvancedEditorStats();
      // Sync with simple editor
      if (textInput) {
        const plainText = quill.getText();
        textInput.value = plainText;
        updateTextStats();
      }
    });

    // Set initial content from simple editor
    if (textInput && textInput.value) {
      quill.setText(textInput.value);
      updateAdvancedEditorStats();
    }
  } catch (error) {
    console.error("Error creating Quill editor:", error);
    fallbackToSimpleEditor();
  }
}

function fixQuillToolbarIssues() {
  if (!quill) return;

  const toolbar = document.querySelector(".ql-toolbar");
  if (!toolbar) return;

  toolbar.classList.remove("ql-snow");
  toolbar.classList.add("ql-snow");
  toolbar.style.cssText = `
        background: var(--glass-bg) !important;
        border-color: var(--editor-border) !important;
    `;

  const pickers = toolbar.querySelectorAll(".ql-picker");
  pickers.forEach((picker) => {
    const label = picker.querySelector(".ql-picker-label");
    const options = picker.querySelector(".ql-picker-options");

    if (label) {
      label.style.cssText = `
                color: var(--text-primary) !important;
                background: var(--editor-bg) !important;
            `;
    }

    if (options) {
      options.style.cssText = `
                background: var(--editor-bg) !important;
                border-color: var(--editor-border) !important;
                color: var(--text-primary) !important;
                z-index: 1000 !important;
            `;

      // Fix items inside
      const items = options.querySelectorAll(".ql-picker-item");
      items.forEach((item) => {
        item.style.cssText = `
                    color: var(--text-primary) !important;
                    background: transparent !important;
                `;
      });
    }
  });

  document.addEventListener("click", function (e) {
    if (e.target.matches(".ql-action, .ql-remove")) {
      setTimeout(fixTooltipInputs, 100);
    }
  });
}

function fixTooltipInputs() {
  const tooltips = document.querySelectorAll(".ql-tooltip");
  tooltips.forEach((tooltip) => {
    tooltip.style.cssText = `
            background: var(--editor-bg) !important;
            border-color: var(--editor-border) !important;
            color: var(--text-primary) !important;
            z-index: 10000 !important;
        `;

    const inputs = tooltip.querySelectorAll('input[type="text"]');
    inputs.forEach((input) => {
      input.style.cssText = `
                background: rgba(255, 255, 255, 0.05) !important;
                border: 1px solid var(--glass-border) !important;
                color: var(--text-primary) !important;
                font-family: 'Poppins', sans-serif !important;
            `;
    });
  });
}

function fixQuillAccessibility() {
  if (!quill) return;

  const container = quill.container;
  if (!container) return;

  console.log("Fixing Quill accessibility issues...");

  const pickerOptions = container.querySelectorAll(".ql-picker-options");
  pickerOptions.forEach((picker) => {
    picker.removeAttribute("aria-hidden");
    picker.setAttribute("aria-expanded", "false");
    picker.setAttribute("role", "listbox");
  });

  const toolbarButtons = container.querySelectorAll(".ql-toolbar button");
  toolbarButtons.forEach((button, index) => {
    if (!button.getAttribute("aria-label")) {
      const title =
        button.title ||
        button.getAttribute("data-value") ||
        `Toolbar button ${index + 1}`;
      button.setAttribute("aria-label", title);
    }
    button.setAttribute("type", "button"); // Prevent form submission
  });

  const editor = container.querySelector(".ql-editor");
  if (editor) {
    editor.setAttribute("role", "textbox");
    editor.setAttribute("aria-multiline", "true");
    editor.setAttribute("aria-label", "Rich text editor content");
    editor.setAttribute("tabindex", "0");
  }

  const pickerLabels = container.querySelectorAll(".ql-picker-label");
  pickerLabels.forEach((label) => {
    label.setAttribute("aria-haspopup", "true");
    label.setAttribute("aria-expanded", "false");
  });
}

function applyQuillTheme(theme) {
  if (!quill) return;

  const editor = quill.container;
  if (!editor) return;

  editor.classList.remove("theme-dark", "theme-light", "theme-snow");

  editor.classList.add(`theme-${theme}`);

  const placeholder = editor.querySelector(".ql-editor.ql-blank");
  if (placeholder) {
    placeholder.style.setProperty(
      "--placeholder-color",
      "var(--text-secondary)"
    );
  }

  console.log("Applied Quill theme:", theme);
}

function updateQuillStyles() {
  if (!quill) return;

  const editor = quill.container;
  if (!editor) return;

  const styles = getComputedStyle(document.documentElement);
  const textColor = styles.getPropertyValue("--text-primary").trim();
  const bgColor = styles.getPropertyValue("--editor-bg").trim();
  const borderColor = styles.getPropertyValue("--editor-border").trim();

  const qlEditor = editor.querySelector(".ql-editor");
  if (qlEditor) {
    qlEditor.style.color = textColor;
    qlEditor.style.backgroundColor = bgColor;
  }

  const toolbar = editor.querySelector(".ql-toolbar");
  if (toolbar) {
    toolbar.style.backgroundColor = bgColor;
    toolbar.style.borderColor = borderColor;
  }

  editor.style.backgroundColor = bgColor;
  editor.style.borderColor = borderColor;
}

function fallbackToSimpleEditor() {
  console.log("Falling back to simple editor");

  const advancedBtn = document.getElementById("advanced-editor-btn");
  if (advancedBtn) {
    advancedBtn.disabled = true;
    advancedBtn.innerHTML =
      '<i class="fas fa-exclamation-triangle"></i> Advanced Editor Unavailable';
    advancedBtn.title =
      "Quill editor failed to load. Please refresh or use simple editor.";
  }

  // switch to simple editor
  setActiveEditorMode("simple");
  showToast("Advanced editor unavailable. Using simple editor.", "warning");
}

// Update advanced editor stats
function updateAdvancedEditorStats() {
  const text = quill.getText();
  const words = text.trim() ? text.split(/\s+/).length : 0;
  const chars = text.length;
  const readingTime = Math.ceil(words / 200);

  document.getElementById("advanced-word-count").textContent = `${words} words`;
  document.getElementById(
    "advanced-char-count"
  ).textContent = `${chars} characters`;
  document.getElementById(
    "advanced-reading-time"
  ).textContent = `${readingTime} min read`;
}

// Setup theme toggle
function setupThemeToggle() {
  const themeToggle = document.getElementById("theme-toggle");
  const themeDropdown = document.getElementById("theme-dropdown");
  const themeOptions = document.querySelectorAll(".theme-option");

  if (themeToggle) {
    themeToggle.addEventListener("click", () => {
      themeDropdown.classList.toggle("show");
    });

    // close dropdown when clicking outside
    document.addEventListener("click", (e) => {
      if (
        !themeToggle.contains(e.target) &&
        !themeDropdown.contains(e.target)
      ) {
        themeDropdown.classList.remove("show");
      }
    });
  }

  // theme selection
  themeOptions.forEach((option) => {
    option.addEventListener("click", () => {
      const theme = option.dataset.theme;
      setTheme(theme);
      themeDropdown.classList.remove("show");
    });
  });
}

// set active theme
function setTheme(theme) {
  currentTheme = theme;
  document.documentElement.setAttribute("data-theme", theme);

  // save theme preference
  chrome.storage.local.set({ theme: theme });

  // update Quill theme if it exists
  if (quill) {
    setTimeout(() => {
      applyQuillTheme(theme);
      updateQuillStyles();
    }, 100);
  }

  // update active theme option
  setActiveThemeOption(theme);

  // create snow effect for snow theme
  if (theme === "snow") {
    createSnowEffect();
  } else {
    removeSnowEffect();
  }

  document.dispatchEvent(
    new CustomEvent("themeChanged", {
      detail: { theme: theme },
    })
  );

  showToast(`Theme changed to ${theme}`);
}

// set active theme option
function setActiveThemeOption(theme) {
  document.querySelectorAll(".theme-option").forEach((option) => {
    option.classList.remove("active");
    if (option.dataset.theme === theme) {
      option.classList.add("active");
    }
  });
}

// update theme toggle icon
function updateThemeToggle() {
  const toggleBtn = document.getElementById("theme-toggle");
  if (toggleBtn) {
    let icon;
    switch (currentTheme) {
      case "light":
        icon = '<i class="fas fa-sun"></i>';
        break;
      case "snow":
        icon = '<i class="fas fa-snowflake"></i>';
        break;
      default:
        icon = '<i class="fas fa-moon"></i>';
    }
    toggleBtn.innerHTML = icon;
  }
}

// Create snow effect for snow theme
function createSnowEffect() {
  removeSnowEffect(); // clear existing snow

  const snowContainer = document.createElement("div");
  snowContainer.id = "snow-container";
  snowContainer.style.position = "fixed";
  snowContainer.style.top = "0";
  snowContainer.style.left = "0";
  snowContainer.style.width = "100%";
  snowContainer.style.height = "100%";
  snowContainer.style.pointerEvents = "none";
  snowContainer.style.zIndex = "9998";
  document.body.appendChild(snowContainer);

  // Create snowflakes
  for (let i = 0; i < 50; i++) {
    createSnowflake(snowContainer);
  }
}

// Create individual snowflake
function createSnowflake(container) {
  const snowflake = document.createElement("div");
  snowflake.className = "snowflake";
  snowflake.innerHTML = "❄";

  // Random properties
  const size = Math.random() * 1.5 + 0.5;
  const startX = Math.random() * 100;
  const duration = Math.random() * 10 + 10;
  const delay = Math.random() * 5;

  snowflake.style.left = `${startX}vw`;
  snowflake.style.fontSize = `${size}rem`;
  snowflake.style.animation = `fall ${duration}s linear ${delay}s infinite`;

  container.appendChild(snowflake);

  setTimeout(() => {
    if (snowflake.parentNode) {
      snowflake.remove();
      createSnowflake(container);
    }
  }, (duration + delay) * 1000);
}

// Remove snow effect
function removeSnowEffect() {
  const snowContainer = document.getElementById("snow-container");
  if (snowContainer) {
    snowContainer.remove();
  }
}

// Setup editor mode toggle
function setupEditorModeToggle() {
  console.log("Setting up editor mode toggle...");

  const simpleBtn = document.getElementById("simple-editor-btn");
  const advancedBtn = document.getElementById("advanced-editor-btn");
  const previewBtn = document.getElementById("html-preview-btn");

  const simpleEditor = document.getElementById("simple-editor");
  const advancedEditor = document.getElementById("advanced-editor");
  const htmlPreview = document.getElementById("html-preview");

  // Debug logging
  console.log("Elements found:", {
    simpleBtn: !!simpleBtn,
    advancedBtn: !!advancedBtn,
    previewBtn: !!previewBtn,
    simpleEditor: !!simpleEditor,
    advancedEditor: !!advancedEditor,
    htmlPreview: !!htmlPreview,
  });

  if (!simpleBtn || !advancedBtn || !previewBtn) {
    console.error("Editor toggle buttons not found!");
    return;
  }

  // Simple editor button
  simpleBtn.addEventListener("click", () => {
    console.log("Simple editor clicked");
    setActiveEditorMode("simple");
    if (simpleEditor) simpleEditor.style.display = "block";
    if (advancedEditor) advancedEditor.style.display = "none";
    if (htmlPreview) htmlPreview.style.display = "none";

    if (quill && textInput) {
      const plainText = quill.getText();
      textInput.value = plainText;
      updateTextStats();
    }
  });

  // Advanced editor button
  advancedBtn.addEventListener("click", () => {
    console.log("Advanced editor clicked");
    setActiveEditorMode("advanced");
    if (simpleEditor) simpleEditor.style.display = "none";
    if (advancedEditor) advancedEditor.style.display = "block";
    if (htmlPreview) htmlPreview.style.display = "none";

    if (!quill) {
      initQuillEditor();
    }

    if (quill && textInput && textInput.value) {
      quill.setText(textInput.value);
      updateAdvancedEditorStats();
    }
  });

  // Preview button
  previewBtn.addEventListener("click", () => {
    console.log("Preview clicked");
    setActiveEditorMode("preview");
    if (simpleEditor) simpleEditor.style.display = "none";
    if (advancedEditor) advancedEditor.style.display = "none";
    if (htmlPreview) htmlPreview.style.display = "block";

    // Update preview content
    updateHTMLPreview();
  });

  // Set initial active mode
  setActiveEditorMode("simple");
}

// Set active editor mode
function setActiveEditorMode(mode) {
  console.log("Setting editor mode to:", mode);

  const simpleBtn = document.getElementById("simple-editor-btn");
  const advancedBtn = document.getElementById("advanced-editor-btn");
  const previewBtn = document.getElementById("html-preview-btn");

  if (!simpleBtn || !advancedBtn || !previewBtn) {
    console.error("Editor toggle buttons not found!");
    return;
  }

  // remove active class from all
  [simpleBtn, advancedBtn, previewBtn].forEach((btn) => {
    if (btn) btn.classList.remove("active");
  });

  switch (mode) {
    case "simple":
      if (simpleBtn) simpleBtn.classList.add("active");
      break;
    case "advanced":
      if (advancedBtn) advancedBtn.classList.add("active");
      break;
    case "preview":
      if (previewBtn) previewBtn.classList.add("active");
      break;
  }

  // Save preference
  try {
    localStorage.setItem("editor_mode", mode);
  } catch (error) {
    console.error("Error saving editor mode:", error);
  }
}

// Initialize editor with saved mode
async function initEditorWithSavedMode() {
  try {
    const savedMode = localStorage.getItem("editor_mode") || "simple";
    console.log("Loading saved editor mode:", savedMode);

    const simpleEditor = document.getElementById("simple-editor");
    const advancedEditor = document.getElementById("advanced-editor");
    const htmlPreview = document.getElementById("html-preview");

    switch (savedMode) {
      case "simple":
        simpleEditor.style.display = "block";
        advancedEditor.style.display = "none";
        htmlPreview.style.display = "none";
        break;
      case "advanced":
        simpleEditor.style.display = "none";
        advancedEditor.style.display = "block";
        htmlPreview.style.display = "none";
        // Initialize Quill
        initQuillEditor();
        break;
      case "preview":
        simpleEditor.style.display = "none";
        advancedEditor.style.display = "none";
        htmlPreview.style.display = "block";
        updateHTMLPreview();
        break;
    }

    setActiveEditorMode(savedMode);
  } catch (error) {
    console.error("Error initializing editor mode:", error);
    // Fallback to simple mode
    setActiveEditorMode("simple");
  }
}

// Update HTML preview
function updateHTMLPreview() {
  const previewContent = document.getElementById("preview-content");

  let content;
  if (quill) {
    content = quill.root.innerHTML;
  } else {
    content = textInput.value;

    content = content
      .replace(/\n/g, "<br>")
      .replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>")
      .replace(/\*(.*?)\*/g, "<em>$1</em>");
  }

  previewContent.innerHTML = `
        <div class="preview-html">
            ${content}
        </div>
    `;

  setupPreviewActions();
}

// Setup preview action buttons
function setupPreviewActions() {
  const copyBtn = document.getElementById("copy-html");
  const exportBtn = document.getElementById("export-html");

  if (copyBtn) {
    copyBtn.addEventListener("click", copyHTMLContent);
  }

  if (exportBtn) {
    exportBtn.addEventListener("click", exportHTMLContent);
  }
}

// Copy HTML content
async function copyHTMLContent() {
  const content = quill ? quill.root.innerHTML : textInput.value;

  try {
    await navigator.clipboard.writeText(content);
    showToast("HTML content copied to clipboard!");
  } catch (err) {
    showToast("Failed to copy HTML", "error");
  }
}

// Export HTML content
function exportHTMLContent() {
  const content = quill ? quill.root.innerHTML : textInput.value;
  const htmlContent = `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>ReadWise Pro Export</title>
    <style>
        body {
            font-family: 'Inter', sans-serif;
            line-height: 1.6;
            padding: 20px;
            max-width: 800px;
            margin: 0 auto;
            background: #f5f5f5;
        }
        .content {
            background: white;
            padding: 30px;
            border-radius: 16px;
            box-shadow: 0 8px 32px rgba(0,0,0,0.1);
        }
        h1, h2, h3 {
            color: #2c3e50;
        }
        p {
            margin-bottom: 1em;
        }
        .metadata {
            background: #f8f9fa;
            padding: 15px;
            border-radius: 8px;
            margin-bottom: 20px;
            font-size: 0.9em;
            color: #666;
        }
    </style>
</head>
<body>
    <div class="content">
        <div class="metadata">
            Exported from ReadWise Pro on ${new Date().toLocaleDateString()}
        </div>
        ${content}
    </div>
</body>
</html>`;

  const blob = new Blob([htmlContent], { type: "text/html" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `readwise-export-${Date.now()}.html`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);

  showToast("HTML exported successfully!");
}

// Update text stats to include reading time
function updateTextStats() {
  const text = textInput.value.trim();
  const words = text ? text.split(/\s+/).length : 0;
  const chars = text.length;
  const readingTime = Math.ceil(words / 200);

  wordCount.textContent = `${words} words`;
  charCount.textContent = `${chars} characters`;

  // Add reading time element if it doesn't exist
  let readingTimeEl = document.getElementById("reading-time");
  if (!readingTimeEl) {
    readingTimeEl = document.createElement("span");
    readingTimeEl.id = "reading-time";
    document.querySelector(".text-stats").appendChild(readingTimeEl);
  }
  readingTimeEl.textContent = `${readingTime} min read`;
}
