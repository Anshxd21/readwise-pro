function setTheme(theme) {
  document.documentElement.setAttribute("data-theme", theme);
  localStorage.setItem("readwise_theme", theme);
  closeThemeModal();
}

document.querySelectorAll(".theme-option").forEach((el) => {
  el.addEventListener("click", () => {
    setTheme(el.dataset.theme);
  });
});

function closeThemeModal() {
  document.getElementById("theme-modal").style.display = "none";
}

function createSnowEffect() {
  removeSnowEffect(); // Clear existing snow

  const snowContainer = document.createElement("div");
  snowContainer.id = "snow-container";
  document.body.appendChild(snowContainer);

  // Create snowflakes
  for (let i = 0; i < 50; i++) {
    createSnowflake(snowContainer);
  }
}

function createSnowflake(container) {
  const snowflake = document.createElement("div");
  snowflake.className = "snowflake";
  snowflake.innerHTML = "❄";

  // Random properties for variety
  const size = Math.random() * 1.2 + 0.5;
  const startX = Math.random() * 100;
  const duration = Math.random() * 5 + 5; // Faster fall for small extension windows
  const delay = Math.random() * 5;
  const opacity = Math.random() * 0.5 + 0.3;

  snowflake.style.left = `${startX}vw`;
  snowflake.style.fontSize = `${size}rem`;
  snowflake.style.opacity = opacity;
  snowflake.style.animation = `fall ${duration}s linear ${delay}s infinite`;

  container.appendChild(snowflake);
}

function removeSnowEffect() {
  const snowContainer = document.getElementById("snow-container");
  if (snowContainer) {
    snowContainer.remove();
  }
}

const providerMeta = {
  gemini: {
    type: "Free",
    class: "badge-free",
    link: "https://aistudio.google.com/app/apikey",
  },
  grok: {
    type: "Free",
    class: "badge-free",
    link: "https://console.groq.com/keys",
  }, // Assuming Groq/Llama
  cohere: {
    type: "Free",
    class: "badge-free",
    link: "https://dashboard.cohere.com/api-keys",
  },
  openai: {
    type: "Paid",
    class: "badge-paid",
    link: "https://platform.openai.com/api-keys",
  },
  claude: {
    type: "Paid",
    class: "badge-paid",
    link: "https://console.anthropic.com/",
  },
  deepseek: {
    type: "Paid",
    class: "badge-paid",
    link: "https://platform.deepseek.com/api_keys",
  },
};

// Init Studybuddy
const studyBuddy = {
  // State
  config: {
    name: "Lexi",
    mood: "curious",
    moodLevel: 65,
    sessions: 0,
    streak: 0,
    insights: 0,
    goals: { completed: 3, total: 5 },
    ttsEnabled: true,
    currentAiProvider: "gemini",
    apiConfigs: {
      openai: { key: "", enabled: false },
      gemini: { key: "", enabled: true },
      claude: { key: "", enabled: false },
      cohere: { key: "", enabled: false },
      grok: { key: "", enabled: false },
      deepseek: { key: "", enabled: false },
    },
  },

  // TTS System
  tts: {
    enabled: true,
    voice: null,
    rate: 1.0,
    pitch: 1.0,
    volume: 1.0,

    init() {
      if (!("speechSynthesis" in window)) {
        console.warn("TTS not supported");
        this.enabled = false;
        return;
      }

      // Load voices
      speechSynthesis.onvoiceschanged = () => {
        const voices = speechSynthesis.getVoices();
        this.voice = voices.find((v) => v.default) || voices[0];
      };
    },

    speak(text) {
      if (!this.enabled || !studyBuddy.config.ttsEnabled) return;

      // Stop any current speech
      speechSynthesis.cancel();

      const utterance = new SpeechSynthesisUtterance(text);
      utterance.voice = this.voice;
      utterance.rate = this.rate;
      utterance.pitch = this.pitch;
      utterance.volume = this.volume;

      speechSynthesis.speak(utterance);
    },

    stop() {
      speechSynthesis.cancel();
    },
  },

  ai: {
    async checkBalance(provider, apiKey) {
      if (provider === "deepseek") {
        try {
          const response = await fetch(
            "https://api.deepseek.com/user/balance",
            {
              method: "GET",
              headers: { Authorization: `Bearer ${apiKey}` },
            }
          );
          const data = await response.json();
          if (data.is_error) throw new Error(data.error.message);

          // Returns something like: "10.50 USD"
          return `${data.total_balance} ${data.currency}`;
        } catch (e) {
          throw new Error("Could not fetch balance. Check your key.");
        }
      }

      const dashboards = {
        openai: "https://platform.openai.com/usage",
        claude: "https://console.anthropic.com/settings/billing",
        cohere: "https://dashboard.cohere.com/billing",
        gemini: "https://aistudio.google.com/app/billing",
        grok:   "https://console.x.ai/",
      };

      return dashboards[provider] || null;
    },
    async callAIWithFallback(text, prompt, context = "buddy_chat") {
      console.log("Calling AI for:", text.substring(0, 50) + "...");

      const activeProviders = Object.entries(studyBuddy.config.apiConfigs)
        .filter(([_, config]) => config.enabled && config.key)
        .map(([name]) => name);

      if (activeProviders.length === 0) {
        throw new Error("No AI providers configured");
      }

      for (const provider of activeProviders) {
        try {
          console.log(`Trying ${provider}...`);
          const response = await this.callAI(provider, text, prompt, context);
          return response;
        } catch (error) {
          console.warn(`${provider} failed:`, error.message);
          continue;
        }
      }

      throw new Error("All AI providers failed");
    },

    async callAI(provider, text, prompt, context) {
      const apiKey = studyBuddy.config.apiConfigs[provider]?.key;
      if (!apiKey) {
        throw new Error(`${provider} API key not configured`);
      }

      const fullPrompt = `${prompt}\n\nUser: ${text}\n\nAssistant:`;

      switch (provider.toLowerCase()) {
        case "openai":
          return await this.callOpenAI(apiKey, fullPrompt);
        case "gemini":
          return await this.callGemini(apiKey, fullPrompt);
        case "claude":
          return await this.callClaude(apiKey, fullPrompt);
        case "cohere":
          return await this.callCohere(apiKey, fullPrompt);
        case "grok":
          return await this.callGrok(apiKey, fullPrompt);
        case "deepseek":
          return await this.callDeepSeek(apiKey, fullPrompt);
        default:
          throw new Error(`Unknown provider: ${provider}`);
      }
    },

    async callOpenAI(apiKey, prompt) {
      const response = await fetch(
        "https://api.openai.com/v1/chat/completions",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${apiKey}`,
          },
          body: JSON.stringify({
            model: "gpt-3.5-turbo",
            messages: [
              {
                role: "system",
                content: "You are Lexi, a helpful study buddy.",
              },
              { role: "user", content: prompt },
            ],
            temperature: 0.7,
            max_tokens: 500,
          }),
        }
      );
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        const status = response.status;
        const errorCode = errorData.error?.code;

        if (status === 401) throw new Error("INVALID_KEY");
        if (errorCode === "insufficient_quota")
          throw new Error("BILLING_EMPTY");

        throw new Error(errorData.error?.message || `OpenAI Error ${status}`);
      }

      const data = await response.json();
      return data.choices[0].message.content.trim();
    },

    async callGemini(apiKey, prompt) {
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
                parts: [{ text: prompt }],
              },
            ],
          }),
        }
      );

      if (!response.ok) {
        throw new Error(`Gemini API error: ${response.status}`);
      }

      const data = await response.json();
      return data.candidates[0].content.parts[0].text.trim();
    },
    async callClaude(apiKey, prompt) {
      const response = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": apiKey,
          "anthropic-version": "2023-06-01",
          // --- ADD THIS LINE BELOW ---
          "anthropic-dangerous-direct-browser-access": "true",
        },
        body: JSON.stringify({
          model: "claude-3-5-sonnet-20241022", // Suggested: Claude 3.5 Sonnet is much smarter/newer
          max_tokens: 500,
          messages: [
            {
              role: "user",
              content: prompt,
            },
          ],
        }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        const status = response.status;
        const msg = errorData.error?.message || "";

        // Identify Quota/Billing issues
        if (
          status === 403 &&
          (msg.includes("quota") ||
            msg.includes("credit") ||
            msg.includes("billing"))
        ) {
          throw new Error("BILLING_EMPTY");
        }
        // Identify Invalid Key
        if (status === 401) {
          throw new Error("INVALID_KEY");
        }
        throw new Error(msg || `Status ${status}`);
      }

      const data = await response.json();
      return data.content[0].text.trim();
    },

    async callCohere(apiKey, prompt) {
      const response = await fetch("https://api.cohere.com/v2/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: "command-a-03-2025",
          messages: [
            {
              role: "user",
              content: prompt,
            },
          ],
        }),
      });

      if (!response.ok) {
        const status = response.status;
        const errorData = await response.json().catch(() => ({}));

        if (status === 401) throw new Error("INVALID_KEY");

        if (status === 429 || status === 402) throw new Error("BILLING_EMPTY");

        throw new Error(errorData.message || `Cohere Error ${status}`);
      }

      const data = await response.json();
      return data.message.content[0].text.trim();
    },

    async callGrok(apiKey, prompt) {
      const response = await fetch(
        "https://api.groq.com/openai/v1/chat/completions",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${apiKey}`,
          },
          body: JSON.stringify({
            model: "llama-3.1-8b-instant",
            messages: [
              {
                role: "system",
                content: "You are Lexi, a helpful study buddy.",
              },
              { role: "user", content: prompt },
            ],
            temperature: 0.7,
            max_tokens: 500,
          }),
        }
      );

      if (!response.ok) {
        throw new Error(`Grok API error: ${response.status}`);
      }

      const data = await response.json();
      return data.choices[0].message.content.trim();
    },

    async callDeepSeek(apiKey, prompt) {
      const response = await fetch(
        "https://api.deepseek.com/v1/chat/completions",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${apiKey}`,
          },
          body: JSON.stringify({
            model: "deepseek-chat",
            messages: [
              {
                role: "system",
                content: "You are Lexi, a helpful study buddy.",
              },
              { role: "user", content: prompt },
            ],
            temperature: 0.7,
            max_tokens: 500,
          }),
        }
      );

      if (!response.ok) {
        const status = response.status;
        if (status === 401) throw new Error("INVALID_KEY");
        if (status === 402) throw new Error("BILLING_EMPTY");

        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error?.message || `DeepSeek Error ${status}`);
      }

      const data = await response.json();
      return data.choices[0].message.content.trim();
    },

    // Test API connection
    async testAPI(provider, apiKey) {
      try {
        const testPrompt =
          "Hello, this is a test. Please respond with 'API connection successful!' if you can read this.";

        switch (provider) {
          case "openai":
            return await this.callOpenAI(apiKey, testPrompt);
          case "gemini":
            return await this.callGemini(apiKey, testPrompt);
          case "claude":
            return await this.callClaude(apiKey, testPrompt);
          case "cohere":
            return await this.callCohere(apiKey, testPrompt);
          case "grok":
            return await this.callGrok(apiKey, testPrompt);
          case "deepseek":
            return await this.callDeepSeek(apiKey, testPrompt);
          default:
            return false;
        }
      } catch (error) {
        throw error;
      }
    },
  },

  // UI Elem
  ui: {
    showNotification(message, type = "info") {
      const notification = document.createElement("div");
      notification.className = `notification ${type}`;
      notification.innerHTML = `
                <div class="notification-content">
                    <i class="fas fa-${
                      type === "success"
                        ? "check-circle"
                        : type === "error"
                        ? "exclamation-circle"
                        : "info-circle"
                    }"></i>
                    <span>${message}</span>
                </div>
            `;

      // styles
      if (!document.querySelector("#notification-styles")) {
        const style = document.createElement("style");
        style.id = "notification-styles";
        style.textContent = `
                    .notification {
                        position: fixed;
                        top: 20px;
                        right: 20px;
                        background: var(--glass-bg);
                        backdrop-filter: blur(10px);
                        border: 1px solid var(--glass-border);
                        border-radius: 12px;
                        padding: 15px 20px;
                        color: var(--text-primary);
                        font-family: 'Poppins', sans-serif;
                        font-size: 14px;
                        box-shadow: var(--glass-shadow);
                        z-index: 9999;
                        animation: slideInRight 0.3s ease, fadeOut 0.3s ease 2.7s forwards;
                        max-width: 300px;
                    }
                    
                    .notification.success {
                        border-left: 4px solid #4CAF50;
                    }
                    
                    .notification.error {
                        border-left: 4px solid #f44336;
                    }
                    
                    .notification.info {
                        border-left: 4px solid #2196F3;
                    }
                    
                    .notification-content {
                        display: flex;
                        align-items: center;
                        gap: 12px;
                    }
                    
                    @keyframes slideInRight {
                        from { transform: translateX(100%); opacity: 0; }
                        to { transform: translateX(0); opacity: 1; }
                    }
                    
                    @keyframes fadeOut {
                        to { opacity: 0; }
                    }
                `;
        document.head.appendChild(style);
      }

      document.body.appendChild(notification);

      setTimeout(() => {
        if (notification.parentNode) {
          notification.remove();
        }
      }, 6000);
    },

    showLoading(text = "Thinking...") {
      const loading = document.createElement("div");
      loading.id = "loading-overlay";
      loading.innerHTML = `
                <div class="loading-content">
                    <div class="loading-spinner"></div>
                    <div class="loading-text">${text}</div>
                </div>
            `;

      // styles
      if (!document.querySelector("#loading-styles")) {
        const style = document.createElement("style");
        style.id = "loading-styles";
        style.textContent = `
                    #loading-overlay {
                        position: fixed;
                        top: 0;
                        left: 0;
                        right: 0;
                        bottom: 0;
                        background: rgba(0, 0, 0, 0.7);
                        backdrop-filter: blur(5px);
                        display: flex;
                        align-items: center;
                        justify-content: center;
                        z-index: 9998;
                        animation: fadeIn 0.3s ease;
                    }
                    
                    .loading-content {
                        background: var(--glass-bg);
                        border: 1px solid var(--glass-border);
                        border-radius: 20px;
                        padding: 30px;
                        text-align: center;
                        box-shadow: var(--glass-shadow);
                    }
                    
                    .loading-spinner {
                        width: 50px;
                        height: 50px;
                        border: 3px solid rgba(var(--primary-color-rgb, 156, 39, 176), 0.2);
                        border-radius: 50%;
                        border-top-color: var(--primary-color);
                        animation: spin 1s linear infinite;
                        margin: 0 auto 20px;
                    }
                    
                    .loading-text {
                        color: var(--text-primary);
                        font-family: 'Poppins', sans-serif;
                        font-size: 16px;
                    }
                    
                    @keyframes spin {
                        to { transform: rotate(360deg); }
                    }
                    
                    @keyframes fadeIn {
                        from { opacity: 0; }
                        to { opacity: 1; }
                    }
                `;
        document.head.appendChild(style);
      }

      document.body.appendChild(loading);
    },

    hideLoading() {
      const loading = document.getElementById("loading-overlay");
      if (loading) loading.remove();
    },

    showSettingsModal() {
      const modal = document.createElement("div");
      modal.id = "settings-modal";
      modal.className = "modal";
      modal.innerHTML = `

      
                <div class="modal-content">
                    <div class="modal-header">
                        <h3><i class="fas fa-cog"></i> Study Buddy Settings</h3>
                        <button class="close-modal">&times;</button>
                    </div>
                    
                    <div class="modal-body">
                       <div class="settings-section">
    <h4><i class="fas fa-robot"></i> AI Configuration</h4>
    ${Object.entries(studyBuddy.config.apiConfigs)
      .map(([provider, config]) => {
        // --- 1. DEFINE THE SERVICE INFO ---
        const serviceMeta = {
          gemini: {
            label: "Free Tier",
            class: "badge-free",
            link: "https://makersuite.google.com/app/apikey",
          },
          groq: {
            label: "Free Tier",
            class: "badge-free",
            link: "https://console.groq.com/keys",
          },
          cohere: {
            label: "Free Tier",
            class: "badge-free",
            link: "https://dashboard.cohere.com/",
          },
          openai: {
            label: "Paid Service",
            class: "badge-paid",
            link: "https://platform.openai.com/api-keys",
          },
          claude: {
            label: "Paid Service",
            class: "badge-paid",
            link: "https://console.anthropic.com/settings/keys",
          },
          deepseek: {
            label: "Paid Service",
            class: "badge-paid",
            link: "https://platform.deepseek.com/api-keys",
          },
        };

        const meta = serviceMeta[provider] || {
          label: "Paid",
          class: "badge-paid",
          link: "#",
        };

        return `
        <div class="api-config-item">
            <div class="api-config-header">
                <label class="toggle-switch">
                    <input type="checkbox" class="api-toggle" data-provider="${provider}" ${
          config.enabled ? "checked" : ""
        }>
                    <span class="toggle-slider"></span>
                </label>
                <span class="api-name">${
                  provider.charAt(0).toUpperCase() + provider.slice(1)
                }</span>
                
                <span class="service-badge ${meta.class}">${meta.label}</span>
            </div>

            <a href="${
              meta.link
            }" target="_blank" class="get-key-link">Get ${provider} key <i class="fas fa-external-link-alt"></i></a>

            <input type="password" 
                   class="api-key-input" 
                   data-provider="${provider}" 
                   placeholder="Enter ${provider} API key"
                   value="${config.key || ""}">
           <div class="api-actions">
             <button class="test-api-btn" data-provider="${provider}">
                <i class="fas fa-bolt"></i> Test
             </button>
             <button class="check-balance-btn" data-provider="${provider}" title="Check Balance">
                <i class="fas fa-wallet"></i>
             </button>
           </div>
        </div>
        `;
      })
      .join("")}
</div>
                        
                        <div class="settings-section">
                            <h4><i class="fas fa-volume-up"></i> TTS Settings</h4>
                            <div class="tts-settings">
                                <label class="toggle-switch">
                                    <input type="checkbox" id="tts-toggle" ${
                                      studyBuddy.config.ttsEnabled
                                        ? "checked"
                                        : ""
                                    }>
                                    <span class="toggle-slider"></span>
                                    <span>Enable Text-to-Speech</span>
                                </label>
                                
                                <div class="tts-controls">
                                    <div class="tts-control">
                                        <label>Speed:</label>
                                        <input type="range" id="tts-rate" min="0.5" max="2" step="0.1" value="${
                                          studyBuddy.tts.rate
                                        }">
                                        <span id="tts-rate-value">${
                                          studyBuddy.tts.rate
                                        }x</span>
                                    </div>
                                    
                                    <div class="tts-control">
                                        <label>Pitch:</label>
                                        <input type="range" id="tts-pitch" min="0.5" max="1.5" step="0.1" value="${
                                          studyBuddy.tts.pitch
                                        }">
                                        <span id="tts-pitch-value">${
                                          studyBuddy.tts.pitch
                                        }</span>
                                    </div>
                                </div>
                            </div>
                        </div>
                        
                        <div class="settings-section">
                            <h4><i class="fas fa-user"></i> Buddy Settings</h4>
                            <div class="buddy-settings">
                                <div class="setting-item">
                                    <label>Buddy Name:</label>
                                    <input type="text" id="buddy-name-input" value="${
                                      studyBuddy.config.name
                                    }">
                                </div>
                                
                                <div class="setting-item">
                                    <label>Default AI:</label>
                                    <select id="default-ai-select">
                                        ${Object.keys(
                                          studyBuddy.config.apiConfigs
                                        )
                                          .map(
                                            (provider) => `
                                            <option value="${provider}" ${
                                              studyBuddy.config
                                                .currentAiProvider === provider
                                                ? "selected"
                                                : ""
                                            }>
                                                ${
                                                  provider
                                                    .charAt(0)
                                                    .toUpperCase() +
                                                  provider.slice(1)
                                                }
                                            </option>
                                        `
                                          )
                                          .join("")}
                                    </select>
                                </div>
                            </div>
                        </div>
                    </div>
                    
                    <div class="modal-footer">
                        <button class="btn-secondary" id="cancel-settings">Cancel</button>
                        <button class="btn-primary" id="save-settings">Save Settings</button>
                    </div>
                </div>
            `;

      document.body.appendChild(modal);

      // Add modal styles
      if (!document.querySelector("#modal-styles")) {
        const style = document.createElement("style");
        style.id = "modal-styles";
        style.textContent = `
                    .modal {
                        position: fixed;
                        top: 0;
                        left: 0;
                        right: 0;
                        bottom: 0;
                        background: rgba(0, 0, 0, 0.8);
                        backdrop-filter: blur(10px);
                        display: flex;
                        align-items: center;
                        justify-content: center;
                        z-index: 9999;
                        animation: fadeIn 0.3s ease;
                    }
                    
                    .modal-content {
                        background: var(--glass-bg);
                        border: 2px solid var(--glass-border);
                        border-radius: 24px;
                        width: 90%;
                        max-width: 500px;
                        max-height: 80vh;
                        overflow-y: auto;
                        box-shadow: var(--glass-shadow);
                        animation: slideUp 0.3s ease;
                    }
                    
                    .modal-header {
                        display: flex;
                        justify-content: space-between;
                        align-items: center;
                        padding: 25px 30px;
                        border-bottom: 1px solid var(--glass-border);
                    }
                    
                    .modal-header h3 {
                        margin: 0;
                        color: var(--primary-light);
                        display: flex;
                        align-items: center;
                        gap: 12px;
                    }
                    
                    .close-modal {
                        background: none;
                        border: none;
                        color: var(--text-secondary);
                        font-size: 28px;
                        cursor: pointer;
                        transition: all 0.3s;
                    }
                    
                    .close-modal:hover {
                        color: var(--text-primary);
                        transform: scale(1.2);
                    }
                    
                    .modal-body {
                        padding: 25px 30px;
                    }
                    
                    .settings-section {
                        margin-bottom: 30px;
                    }
                    
                    .settings-section h4 {
                        margin: 0 0 20px 0;
                        color: var(--text-primary);
                        display: flex;
                        align-items: center;
                        gap: 10px;
                    }
                    
                    .api-config-item {
                        background: rgba(255, 255, 255, 0.05);
                        border: 1px solid var(--glass-border);
                        border-radius: 12px;
                        padding: 15px;
                        margin-bottom: 10px;
                        display: flex;
                        flex-direction: column;
                        gap: 10px;
                    }
                    
                    .api-config-header {
                        display: flex;
                        align-items: center;
                        gap: 15px;
                    }
                    
                    .api-name {
                        font-weight: 600;
                        color: var(--text-primary);
                    }
                    
                    .api-key-input {
                        background: var(--editor-bg);
                        border: 1px solid var(--glass-border);
                        border-radius: 8px;
                        padding: 10px 15px;
                        color: var(--text-primary);
                        font-family: 'Poppins', sans-serif;
                       width: 100%;
                    }
                      .api-actions {
                        display: flex;
                        gap: 8px;
                        margin-top: 10px;
                      }
                     .test-api-btn {
                        background: var(--primary-color);
                        color: white;
                        flex: 1; /* Makes the test button take up more space */
                        font-weight: 600;
                      }
                    
                    .test-api-btn, .check-balance-btn {
                        background: rgba(var(--secondary-color-rgb, 255, 152, 0), 0.1);
                        border: 1px solid var(--glass-border);
                        border-radius: 8px;
                        padding: 8px 15px;
                        color: var(--text-primary);
                        font-family: 'Poppins', sans-serif;
                        cursor: pointer;
                        display: flex;
                        align-items: center;
                        gap: 8px;
                        align-self: flex-start;
                        transition: all 0.3s;
                    }
                    
                    .test-api-btn:hover {
                        background: rgba(var(--secondary-color-rgb, 255, 152, 0), 0.2);
                        transform: translateY(-2px);
                    }
                    
                    .test-api-btn:disabled {
                      opacity: 0.6;
                      cursor: not-allowed;
                      background: var(--text-secondary);
                    }

                    .check-balance-btn {
                      background: var(--glass-bg);
                      color: var(--text-primary);
                      width: 40px; 
                    }

                    .check-balance-btn:hover {
                      background: var(--secondary-color);
                      color: white;
                      border-color: var(--secondary-light);
                      transform: translateY(-1px);
                    }

                    .check-balance-btn i {
                      font-size: 14px;
                    }


                    .fa-spin {
                      animation: spin 1s linear infinite;
                    }

                    @keyframes spin {
                      from { transform: rotate(0deg); }
                      to { transform: rotate(360deg); }
                    }
                    .toggle-switch {
                        position: relative;
                        display: inline-flex;
                        align-items: center;
                        gap: 10px;
                        cursor: pointer;
                    }
                    
                    .toggle-switch input {
                        opacity: 0;
                        width: 0;
                        height: 0;
                    }
                    
                    .toggle-slider {
                        position: relative;
                        width: 50px;
                        height: 24px;
                        background: var(--editor-bg);
                        border: 1px solid var(--glass-border);
                        border-radius: 24px;
                        transition: .4s;
                    }
                    
                    .toggle-slider:before {
                        position: absolute;
                        content: "";
                        height: 16px;
                        width: 16px;
                        left: 4px;
                        bottom: 3px;
                        background: var(--text-secondary);
                        border-radius: 50%;
                        transition: .4s;
                    }
                    
                    input:checked + .toggle-slider {
                        background: var(--primary-color);
                    }
                    
                    input:checked + .toggle-slider:before {
                        transform: translateX(26px);
                        background: white;
                    }
                    
                    .tts-controls {
                        display: flex;
                        flex-direction: column;
                        gap: 15px;
                        margin-top: 15px;
                        padding: 15px;
                        background: rgba(0, 0, 0, 0.1);
                        border-radius: 12px;
                    }
                    
                    .tts-control {
                        display: flex;
                        align-items: center;
                        gap: 15px;
                    }
                    
                    .tts-control label {
                        min-width: 60px;
                        color: var(--text-secondary);
                    }
                    
                    .tts-control input[type="range"] {
                        flex: 1;
                        height: 6px;
                        background: var(--editor-bg);
                        border-radius: 3px;
                        -webkit-appearance: none;
                    }
                    
                    .tts-control input[type="range"]::-webkit-slider-thumb {
                        -webkit-appearance: none;
                        width: 18px;
                        height: 18px;
                        background: var(--primary-color);
                        border-radius: 50%;
                        cursor: pointer;
                    }
                    
                    .setting-item {
                        display: flex;
                        align-items: center;
                        gap: 15px;
                        margin-bottom: 15px;
                    }
                    
                    .setting-item label {
                        min-width: 100px;
                        color: var(--text-secondary);
                    }
                    
                    .setting-item input, .setting-item select {
                        flex: 1;
                        background: var(--editor-bg);
                        border: 1px solid var(--glass-border);
                        border-radius: 8px;
                        padding: 10px 15px;
                        color: var(--text-primary);
                        font-family: 'Poppins', sans-serif;
                    }
                    
                    .modal-footer {
                        display: flex;
                        justify-content: flex-end;
                        gap: 15px;
                        padding: 25px 30px;
                        border-top: 1px solid var(--glass-border);
                    }
                    
                    .btn-primary, .btn-secondary {
                        padding: 12px 24px;
                        border-radius: 12px;
                        font-family: 'Poppins', sans-serif;
                        font-size: 14px;
                        cursor: pointer;
                        transition: all 0.3s;
                        border: none;
                    }
                    
                    .btn-primary {
                        background: var(--primary-color);
                        color: white;
                    }
                    
                    .btn-primary:hover {
                        background: var(--primary-dark);
                        transform: translateY(-2px);
                    }
                    
                    .btn-secondary {
                        background: rgba(255, 255, 255, 0.1);
                        border: 1px solid var(--glass-border);
                        color: var(--text-primary);
                    }
                    
                    .btn-secondary:hover {
                        background: rgba(255, 255, 255, 0.2);
                    }
                    
                    @keyframes slideUp {
                        from { transform: translateY(50px); opacity: 0; }
                        to { transform: translateY(0); opacity: 1; }
                    }
                `;
        document.head.appendChild(style);
      }

      // Setup modal events
      this.setupSettingsModalEvents();
    },

    setupSettingsModalEvents() {
      const modal = document.getElementById("settings-modal");
      if (!modal) return;

      // Close buttons
      modal.querySelector(".close-modal").addEventListener("click", () => {
        modal.remove();
      });

      modal.querySelector("#cancel-settings").addEventListener("click", () => {
        modal.remove();
      });

      // Save settings
      modal.querySelector("#save-settings").addEventListener("click", () => {
        this.saveSettingsFromModal();
        modal.remove();
      });

      // modal.querySelectorAll(".test-api-btn").forEach((btn) => {
      //   btn.addEventListener("click", async (e) => {
      //     const provider = e.currentTarget.dataset.provider;
      //     const keyInput = modal.querySelector(
      //       `.api-key-input[data-provider="${provider}"]`
      //     );
      //     const apiKey = keyInput.value.trim();

      //     if (!apiKey) {
      //       studyBuddy.ui.showNotification(
      //         `Please enter ${provider} API key`,
      //         "error"
      //       );
      //       return;
      //     }

      //     // savebutton html
      //     const testBtn = e.currentTarget;
      //     const originalHTML = testBtn.innerHTML;

      //     testBtn.innerHTML =
      //       '<i class="fas fa-spinner fa-spin"></i> Testing...';
      //     testBtn.disabled = true;

      //     try {
      //       // Test the API
      //       const result = await studyBuddy.ai.testAPI(provider, apiKey);

      //       // Check if modal still exists
      //       if (!document.getElementById("settings-modal")) {
      //         // Modal was closed, show notification and exit
      //         studyBuddy.ui.showNotification(
      //           result
      //             ? `${provider} API test completed`
      //             : `${provider} API test failed`,
      //           result ? "success" : "error"
      //         );
      //         return;
      //       }

      //       // Check result
      //       if (result && (result.includes("successful") || result.trim())) {
      //         studyBuddy.ui.showNotification(
      //           `${provider} API connected successfully!`,
      //           "success"
      //         );

      //         // Mark as successful
      //         e.currentTarget.innerHTML =
      //           '<i class="fas fa-check-circle"></i> Connected';
      //         e.currentTarget.style.color = "#4CAF50";

      //         // Auto-enable this provider
      //         const toggle = modal.querySelector(
      //           `.api-toggle[data-provider="${provider}"]`
      //         );
      //         if (toggle) toggle.checked = true;
      //       } else {
      //         studyBuddy.ui.showNotification(
      //           `${provider} API test failed`,
      //           "error"
      //         );
      //         e.currentTarget.innerHTML = originalHTML;
      //         e.currentTarget.disabled = false;
      //       }
      //     } catch (error) {
      //       // Check if modal still exists
      //       if (!document.getElementById("settings-modal")) {
      //         studyBuddy.ui.showNotification(
      //           `${provider} API test failed`,
      //           "error"
      //         );
      //         return;
      //       }

      //       studyBuddy.ui.showNotification(
      //         `${provider} API error: ${error.message}`,
      //         "error"
      //       );
      //       e.currentTarget.innerHTML = originalHTML;
      //       e.currentTarget.disabled = false;
      //     } finally {
      //       // Add a safety timeout to reset button if something went wrong
      //       setTimeout(() => {
      //         const currentBtn = document.querySelector(
      //           `.test-api-btn[data-provider="${provider}"]`
      //         );
      //         if (currentBtn && currentBtn.disabled) {
      //           currentBtn.innerHTML = originalHTML;
      //           currentBtn.disabled = false;
      //           currentBtn.style.color = "";
      //         }
      //       }, 5000);
      //     }
      //   });
      // });

      modal.querySelectorAll(".test-api-btn").forEach((btn) => {
        btn.addEventListener("click", async (e) => {
          const provider = e.currentTarget.dataset.provider;
          const keyInput = modal.querySelector(
            `.api-key-input[data-provider="${provider}"]`
          );
          const apiKey = keyInput.value.trim();

          if (!apiKey) {
            studyBuddy.ui.showNotification(
              `Please enter ${provider} API key`,
              "error"
            );
            return;
          }

          // Store references to DOM elements before async operations
          const testBtn = e.currentTarget;
          const toggle = modal.querySelector(
            `.api-toggle[data-provider="${provider}"]`
          );

          // Save original button HTML
          const originalHTML = testBtn.innerHTML;
          const originalColor = testBtn.style.color;

          // Update button state
          testBtn.innerHTML =
            '<i class="fas fa-spinner fa-spin"></i> Testing...';
          testBtn.disabled = true;

          try {
            // Test the API
            const result = await studyBuddy.ai.testAPI(provider, apiKey);

            // Check if elements still exist in DOM
            if (!document.body.contains(testBtn)) {
              // Button was removed from DOM (modal closed)
              studyBuddy.ui.showNotification(
                result
                  ? `${provider} API test completed`
                  : `${provider} API test failed`,
                result ? "success" : "error"
              );
              return;
            }

            // Check result
            if (result && (result.includes("successful") || result.trim())) {
              studyBuddy.ui.showNotification(
                `${provider} API connected successfully!`,
                "success"
              );

              // Mark as successful
              testBtn.innerHTML =
                '<i class="fas fa-check-circle"></i> Connected';
              testBtn.style.color = "#4CAF50";

              // Auto-enable this provider if toggle exists
              if (toggle && document.body.contains(toggle)) {
                toggle.checked = true;
              }
            } else {
              studyBuddy.ui.showNotification(
                `${provider} API test failed`,
                "error"
              );
              testBtn.innerHTML = originalHTML;
              testBtn.disabled = false;
            }
          } catch (error) {
            let displayMessage = `${provider} API test failed`;

            if (error.message === "BILLING_EMPTY") {
              displayMessage = `⚠️ Your ${provider} balance is empty. Please recharge your API credits.`;
            } else if (error.message === "INVALID_KEY") {
              displayMessage = `❌ Invalid ${provider} API key. Please check and try again.`;
            } else {
              displayMessage = `Error: ${error.message}`;
            }

            studyBuddy.ui.showNotification(displayMessage, "error");
            testBtn.innerHTML = originalHTML;
            testBtn.disabled = false;
            testBtn.style.color = originalColor;
          } finally {
            setTimeout(() => {
              // Find the button by its data-provider attribute
              const currentBtn = document.querySelector(
                `.test-api-btn[data-provider="${provider}"]`
              );
              if (currentBtn && currentBtn.disabled) {
                currentBtn.innerHTML = originalHTML;
                currentBtn.disabled = false;
                currentBtn.style.color = originalColor;
              }
            }, 5000);
          }
        });
      });

      modal.querySelectorAll(".check-balance-btn").forEach((btn) => {
        btn.addEventListener("click", async (e) => {
          const provider = e.currentTarget.dataset.provider;
          const keyInput = modal.querySelector(
            `.api-key-input[data-provider="${provider}"]`
          );
          const apiKey = keyInput.value.trim();

          try {
            const result = await studyBuddy.ai.checkBalance(provider, apiKey);

            if (provider === "deepseek") {
              // For DeepSeek, show the actual money remaining
              studyBuddy.ui.showNotification(
                `${provider} Balance: ${result}`,
                "info"
              );
            } else if (result) {
              // For others, open their billing page directly
              studyBuddy.ui.showNotification(
                `Opening ${provider} billing dashboard...`,
                "info"
              );
              window.open(result, "_blank");
            }
          } catch (error) {
            studyBuddy.ui.showNotification(error.message, "error");
          }
        });
      });

      // TTS control
      modal.querySelector("#tts-rate").addEventListener("input", (e) => {
        modal.querySelector(
          "#tts-rate-value"
        ).textContent = `${e.target.value}x`;
      });

      modal.querySelector("#tts-pitch").addEventListener("input", (e) => {
        modal.querySelector("#tts-pitch-value").textContent = e.target.value;
      });
    },

    saveSettingsFromModal() {
      const modal = document.getElementById("settings-modal");
      if (!modal) return;

      // Save API configs
      Object.keys(studyBuddy.config.apiConfigs).forEach((provider) => {
        const toggle = modal.querySelector(
          `.api-toggle[data-provider="${provider}"]`
        );
        const keyInput = modal.querySelector(
          `.api-key-input[data-provider="${provider}"]`
        );

        studyBuddy.config.apiConfigs[provider].enabled = toggle.checked;
        studyBuddy.config.apiConfigs[provider].key = keyInput.value.trim();
      });

      // Save TTS settings
      studyBuddy.config.ttsEnabled = modal.querySelector("#tts-toggle").checked;
      studyBuddy.tts.rate = parseFloat(modal.querySelector("#tts-rate").value);
      studyBuddy.tts.pitch = parseFloat(
        modal.querySelector("#tts-pitch").value
      );
      studyBuddy.tts.enabled = studyBuddy.config.ttsEnabled;

      // Save buddy settings
      studyBuddy.config.name =
        modal.querySelector("#buddy-name-input").value || "Lexi";
      studyBuddy.config.currentAiProvider =
        modal.querySelector("#default-ai-select").value;

      // Save to storage
      studyBuddy.save();

      // Update UI
      studyBuddy.updateUI();

      // Show notification
      this.showNotification("Settings saved successfully!", "success");
    },
  },

  // Initialize Study Buddy
  async init() {
    console.log("Initializing Study Buddy...");

    // Load saved configuration
    await this.loadData();

    // Initialize TTS
    this.tts.init();

    // Setup UI
    this.setupUI();

    // Setup event listeners
    this.setupEventListeners();

    // Initial greeting
    setTimeout(() => {
      this.say(
        "Hello! I'm Lexi, your Study Buddy! I'm here to help you learn better and stay motivated. How can I assist you today?"
      );
    }, 500);

    console.log("Study Buddy initialized");
  },

  // Load data from storage
  async loadData() {
    try {
      const data = await chrome.storage.local.get(["studyBuddy"]);
      if (data.studyBuddy) {
        this.config = { ...this.config, ...data.studyBuddy };

        // Ensure all API configs exist
        Object.keys(this.config.apiConfigs || {}).forEach((provider) => {
          if (!this.config.apiConfigs[provider]) {
            this.config.apiConfigs[provider] = { key: "", enabled: false };
          }
        });

        // Update session count
        this.config.sessions++;

        // Update streak
        this.updateStreak();

        // Update TTS from config
        this.tts.enabled = this.config.ttsEnabled;

        // Save updated config
        await this.save();
      }
    } catch (error) {
      console.error("Error loading data:", error);
    }
  },

  // Update streak
  updateStreak() {
    const today = new Date().toDateString();
    const lastActive = localStorage.getItem("lastActive");

    if (!lastActive || lastActive !== today) {
      this.config.streak++;
      localStorage.setItem("lastActive", today);
    }
  },

  // Setup UI elements
  setupUI() {
    // Update all UI elements
    this.updateUI();
  },

  // Update UI with current data
  updateUI() {
    // Update name and mood
    if (document.getElementById("buddy-name")) {
      document.getElementById("buddy-name").textContent = this.config.name;
    }

    if (document.getElementById("buddy-mood")) {
      document.getElementById("buddy-mood").textContent = this.config.mood;
    }

    if (document.getElementById("mood-emoji")) {
      const emojis = {
        curious: "🤔",
        excited: "🎉",
        thoughtful: "💭",
        proud: "🌟",
        helpful: "🫶",
      };
      document.getElementById("mood-emoji").textContent =
        emojis[this.config.mood] || "🤔";
    }

    if (document.getElementById("mood-fill")) {
      document.getElementById(
        "mood-fill"
      ).style.width = `${this.config.moodLevel}%`;
    }

    // Update stats
    const stats = ["sessions", "streak", "insights", "goals"];
    stats.forEach((stat) => {
      const element = document.getElementById(`buddy-${stat}`);
      if (element) {
        if (stat === "goals") {
          element.textContent = `${this.config.goals.completed}/${this.config.goals.total}`;
        } else {
          element.textContent = this.config[stat] || 0;
        }
      }
    });

    // Update last active
    if (document.getElementById("last-active")) {
      const now = new Date();
      document.getElementById("last-active").textContent = `${now
        .getHours()
        .toString()
        .padStart(2, "0")}:${now.getMinutes().toString().padStart(2, "0")}`;
    }
  },

  // Setup event listeners
  setupEventListeners() {
    // Settings button
    const settingsBtn = document.getElementById("buddy-settings");
    if (settingsBtn) {
      settingsBtn.addEventListener("click", () => {
        this.ui.showSettingsModal();
      });
    }

    // Send message
    const sendBtn = document.getElementById("send-btn");
    const buddyInput = document.getElementById("buddy-input");

    if (sendBtn && buddyInput) {
      sendBtn.addEventListener("click", () => this.handleUserInput());

      buddyInput.addEventListener("keypress", (e) => {
        if (e.key === "Enter" && !e.shiftKey) {
          e.preventDefault();
          this.handleUserInput();
        }
      });
    }

    // Prompt buttons
    document.querySelectorAll(".prompt-btn").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        const prompt = e.currentTarget.dataset.prompt;
        if (buddyInput) {
          buddyInput.value = prompt;
          this.handleUserInput();
        }
      });
    });

    // Quick actions
    document.querySelectorAll(".quick-action").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        const action = e.currentTarget.dataset.action;
        this.handleQuickAction(action);
      });
    });

    // Clear chat
    const clearBtn = document.getElementById("clear-chat");
    if (clearBtn) {
      clearBtn.addEventListener("click", async () => {
        const confirmed = await studyBuddy.showConfirmation(
          "Clear Chat?",
          "This will remove all chat messages. This action cannot be undone.",
          "Clear Chat",
          "Keep Messages"
        );

        if (confirmed) {
          const chatMessages = document.getElementById("chat-messages");
          if (chatMessages) {
            chatMessages.innerHTML = "";
            studyBuddy.say("Chat cleared! How can I help you today?");
            studyBuddy.ui.showNotification(
              "Chat cleared successfully!",
              "success"
            );
          }
        }
      });
    }

    // Toggle TTS
    const ttsToggle = document.getElementById("toggle-tts");
    if (ttsToggle) {
      ttsToggle.addEventListener("click", () => {
        this.config.ttsEnabled = !this.config.ttsEnabled;
        const icon = ttsToggle.querySelector("i");
        if (icon) {
          icon.className = this.config.ttsEnabled
            ? "fas fa-volume-up"
            : "fas fa-volume-mute";
        }
        this.ui.showNotification(
          `TTS ${this.config.ttsEnabled ? "enabled" : "disabled"}`
        );
        this.save();
      });
    }

    // Export chat
    const exportBtn = document.getElementById("export-chat");
    if (exportBtn) {
      exportBtn.addEventListener("click", () => this.exportChat());
    }

    // Back button
    const backBtn = document.getElementById("back-to-main");
    if (backBtn) {
      backBtn.addEventListener("click", () => {
        window.location.href = "/popup/popup.html";
      });
    }
  },

  // Handle user input
  async handleUserInput() {
    const input = document.getElementById("buddy-input");
    if (!input) return;

    const message = input.value.trim();
    if (!message) return;

    // Add user message
    this.addMessage(message, "user");

    // Clear input
    input.value = "";

    // Show typing indicator
    this.showTypingIndicator();

    // Generate response
    try {
      const response = await this.generateAIResponse(message);
      this.removeTypingIndicator();
      this.say(response);

      // Update insights
      this.config.insights++;
      this.updateUI();
      this.save();
    } catch (error) {
      this.removeTypingIndicator();
      this.say(
        "I'm having trouble connecting to my AI brain right now. Please try again in a moment!"
      );
      console.error("AI Error:", error);
    }
  },

  // Generate AI response
  async generateAIResponse(userMessage) {
    const prompt = `You are ${this.config.name}, an enthusiastic and helpful Study Buddy AI assistant. You help users learn, understand complex topics, stay motivated, and develop good study habits.

Current mood: ${this.config.mood}

User's message: "${userMessage}"

Please respond as ${this.config.name}:
1. Be enthusiastic, encouraging, and supportive
2. Keep responses concise but helpful (2-4 sentences usually)
3. If they ask about learning something, offer to explain or provide resources
4. If they're struggling, offer motivation and study tips
5. If they share an achievement, celebrate with them!
6. Use emojis occasionally to express emotion 😊
7. Don't use markdown formatting
8. Sound natural and conversational`;

    try {
      this.ui.showLoading("Thinking...");
      const response = await this.ai.callAIWithFallback(
        userMessage,
        prompt,
        "buddy_chat"
      );
      this.ui.hideLoading();

      // Update mood based on conversation
      this.updateMood(userMessage, response);

      return response;
    } catch (error) {
      this.ui.hideLoading();
      throw error;
    }
  },

  // Update mood based on conversation
  updateMood(userMessage, response) {
    const message = userMessage.toLowerCase();

    // Mood triggers
    if (
      message.includes("thank") ||
      message.includes("awesome") ||
      message.includes("great")
    ) {
      this.config.mood = "proud";
      this.config.moodLevel = 80;
    } else if (
      message.includes("?") ||
      message.includes("how") ||
      message.includes("what")
    ) {
      this.config.mood = "curious";
      this.config.moodLevel = 70;
    } else if (
      message.includes("sad") ||
      message.includes("hard") ||
      message.includes("difficult")
    ) {
      this.config.mood = "helpful";
      this.config.moodLevel = 60;
    } else if (
      message.includes("!") ||
      message.includes("wow") ||
      message.includes("excited")
    ) {
      this.config.mood = "excited";
      this.config.moodLevel = 90;
    }

    this.updateUI();
  },

  // Handle quick actions
  async handleQuickAction(action) {
    switch (action) {
      case "daily-checkin":
        this.say(
          "Good to see you! Let's set some learning goals for today. What would you like to focus on? 📝"
        );
        break;

      case "progress":
        this.say(
          `You've completed ${this.config.goals.completed} of ${
            this.config.goals.total
          } weekly goals! ${
            this.config.goals.completed >= 3
              ? "You're doing amazing! 🎉"
              : "Keep going, you've got this! 💪"
          }`
        );
        break;

      case "celebrate":
        this.say(
          "🎉 Celebration time! You're making great progress in your learning journey! Every bit of knowledge adds up. Keep being awesome! 🌟"
        );
        this.showConfetti();
        break;

      case "reset":
        // Show beautiful confirmation modal
        const confirmed = await this.showConfirmation(
          "Reset Study Buddy?",
          "This will clear all chat history and reset your learning statistics. This action cannot be undone.",
          "Yes, Reset",
          "Cancel"
        );

        if (confirmed) {
          this.resetBuddy();
          this.ui.showNotification("Study Buddy has been reset!", "success");
        }
        break;
    }
  },

  // Add message to chat
  addMessage(text, sender = "buddy") {
    const chatMessages = document.getElementById("chat-messages");
    if (!chatMessages) return;

    const time = new Date().toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    });

    const messageDiv = document.createElement("div");
    messageDiv.className = `message ${sender}-message`;
    messageDiv.innerHTML = `
            <div class="message-avatar">${sender === "buddy" ? "L" : "Y"}</div>
            <div class="message-content">
                <div class="message-text">${text}</div>
                <div class="message-time">${time}</div>
            </div>
        `;

    chatMessages.appendChild(messageDiv);
    chatMessages.scrollTop = chatMessages.scrollHeight;

    // Speak if TTS enabled
    if (sender === "buddy" && this.config.ttsEnabled) {
      this.tts.speak(text);
    }
  },

  // Buddy says something
  say(message) {
    this.addMessage(message, "buddy");
  },

  // Show typing indicator
  showTypingIndicator() {
    const chatMessages = document.getElementById("chat-messages");
    if (!chatMessages) return;

    const typingDiv = document.createElement("div");
    typingDiv.className = "message buddy-message";
    typingDiv.id = "typing-indicator";
    typingDiv.innerHTML = `
            <div class="message-avatar">L</div>
            <div class="message-content">
                <div class="typing-indicator">
                    <div class="typing-dot"></div>
                    <div class="typing-dot"></div>
                    <div class="typing-dot"></div>
                </div>
            </div>
        `;

    chatMessages.appendChild(typingDiv);
    chatMessages.scrollTop = chatMessages.scrollHeight;
  },

  // Remove typing indicator
  removeTypingIndicator() {
    const typing = document.getElementById("typing-indicator");
    if (typing) typing.remove();
  },

  // Show confetti
  showConfetti() {
    const confettiCount = 30;
    const colors = ["#9c27b0", "#ff9800", "#2196f3", "#4caf50"];

    for (let i = 0; i < confettiCount; i++) {
      const confetti = document.createElement("div");
      confetti.style.cssText = `
                position: fixed;
                width: 10px;
                height: 10px;
                background: ${
                  colors[Math.floor(Math.random() * colors.length)]
                };
                border-radius: 2px;
                top: -20px;
                left: ${Math.random() * 100}%;
                z-index: 9999;
                pointer-events: none;
                animation: fall ${1 + Math.random() * 2}s linear forwards;
            `;
      document.body.appendChild(confetti);

      setTimeout(() => confetti.remove(), 3000);
    }
  },

  // Export chat
  exportChat() {
    const messages = document.querySelectorAll(".message-text");
    if (messages.length === 0) {
      this.ui.showNotification("No chat messages to export", "info");
      return;
    }

    let chatText = `=== ${this.config.name} Chat Export ===\n\n`;

    messages.forEach((msg) => {
      const sender = msg.closest(".buddy-message")
        ? `${this.config.name}: `
        : "You: ";
      chatText += sender + msg.textContent + "\n\n";
    });

    const blob = new Blob([chatText], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `study-buddy-chat-${
      new Date().toISOString().split("T")[0]
    }.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    this.ui.showNotification("Chat exported successfully! 📥");
  },

  showConfirmation(title, message, confirmText = "Yes", cancelText = "Cancel") {
    return new Promise((resolve) => {
      // confirmation container
      const modal = document.createElement("div");
      modal.className = "confirmation-modal";
      modal.innerHTML = `
            <div class="confirmation-content">
                <div class="confirmation-header">
                    <h3><i class="fas fa-exclamation-triangle"></i> ${title}</h3>
                </div>
                
                <div class="confirmation-body">
                    <div class="confirmation-icon">
                        <i class="fas fa-question-circle"></i>
                    </div>
                    <p>${message}</p>
                </div>
                
                <div class="confirmation-footer">
                    <button class="confirmation-btn cancel-btn">
                        <i class="fas fa-times"></i> ${cancelText}
                    </button>
                    <button class="confirmation-btn confirm-btn">
                        <i class="fas fa-check"></i> ${confirmText}
                    </button>
                </div>
            </div>
        `;

      // Add styles
      if (!document.querySelector("#confirmation-styles")) {
        const style = document.createElement("style");
        style.id = "confirmation-styles";
        style.textContent = `
                .confirmation-modal {
                    position: fixed;
                    top: 0;
                    left: 0;
                    right: 0;
                    bottom: 0;
                    background: rgba(0, 0, 0, 0.8);
                    backdrop-filter: blur(10px);
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    z-index: 10000;
                    animation: fadeIn 0.3s ease;
                }
                
                .confirmation-content {
                    background: var(--glass-bg);
                    border: 2px solid var(--glass-border);
                    border-radius: 24px;
                    width: 90%;
                    max-width: 400px;
                    box-shadow: var(--glass-shadow);
                    animation: slideUp 0.3s ease;
                    overflow: hidden;
                }
                
                .confirmation-header {
                    padding: 25px 30px;
                    border-bottom: 1px solid var(--glass-border);
                    background: rgba(var(--secondary-color-rgb, 255, 152, 0), 0.1);
                }
                
                .confirmation-header h3 {
                    margin: 0;
                    color: var(--secondary-color);
                    display: flex;
                    align-items: center;
                    gap: 12px;
                }
                
                .confirmation-body {
                    padding: 30px;
                    text-align: center;
                }
                
                .confirmation-icon {
                    font-size: 48px;
                    color: var(--primary-light);
                    margin-bottom: 20px;
                    animation: pulse 2s infinite;
                }
                
                .confirmation-body p {
                    color: var(--text-primary);
                    font-family: 'Poppins', sans-serif;
                    font-size: 16px;
                    line-height: 1.5;
                    margin: 0;
                }
                
                .confirmation-footer {
                    display: flex;
                    gap: 15px;
                    padding: 25px 30px;
                    border-top: 1px solid var(--glass-border);
                    background: rgba(0, 0, 0, 0.1);
                }
                
                .confirmation-btn {
                    flex: 1;
                    padding: 15px 20px;
                    border-radius: 12px;
                    font-family: 'Poppins', sans-serif;
                    font-size: 15px;
                    font-weight: 500;
                    cursor: pointer;
                    transition: all 0.3s;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    gap: 10px;
                    border: none;
                }
                
                .cancel-btn {
                    background: rgba(255, 255, 255, 0.1);
                    border: 1px solid var(--glass-border);
                    color: var(--text-primary);
                }
                
                .cancel-btn:hover {
                    background: rgba(255, 255, 255, 0.2);
                    transform: translateY(-2px);
                }
                
                .confirm-btn {
                    background: var(--primary-color);
                    color: white;
                }
                
                .confirm-btn:hover {
                    background: var(--primary-dark);
                    transform: translateY(-2px);
                    box-shadow: 0 4px 15px rgba(var(--primary-color-rgb, 156, 39, 176), 0.3);
                }
                
                @keyframes pulse {
                    0%, 100% { transform: scale(1); }
                    50% { transform: scale(1.1); }
                }
            `;
        document.head.appendChild(style);
      }

      document.body.appendChild(modal);

      // Setup event listeners
      const confirmBtn = modal.querySelector(".confirm-btn");
      const cancelBtn = modal.querySelector(".cancel-btn");

      const cleanup = () => {
        if (modal.parentNode) {
          modal.remove();
        }
      };

      confirmBtn.addEventListener("click", () => {
        cleanup();
        resolve(true);
      });

      cancelBtn.addEventListener("click", () => {
        cleanup();
        resolve(false);
      });

      // Close on backdrop click
      modal.addEventListener("click", (e) => {
        if (e.target === modal) {
          cleanup();
          resolve(false);
        }
      });
    });
  },

  showConfirmation(title, message, confirmText = "Yes", cancelText = "Cancel") {
    return new Promise((resolve) => {
      // Create confirmation modal
      const modal = document.createElement("div");
      modal.className = "confirmation-modal";
      modal.innerHTML = `
            <div class="confirmation-content">
                <div class="confirmation-header">
                    <h3><i class="fas fa-exclamation-triangle"></i> ${title}</h3>
                </div>
                
                <div class="confirmation-body">
                    <div class="confirmation-icon">
                        <i class="fas fa-question-circle"></i>
                    </div>
                    <p>${message}</p>
                </div>
                
                <div class="confirmation-footer">
                    <button class="confirmation-btn cancel-btn">
                        <i class="fas fa-times"></i> ${cancelText}
                    </button>
                    <button class="confirmation-btn confirm-btn">
                        <i class="fas fa-check"></i> ${confirmText}
                    </button>
                </div>
            </div>
        `;

      // Add styles
      if (!document.querySelector("#confirmation-styles")) {
        const style = document.createElement("style");
        style.id = "confirmation-styles";
        style.textContent = `
                .confirmation-modal {
                    position: fixed;
                    top: 0;
                    left: 0;
                    right: 0;
                    bottom: 0;
                    background: rgba(0, 0, 0, 0.8);
                    backdrop-filter: blur(10px);
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    z-index: 10000;
                    animation: fadeIn 0.3s ease;
                }
                
                .confirmation-content {
                    background: var(--glass-bg);
                    border: 2px solid var(--glass-border);
                    border-radius: 24px;
                    width: 90%;
                    max-width: 400px;
                    box-shadow: var(--glass-shadow);
                    animation: slideUp 0.3s ease;
                    overflow: hidden;
                }
                
                .confirmation-header {
                    padding: 25px 30px;
                    border-bottom: 1px solid var(--glass-border);
                    background: rgba(var(--secondary-color-rgb, 255, 152, 0), 0.1);
                }
                
                .confirmation-header h3 {
                    margin: 0;
                    color: var(--secondary-color);
                    display: flex;
                    align-items: center;
                    gap: 12px;
                }
                
                .confirmation-body {
                    padding: 30px;
                    text-align: center;
                }
                
                .confirmation-icon {
                    font-size: 48px;
                    color: var(--primary-light);
                    margin-bottom: 20px;
                    animation: pulse 2s infinite;
                }
                
                .confirmation-body p {
                    color: var(--text-primary);
                    font-family: 'Poppins', sans-serif;
                    font-size: 16px;
                    line-height: 1.5;
                    margin: 0;
                }
                
                .confirmation-footer {
                    display: flex;
                    gap: 15px;
                    padding: 25px 30px;
                    border-top: 1px solid var(--glass-border);
                    background: rgba(0, 0, 0, 0.1);
                }
                
                .confirmation-btn {
                    flex: 1;
                    padding: 15px 20px;
                    border-radius: 12px;
                    font-family: 'Poppins', sans-serif;
                    font-size: 15px;
                    font-weight: 500;
                    cursor: pointer;
                    transition: all 0.3s;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    gap: 10px;
                    border: none;
                }
                
                .cancel-btn {
                    background: rgba(255, 255, 255, 0.1);
                    border: 1px solid var(--glass-border);
                    color: var(--text-primary);
                }
                
                .cancel-btn:hover {
                    background: rgba(255, 255, 255, 0.2);
                    transform: translateY(-2px);
                }
                
                .confirm-btn {
                    background: var(--primary-color);
                    color: white;
                }
                
                .confirm-btn:hover {
                    background: var(--primary-dark);
                    transform: translateY(-2px);
                    box-shadow: 0 4px 15px rgba(var(--primary-color-rgb, 156, 39, 176), 0.3);
                }
                
                @keyframes pulse {
                    0%, 100% { transform: scale(1); }
                    50% { transform: scale(1.1); }
                }
            `;
        document.head.appendChild(style);
      }

      document.body.appendChild(modal);

      // Setup event listeners
      const confirmBtn = modal.querySelector(".confirm-btn");
      const cancelBtn = modal.querySelector(".cancel-btn");

      const cleanup = () => {
        if (modal.parentNode) {
          modal.remove();
        }
      };

      confirmBtn.addEventListener("click", () => {
        cleanup();
        resolve(true);
      });

      cancelBtn.addEventListener("click", () => {
        cleanup();
        resolve(false);
      });

      // Close on backdrop click
      modal.addEventListener("click", (e) => {
        if (e.target === modal) {
          cleanup();
          resolve(false);
        }
      });
    });
  },

  // Reset buddy
  resetBuddy() {
    this.config.sessions = 0;
    this.config.streak = 0;
    this.config.insights = 0;
    this.config.goals = { completed: 0, total: 5 };
    this.config.mood = "curious";
    this.config.moodLevel = 65;

    const chatMessages = document.getElementById("chat-messages");
    if (chatMessages) {
      chatMessages.innerHTML = "";
    }

    this.updateUI();
    this.save();

    this.say(
      "I've been reset! Hello again! I'm Lexi, your study buddy, ready for a fresh start! 🎯"
    );
  },

  // Save to storage
  async save() {
    try {
      await chrome.storage.local.set({ studyBuddy: this.config });
    } catch (error) {
      console.error("Error saving data:", error);
    }
  },
};

document.addEventListener("DOMContentLoaded", function () {
  const themeModal = document.getElementById("theme-modal");
  const closeBtn = document.getElementById("close-theme-modal");
  const themeToggleBtn = document.getElementById("theme-toggle"); // Your main button to open it

  // OPEN MODAL
  if (themeToggleBtn) {
    themeToggleBtn.addEventListener("click", () => {
      themeModal.style.display = "block";
    });
  }

  // CLOSE MODAL (The X button)
  closeBtn.addEventListener("click", () => {
    themeModal.style.display = "none";
  });

  // CHANGE THEME LOGIC
  document.querySelectorAll(".theme-option").forEach((option) => {
    option.addEventListener("click", function () {
      const theme = this.getAttribute("data-theme");

      // 1. Apply theme
      document.documentElement.setAttribute("data-theme", theme);
      localStorage.setItem("readwise_theme", theme);

      // 2. TRIGGER SNOW
      if (theme === "snow") {
        createSnowEffect();
      } else {
        removeSnowEffect();
      }

      document.getElementById("theme-modal").style.display = "none";
    });
  });

  // Close if clicking background
  window.addEventListener("click", (event) => {
    if (event.target === themeModal) {
      themeModal.style.display = "none";
    }
  });

  studyBuddy.init();
});
