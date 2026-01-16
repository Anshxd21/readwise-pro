document.addEventListener("DOMContentLoaded", function () {
  const themeModal = document.getElementById("theme-modal");
  const closeBtn = document.getElementById("close-theme-modal");
  const themeToggleBtn = document.getElementById("theme-toggle");
  if (themeToggleBtn) {
    themeToggleBtn.addEventListener("click", () => {
      themeModal.style.display = "block";
    });
  }

  closeBtn.addEventListener("click", () => {
    themeModal.style.display = "none";
  });

  //theme logic
  document.querySelectorAll(".theme-option").forEach((option) => {
    option.addEventListener("click", function () {
      const theme = this.getAttribute("data-theme");

      document.documentElement.setAttribute("data-theme", theme);
      localStorage.setItem("readwise_theme", theme);
      if (theme === "snow") {
        createSnowEffect();
      } else {
        removeSnowEffect();
      }

      document.getElementById("theme-modal").style.display = "none";
    });
  });

  window.addEventListener("click", (event) => {
    if (event.target === themeModal) {
      themeModal.style.display = "none";
    }
  });

  setupFeedbackForm();
});

function createSnowEffect() {
  removeSnowEffect();

  const snowContainer = document.createElement("div");
  snowContainer.id = "snow-container";
  document.body.appendChild(snowContainer);

  // snowflakes
  for (let i = 0; i < 50; i++) {
    createSnowflake(snowContainer);
  }
}

function createSnowflake(container) {
  const snowflake = document.createElement("div");
  snowflake.className = "snowflake";
  snowflake.innerHTML = "❄";

  const size = Math.random() * 1.2 + 0.5;
  const startX = Math.random() * 100;
  const duration = Math.random() * 5 + 5;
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

let selectedFiles = [];
const maxTotalSize = 5 * 1024 * 1024; // 5MB

function setupFeedbackForm() {
  document.querySelectorAll(".feedback-type").forEach((type) => {
    type.addEventListener("click", function () {
      document
        .querySelectorAll(".feedback-type")
        .forEach((t) => t.classList.remove("selected"));
      this.classList.add("selected");
      document.getElementById("feedbackType").value = this.dataset.value;
    });
  });

  // Rating selection
  document.querySelectorAll(".rating-option").forEach((option) => {
    option.addEventListener("click", function () {
      document
        .querySelectorAll(".rating-option")
        .forEach((o) => o.classList.remove("selected"));
      this.classList.add("selected");
      document.getElementById("rating").value = this.dataset.value;
    });
  });

  //file upload handling
  document
    .getElementById("attachments")
    .addEventListener("change", handleFileSelect);

  //form submission
  document
    .getElementById("submitFeedback")
    .addEventListener("click", submitFeedback);
}

function handleFileSelect(event) {
  const files = Array.from(event.target.files);
  let totalSize = selectedFiles.reduce((sum, file) => sum + file.size, 0);
  //total files
  files.forEach((file) => {
    totalSize += file.size;
  });

  if (totalSize > maxTotalSize) {
    alert("Total file size exceeds 5MB limit. Please select smaller files.");
    event.target.value = "";
    return;
  }

  if (selectedFiles.length + files.length > 5) {
    alert("Maximum 5 files allowed.");
    event.target.value = "";
    return;
  }

  //adds new files
  files.forEach((file) => {
    selectedFiles.push(file);
  });

  updateFilePreview();
}

function updateFilePreview() {
  const preview = document.getElementById("filePreview");
  preview.innerHTML = "";

  selectedFiles.forEach((file, index) => {
    const fileItem = document.createElement("div");
    fileItem.className = "file-item";

    const size = formatFileSize(file.size);

    fileItem.innerHTML = `
                    <div class="file-item-info">
                        <i class="fas ${getFileIcon(file.type)}"></i>
                        <div>
                            <div class="file-item-name">${file.name}</div>
                            <div class="file-item-size">${size}</div>
                        </div>
                    </div>
                    <button class="file-item-remove" onclick="removeFile(${index})">
                        <i class="fas fa-times"></i>
                    </button>
                `;

    preview.appendChild(fileItem);
  });

  //update file input
  const dataTransfer = new DataTransfer();
  selectedFiles.forEach((file) => dataTransfer.items.add(file));
  document.getElementById("attachments").files = dataTransfer.files;
}

function getFileIcon(mimeType) {
  if (mimeType.startsWith("image/")) return "fa-image";
  if (mimeType === "text/plain") return "fa-file-alt";
  if (mimeType === "application/pdf") return "fa-file-pdf";
  return "fa-file";
}

function formatFileSize(bytes) {
  if (bytes === 0) return "0 Bytes";
  const k = 1024;
  const sizes = ["Bytes", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
}

function removeFile(index) {
  selectedFiles.splice(index, 1);
  updateFilePreview();
}

function submitFeedback() {
  const feedbackType = document.getElementById("feedbackType").value;
  const rating = document.getElementById("rating").value;
  const message = document.getElementById("message").value.trim();

  if (!feedbackType) {
    alert("Please select a feedback type");
    return;
  }

  if (!message) {
    alert("Please enter your feedback message");
    return;
  }

  const submitBtn = document.getElementById("submitFeedback");
  submitBtn.disabled = true;
  submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Submitting...';

  const formData = {
    type: feedbackType,
    name: document.getElementById("name").value || "Anonymous",
    email: document.getElementById("email").value || "",
    rating: rating || "0",
    message: message,
    allowContact: document.getElementById("allowContact").checked,
    attachments: selectedFiles.length,
    timestamp: new Date().toISOString(),
    version: "1.0.0",
  };

  //saving feedback locally
  saveFeedbackLocally(formData);

  //api call delay
  setTimeout(() => {
    document.getElementById("feedbackForm").style.display = "none";
    document.getElementById("successMessage").style.display = "block";

    sendFeedbackEmail(formData);
  }, 1500);
}

function saveFeedbackLocally(feedback) {
  try {
    const existingFeedback = JSON.parse(
      localStorage.getItem("readwise_feedback") || "[]"
    );
    existingFeedback.push(feedback);
    localStorage.setItem("readwise_feedback", JSON.stringify(existingFeedback));
    console.log("Feedback saved locally:", feedback);
  } catch (error) {
    console.error("Error saving feedback:", error);
  }
}

function sendFeedbackEmail(feedback) {
  const subject = `ReadWise Pro Feedback: ${feedback.type}`;
  const body = `
Feedback Type: ${feedback.type}
Rating: ${feedback.rating}/5
Name: ${feedback.name}
Email: ${feedback.email || "Not provided"}
Allow Contact: ${feedback.allowContact ? "Yes" : "No"}
Attachments: ${feedback.attachments} file(s)

Message:
${feedback.message}

Submitted: ${new Date().toLocaleString()}
Version: ${feedback.version}
            `;

  const mailtoLink = `mailto:agentansh02@gmail.com?subject=${encodeURIComponent(
    subject
  )}&body=${encodeURIComponent(body)}`;
  console.log("Feedback email prepared:", { subject, body });
}

function toggleFAQ(element) {
  const answer = element.nextElementSibling;
  const icon = element.querySelector("i");

  if (answer.classList.contains("show")) {
    answer.classList.remove("show");
    icon.className = "fas fa-chevron-down";
  } else {
    document
      .querySelectorAll(".faq-answer")
      .forEach((ans) => ans.classList.remove("show"));
    document
      .querySelectorAll(".faq-question i")
      .forEach((i) => (i.className = "fas fa-chevron-down"));
    answer.classList.add("show");
    icon.className = "fas fa-chevron-up";
  }
}

window.onclick = function (event) {
  const modal = document.getElementById("theme-modal");
  if (event.target === modal) {
    closeThemeModal();
  }
};

document.addEventListener("DOMContentLoaded", function () {
  // FAQ Dropdown
  document.querySelectorAll(".faq-question").forEach((question) => {
    question.addEventListener("click", function () {
      const answer = this.nextElementSibling;
      const icon = this.querySelector("i");

      if (answer.classList.contains("show")) {
        answer.classList.remove("show");
        icon.className = "fas fa-chevron-down";
      } else {
        document
          .querySelectorAll(".faq-answer")
          .forEach((ans) => ans.classList.remove("show"));
        document
          .querySelectorAll(".faq-question i")
          .forEach((i) => (i.className = "fas fa-chevron-down"));
        answer.classList.add("show");
        icon.className = "fas fa-chevron-up";
      }
    });
  });
});
