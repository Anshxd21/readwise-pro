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
});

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
