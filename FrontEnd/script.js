// ===== CONFIG =====
const BACKEND_URL = "http://127.0.0.1:5000";

// ===== GENERATE RECIPE =====
const recipeForm = document.getElementById("recipe-form");
const statusEl = document.getElementById("status");
const recipeSection = document.getElementById("recipe-section");
const recipeText = document.getElementById("recipe-text");
const generateBtn = document.getElementById("generate-btn");

recipeForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  recipeSection.classList.add("hidden");
  statusEl.textContent = "Generating recipe...";
  statusEl.classList.remove("error");
  generateBtn.disabled = true;

  const dishName = document.getElementById("dishName").value.trim();
  const isVegan = document.getElementById("isVegan").checked;
  const isGlutenFree = document.getElementById("isGlutenFree").checked;
  const specialInstructions =
    document.getElementById("specialInstructions").value.trim();

  const payload = { dishName, isVegan, isGlutenFree, specialInstructions };

  try {
    const res = await fetch(`${BACKEND_URL}/generate_recipe`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    const data = await res.json();
    recipeText.textContent = data.text || "No recipe received.";

    recipeSection.classList.remove("hidden");
    statusEl.textContent = "Recipe ready ✔️";
  } catch (err) {
    console.error(err);
    statusEl.textContent =
      "Backend not responding — ensure Flask app.py is running.";
    statusEl.classList.add("error");
  } finally {
    generateBtn.disabled = false;
  }
});

// ===== SEMANTIC SEARCH + SENTIMENT =====
const searchForm = document.getElementById("search-form");
const resultsDiv = document.getElementById("results");

searchForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  await displayResults();
});

async function displayResults() {
  resultsDiv.innerHTML = "";

  const queryInput = document.getElementById("query");
  const query = queryInput.value.trim();

  if (!query) {
    resultsDiv.textContent = "Please enter a search query.";
    return false;
  }

  try {
    const res = await fetch(`${BACKEND_URL}/search`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ query }),
    });

    if (!res.ok) {
      throw new Error(`Server returned ${res.status}`);
    }

    const data = await res.json();
    console.log("Raw /search response:", data);

    const recipes = data.suggestion || [];
    const sentiments = data.sentiments || [];

    if (recipes.length === 0) {
      resultsDiv.textContent = "No recipes found for this query.";
      return false;
    }

    const recipe = recipes[0]; // top suggestion
    const sentimentMsg = sentiments[0]?.message || null;

    const container = document.createElement("div");
    container.classList.add("recipe-container");

    // Title
    const titleHeader = document.createElement("h3");
    titleHeader.textContent = recipe.title || "Recipe";
    container.appendChild(titleHeader);

    // Ingredients
    const ingredientsHeader = document.createElement("h4");
    ingredientsHeader.textContent = "Ingredients";
    container.appendChild(ingredientsHeader);

    const ingList = document.createElement("ul");
    (recipe.ingredients || []).forEach((ing) => {
      const li = document.createElement("li");
      li.textContent = ing;
      ingList.appendChild(li);
    });
    container.appendChild(ingList);

    // Instructions
    const instructionsHeader = document.createElement("h4");
    instructionsHeader.textContent = "Instructions";
    container.appendChild(instructionsHeader);

    const instList = document.createElement("ol");
    (recipe.instructions || []).forEach((step) => {
      const li = document.createElement("li");
      li.textContent = step;
      instList.appendChild(li);
    });
    container.appendChild(instList);

    // Sentiment analysis result
    if (sentimentMsg) {
      const sentimentHeader = document.createElement("h4");
      sentimentHeader.textContent = "User Feedback Sentiment";
      container.appendChild(sentimentHeader);

      const sentimentDiv = document.createElement("p");
      sentimentDiv.classList.add("sentiment");
      sentimentDiv.textContent = sentimentMsg;
      container.appendChild(sentimentDiv);
    }

    resultsDiv.appendChild(container);
  } catch (err) {
    console.error(err);
    resultsDiv.textContent =
      "Error while searching. Make sure the /search endpoint is running.";
  }

  return false;
}

// ===== FLOATING CHAT WIDGET =====
const chatToggle = document.getElementById("chat-toggle");
const chatPanel = document.getElementById("chat-panel");
const chatClose = document.getElementById("chat-close");
const chatBody = document.getElementById("chat-body");
const chatInput = document.getElementById("chat-input");
const chatSend = document.getElementById("chat-send");

chatToggle.addEventListener("click", () => {
  chatPanel.classList.toggle("hidden");
  if (!chatPanel.classList.contains("hidden")) {
    chatInput.focus();
  }
});

chatClose.addEventListener("click", () => {
  chatPanel.classList.add("hidden");
});

chatSend.addEventListener("click", sendChatMessage);
chatInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.shiftKey) {
    e.preventDefault();
    sendChatMessage();
  }
});

function appendChatBubble(text, role) {
  const div = document.createElement("div");
  div.classList.add("chat-bubble", role === "user" ? "user" : "bot");
  div.textContent = text;
  chatBody.appendChild(div);
  chatBody.scrollTop = chatBody.scrollHeight;
}

async function sendChatMessage() {
  const text = chatInput.value.trim();
  if (!text) return;

  appendChatBubble(text, "user");
  chatInput.value = "";

  try {
    const res = await fetch(`${BACKEND_URL}/chatbot`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: text }),
    });

    const data = await res.json();
    appendChatBubble(data.reply || "No reply from assistant.", "bot");
  } catch (err) {
    console.error(err);
    appendChatBubble("Error contacting backend chatbot.", "bot");
  }
}
