
chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: "summarizeSelection",
    title: "Summarize with ReadWise Pro",
    contexts: ["selection"],
  });

  chrome.contextMenus.create({
    id: "explainSelection",
    title: "Explain Like I'm 5",
    contexts: ["selection"],
  });
});

//handle context menu clicks
chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId === "summarizeSelection" && info.selectionText) {
    //store the selected text
    await chrome.storage.local.set({
      pending_text: info.selectionText,
      pending_action: "summarize",
    });

    // open the popup
    chrome.action.openPopup();
  } else if (info.menuItemId === "explainSelection" && info.selectionText) {
    await chrome.storage.local.set({
      pending_text: info.selectionText,
      pending_action: "eli5",
    });

    chrome.action.openPopup();
  }
});

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === "summarize") {
    summarizeText(request.text)
      .then((summary) => sendResponse({ success: true, summary }))
      .catch((error) => sendResponse({ success: false, error: error.message }));
    return true; 
  }

  if (request.action === "extract_concepts") {
    extractConcepts(request.text)
      .then((concepts) => sendResponse({ success: true, concepts }))
      .catch((error) => sendResponse({ success: false, error: error.message }));
    return true;
  }
});

async function summarizeText(text) {
  const data = await chrome.storage.local.get("openai_api_key");
  if (!data.openai_api_key) {
    throw new Error("OpenAI API key not configured");
  }

  return "Background summarization would go here. In practice, call OpenAI API.";
}

async function extractConcepts(text) {
  return ["Concept 1", "Concept 2", "Concept 3"];
}

//installation handle
chrome.runtime.onInstalled.addListener((details) => {
  if (details.reason === "install") {
    chrome.runtime.openOptionsPage();
  }
});
