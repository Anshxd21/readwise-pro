// UI Controller for TTS
function createAdvancedTTSControls(container, text) {
  const sentences = text.split(/[.!?]+/).filter((s) => s.trim().length > 0);

  const advancedHTML = `
        <div class="tts-premium">
            <!-- Header with status -->
            <div class="tts-premium-header">
                <div class="tts-title">
                    <div class="tts-icon">🎧</div>
                    <h3>Premium Speech</h3>
                    <div class="tts-status-badge" id="tts-status">Ready</div>
                </div>
                <div class="tts-close-btn" id="tts-close">×</div>
            </div>
            
            <!-- Main Control Panel -->
            <div class="tts-control-panel">
                <!-- Visualizer -->
                <div class="tts-visualizer">
                    <div class="visualizer-bars" id="visualizer-bars"></div>
                    <div class="current-word-display" id="current-word">🎤</div>
                </div>
                
                <!-- Primary Controls -->
                <div class="tts-primary-controls">
                    <button class="tts-primary-btn tts-play-btn" id="tts-play">
                        <i class="fas fa-play"></i>
                    </button>
                    <button class="tts-primary-btn tts-pause-btn" id="tts-pause">
                        <i class="fas fa-pause"></i>
                    </button>
                    <button class="tts-primary-btn tts-stop-btn" id="tts-stop">
                        <i class="fas fa-stop"></i>
                    </button>
                    
                    <div class="tts-speed-control">
                        <button class="speed-down" data-action="slower">-</button>
                        <span class="speed-value">${ttsState.rate.toFixed(
                          1
                        )}x</span>
                        <button class="speed-up" data-action="faster">+</button>
                    </div>
                </div>
                
                <!-- Progress -->
                <div class="tts-progress-section">
                    <div class="progress-bar" id="tts-progress-bar">
                        <div class="progress-fill" id="tts-progress-fill"></div>
                    </div>
                    <div class="progress-info">
                        <span class="progress-text" id="progress-text">0%</span>
                        <span class="time-remaining" id="time-remaining">--:--</span>
                    </div>
                </div>
            </div>
            
            <!-- Effects & Settings -->
            <div class="tts-advanced-controls">
                <!-- Voice Effects -->
                <div class="control-section">
                    <h4><i class="fas fa-magic"></i> Voice Effects</h4>
                    <div class="effects-grid" id="effects-grid">
                        ${Object.entries(voiceEffects)
                          .map(
                            ([key, effect]) => `
                            <div class="effect-item ${
                              key === "normal" ? "active" : ""
                            }" data-effect="${key}">
                                <div class="effect-icon">${effect.icon}</div>
                                <div class="effect-name">${effect.name}</div>
                            </div>
                        `
                          )
                          .join("")}
                    </div>
                </div>
                
                <!-- Settings -->
                <div class="control-section">
                    <h4><i class="fas fa-sliders-h"></i> Settings</h4>
                    <div class="settings-grid">
                        <div class="setting-item">
                            <label class="switch">
                                <input type="checkbox" id="smart-punctuation" checked>
                                <span class="slider"></span>
                            </label>
                            <span>Smart Punctuation</span>
                        </div>
                        <div class="setting-item">
                            <label>Speed:</label>
                            <input type="range" class="range-slider" id="rate-slider" 
                                   min="0.5" max="2" step="0.1" value="${
                                     ttsState.rate
                                   }">
                            <span class="value-display" id="rate-value">${ttsState.rate.toFixed(
                              1
                            )}x</span>
                        </div>
                        <div class="setting-item">
                            <label>Pitch:</label>
                            <input type="range" class="range-slider" id="pitch-slider" 
                                   min="0.5" max="1.5" step="0.1" value="${
                                     ttsState.pitch
                                   }">
                            <span class="value-display" id="pitch-value">${ttsState.pitch.toFixed(
                              1
                            )}</span>
                        </div>
                    </div>
                </div>
                
                <!-- Sentence Navigator -->
                ${
                  sentences.length > 1
                    ? `
                <div class="control-section">
                    <h4><i class="fas fa-map"></i> Sentence Navigator</h4>
                    <div class="sentence-navigator">
                        <div class="sentence-list" id="sentence-list">
                            ${sentences
                              .map(
                                (sentence, index) => `
                                <div class="sentence-item" data-index="${index}">
                                    <div class="sentence-number">${
                                      index + 1
                                    }</div>
                                    <div class="sentence-text">${sentence
                                      .trim()
                                      .substring(0, 50)}${
                                  sentence.trim().length > 50 ? "..." : ""
                                }</div>
                                </div>
                            `
                              )
                              .join("")}
                        </div>
                    </div>
                </div>
                `
                    : ""
                }
                
                <!-- Voice Selection -->
                <div class="control-section">
                    <h4><i class="fas fa-user"></i> Voice</h4>
                    <select class="voice-select" id="voice-select">
                        <option>Loading voices...</option>
                    </select>
                </div>
            </div>
            
            <!-- Footer Stats -->
            <div class="tts-footer">
                <div class="stats-grid">
                    <div class="stat">
                        <div class="stat-label">Sentences</div>
                        <div class="stat-value" id="sentence-count">${
                          sentences.length
                        }</div>
                    </div>
                    <div class="stat">
                        <div class="stat-label">Words</div>
                        <div class="stat-value" id="word-count">${
                          text.split(/\s+/).length
                        }</div>
                    </div>
                    <div class="stat">
                        <div class="stat-label">Time</div>
                        <div class="stat-value" id="estimated-time">${Math.round(
                          (text.length / 1500) * 60
                        )}s</div>
                    </div>
                </div>
            </div>
        </div>
    `;

  container.innerHTML = advancedHTML;
  setupAdvancedControls(text);
}

function setupAdvancedControls(text) {
  const container = document.getElementById("tts-container");
  container.dataset.originalText = text;

  setTimeout(() => {
    const ttsPremium = container.querySelector(".tts-premium");
    if (ttsPremium) {
      ttsPremium.style.maxWidth = "100%";
      ttsPremium.style.width = "100%";

      //see for any overflowing elements
      const checkOverflow = () => {
        if (ttsPremium.scrollWidth > ttsPremium.clientWidth) {
          console.log("Overflow detected, applying fixes...");
          //apply emergency fixes
          ttsPremium.style.overflowX = "hidden";
          ttsPremium.style.width = "100%";

          //force all children to fit
          Array.from(ttsPremium.children).forEach((child) => {
            child.style.maxWidth = "100%";
            child.style.overflowX = "hidden";
          });
        }
      };

      checkOverflow();
      window.addEventListener("resize", checkOverflow);
    }
  }, 100);

  container.style.maxWidth = "100%";
  container.style.overflowX = "hidden";
  container.style.width = "100%";

  document.getElementById("tts-container").dataset.originalText = text;

  //initialize TTS
  initTTS()
    .then(() => {
      populateVoiceDropdown();
      setupEventListeners(text);
      createVisualizer();
      updateUIState(); 
      updateEstimatedTime();
    })
    .catch((err) => {
      console.error("TTS initialization failed:", err);
      showTTSFallbackUI(text);
    });
}

function setupEventListeners(text) {
  // Play/Pause/Stop buttons
  document.getElementById("tts-play").addEventListener("click", () => {
    if (!ttsState.isPlaying || ttsState.isPaused) {
      if (!ttsState.currentUtterance) {
        speakTextWithEffects(text);
      } else if (ttsState.isPaused) {
        resumeSpeech();
      }
    }
  });

  document.getElementById("tts-pause").addEventListener("click", pauseSpeech);
  document.getElementById("tts-stop").addEventListener("click", stopSpeech);

  // Close button
  document.getElementById("tts-close").addEventListener("click", () => {
    stopSpeech();
    document.getElementById("tts-container").style.display = "none";
  });

  // Voice effects
  document.querySelectorAll(".effect-item").forEach((item) => {
    item.addEventListener("click", function () {
      const effect = this.dataset.effect;
      setVoiceEffect(effect);

      // Update UI
      document
        .querySelectorAll(".effect-item")
        .forEach((el) => el.classList.remove("active"));
      this.classList.add("active");

      // Preview effect if not playing
      if (!ttsState.isPlaying) {
        previewEffect(effect);
      }
    });
  });

  // Settings
  document
    .getElementById("smart-punctuation")
    .addEventListener("change", function () {
      ttsState.smartPunctuation = this.checked;
    });

  // Range sliders
  document
    .getElementById("rate-slider")
    .addEventListener("input", function (e) {
      const rate = parseFloat(e.target.value);
      setRate(rate);
      document.getElementById("rate-value").textContent = rate.toFixed(1) + "x";
      document.querySelector(".speed-value").textContent =
        rate.toFixed(1) + "x";
    });

  document
    .getElementById("pitch-slider")
    .addEventListener("input", function (e) {
      const pitch = parseFloat(e.target.value);
      setPitch(pitch);
      document.getElementById("pitch-value").textContent = pitch.toFixed(1);
    });

  // Speed controls
  document
    .querySelectorAll('[data-action="slower"], [data-action="faster"]')
    .forEach((btn) => {
      btn.addEventListener("click", function () {
        const action = this.dataset.action;
        let rate = ttsState.rate;

        if (action === "slower") {
          rate = Math.max(0.5, rate - 0.1);
        } else {
          rate = Math.min(2.0, rate + 0.1);
        }

        setRate(rate);
        document.getElementById("rate-slider").value = rate;
        document.getElementById("rate-value").textContent =
          rate.toFixed(1) + "x";
        document.querySelector(".speed-value").textContent =
          rate.toFixed(1) + "x";
      });
    });

  // Sentence navigation
  document.querySelectorAll(".sentence-item").forEach((item) => {
    item.addEventListener("click", function () {
      const index = parseInt(this.dataset.index);
      jumpToSentence(index);

      // Highlight active sentence
      document
        .querySelectorAll(".sentence-item")
        .forEach((el) => el.classList.remove("active"));
      this.classList.add("active");
    });
  });
}

function createVisualizer() {
  const visualizer = document.getElementById("visualizer-bars");
  if (!visualizer) return;

  //creates audio visualization bars
  for (let i = 0; i < 20; i++) {
    const bar = document.createElement("div");
    bar.className = "visualizer-bar";
    bar.style.height = `${Math.random() * 60 + 20}%`;
    visualizer.appendChild(bar);
  }

  if (ttsState.isPlaying) {
    animateVisualizer();
  }
}

function animateVisualizer() {
  const bars = document.querySelectorAll(".visualizer-bar");
  if (!bars.length || !ttsState.isPlaying) return;

  bars.forEach((bar) => {
    bar.style.height = `${Math.random() * 60 + 20}%`;
  });

  requestAnimationFrame(() => {
    if (ttsState.isPlaying) {
      animateVisualizer();
    }
  });
}

function updateEnhancedUI(state) {
  const statusBadge = document.getElementById("tts-status");
  const playBtn = document.getElementById("tts-play");

  if (!statusBadge || !playBtn) return;

  switch (state) {
    case "playing":
      statusBadge.textContent = "Playing";
      statusBadge.className = "tts-status-badge playing";
      playBtn.innerHTML = '<i class="fas fa-pause"></i>';
      animateVisualizer();
      break;
    case "paused":
      statusBadge.textContent = "Paused";
      statusBadge.className = "tts-status-badge paused";
      playBtn.innerHTML = '<i class="fas fa-play"></i>';
      break;
    case "stopped":
      statusBadge.textContent = "Ready";
      statusBadge.className = "tts-status-badge ready";
      playBtn.innerHTML = '<i class="fas fa-play"></i>';
      break;
  }
}

function previewEffect(effectName) {
  const previewText = "This is a preview of the voice effect";
  const utterance = new SpeechSynthesisUtterance(previewText);

  if (voiceEffects[effectName]) {
    voiceEffects[effectName].apply(utterance);
  }

  speechSynthesis.speak(utterance);
}

function populateVoiceDropdown() {
  const voiceSelect = document.getElementById("voice-select");
  if (!voiceSelect) return;

  voiceSelect.innerHTML = "";

  // Get English voices
  const englishVoices = getVoicesByLanguage("en");

  if (englishVoices.length === 0) {
    voiceSelect.innerHTML = "<option>No voices available</option>";
    return;
  }

  // Create option groups by voice type
  const femaleVoices = englishVoices.filter(
    (v) =>
      v.name.toLowerCase().includes("female") ||
      v.name.toLowerCase().includes("woman") ||
      v.name.toLowerCase().includes("samantha") ||
      v.name.toLowerCase().includes("zira")
  );

  const maleVoices = englishVoices.filter(
    (v) =>
      v.name.toLowerCase().includes("male") ||
      v.name.toLowerCase().includes("man") ||
      v.name.toLowerCase().includes("david") ||
      v.name.toLowerCase().includes("mark")
  );

  const otherVoices = englishVoices.filter(
    (v) => !femaleVoices.includes(v) && !maleVoices.includes(v)
  );

  //female voices
  if (femaleVoices.length > 0) {
    const optgroup = document.createElement("optgroup");
    optgroup.label = "👩 Female Voices";
    femaleVoices.forEach((voice) => {
      const option = document.createElement("option");
      option.value = voice.name;
      option.textContent = `${voice.name
        .replace("Microsoft ", "")
        .replace("Google ", "")}`;
      optgroup.appendChild(option);
    });
    voiceSelect.appendChild(optgroup);
  }

  // male voices
  if (maleVoices.length > 0) {
    const optgroup = document.createElement("optgroup");
    optgroup.label = "👨 Male Voices";
    maleVoices.forEach((voice) => {
      const option = document.createElement("option");
      option.value = voice.name;
      option.textContent = `${voice.name
        .replace("Microsoft ", "")
        .replace("Google ", "")}`;
      optgroup.appendChild(option);
    });
    voiceSelect.appendChild(optgroup);
  }

  //other voices
  if (otherVoices.length > 0) {
    const optgroup = document.createElement("optgroup");
    optgroup.label = "🔊 Other Voices";
    otherVoices.forEach((voice) => {
      const option = document.createElement("option");
      option.value = voice.name;
      option.textContent = `${voice.name
        .replace("Microsoft ", "")
        .replace("Google ", "")}`;
      optgroup.appendChild(option);
    });
    voiceSelect.appendChild(optgroup);
  }

  if (ttsState.selectedVoice) {
    voiceSelect.value = ttsState.selectedVoice.name;
  }

  voiceSelect.addEventListener("change", function () {
    const selectedVoice = ttsState.availableVoices.find(
      (v) => v.name === this.value
    );
    if (selectedVoice) {
      setVoice(selectedVoice);

      if (!ttsState.isPlaying) {
        const preview = new SpeechSynthesisUtterance(
          "Hello, I am your selected voice."
        );
        preview.voice = selectedVoice;
        preview.rate = ttsState.rate;
        preview.pitch = ttsState.pitch;
        speechSynthesis.speak(preview);
      }
    }
  });
}

function updateUIState() {
  const state = getTTSState();

  const statusBadge = document.getElementById("tts-status");
  if (statusBadge) {
    if (state.isPlaying && !state.isPaused) {
      statusBadge.textContent = "Playing";
      statusBadge.className = "tts-status-badge playing";
    } else if (state.isPaused) {
      statusBadge.textContent = "Paused";
      statusBadge.className = "tts-status-badge paused";
    } else {
      statusBadge.textContent = "Ready";
      statusBadge.className = "tts-status-badge ready";
    }
  }

  const playBtn = document.getElementById("tts-play");
  if (playBtn) {
    if (state.isPlaying && !state.isPaused) {
      playBtn.innerHTML = '<i class="fas fa-pause"></i>';
      playBtn.title = "Pause";
    } else {
      playBtn.innerHTML = '<i class="fas fa-play"></i>';
      playBtn.title = "Play";
    }
  }


  const activeEffect = state.currentEffect || "normal";
  document.querySelectorAll(".effect-item").forEach((item) => {
    if (item.dataset.effect === activeEffect) {
      item.classList.add("active");
    } else {
      item.classList.remove("active");
    }
  });

  // Update sliders
  const rateSlider = document.getElementById("rate-slider");
  const pitchSlider = document.getElementById("pitch-slider");
  const smartPunctCheckbox = document.getElementById("smart-punctuation");

  if (rateSlider) rateSlider.value = state.rate;
  if (pitchSlider) pitchSlider.value = state.pitch;
  if (smartPunctCheckbox) smartPunctCheckbox.checked = state.smartPunctuation;

  // Update displayed values
  const rateValue = document.getElementById("rate-value");
  const pitchValue = document.getElementById("pitch-value");
  const speedValue = document.querySelector(".speed-value");

  if (rateValue) rateValue.textContent = state.rate.toFixed(1) + "x";
  if (pitchValue) pitchValue.textContent = state.pitch.toFixed(1);
  if (speedValue) speedValue.textContent = state.rate.toFixed(1) + "x";

  // Update sentence progress
  if (state.currentSentence > 0 && state.totalSentences > 0) {
    const sentenceItems = document.querySelectorAll(".sentence-item");
    sentenceItems.forEach((item, index) => {
      if (index < state.currentSentence) {
        item.classList.add("completed");
        item.classList.remove("active");
      } else if (index === state.currentSentence) {
        item.classList.add("active");
        item.classList.remove("completed");
      } else {
        item.classList.remove("active", "completed");
      }
    });

    // Update progress bar
    const progressPercent =
      (state.currentSentence / state.totalSentences) * 100;
    const progressFill = document.getElementById("tts-progress-fill");
    const progressText = document.getElementById("progress-text");

    if (progressFill) progressFill.style.width = `${progressPercent}%`;
    if (progressText)
      progressText.textContent = `${Math.round(progressPercent)}%`;
  }

  // Update visualizer animation
  if (state.isPlaying && !state.isPaused) {
    animateVisualizer();
  }

  // Update estimated time
  updateEstimatedTime();
}

function updateEstimatedTime() {
  const text =
    document.getElementById("tts-container")?.dataset?.originalText || "";
  if (!text) return;

  const wordCount = text.split(/\s+/).length;
  const estimatedSeconds = Math.round(
    (wordCount / 200) * 60 * (1 / ttsState.rate)
  ); // 200 WPM base

  const timeElement = document.getElementById("time-remaining");
  if (timeElement) {
    const minutes = Math.floor(estimatedSeconds / 60);
    const seconds = estimatedSeconds % 60;
    timeElement.textContent = `${minutes}:${seconds
      .toString()
      .padStart(2, "0")}`;
  }

  const timeStat = document.getElementById("estimated-time");
  if (timeStat) {
    timeStat.textContent = estimatedSeconds + "s";
  }
}
