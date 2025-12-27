const BACKEND_URL = "http://127.0.0.1:5000";

const chatHistory = document.getElementById("chat-history");
const userInput = document.getElementById("user-input");
const sendButton = document.getElementById("send-button");

function appendBubble(text, role) {
  const div = document.createElement("div");
  div.classList.add("chat-bubble", role === "user" ? "user" : "bot");
  div.textContent = text;
  chatHistory.appendChild(div);
  chatHistory.scrollTop = chatHistory.scrollHeight;
}

async function sendMessage() {
  const text = userInput.value.trim();
  if (!text) return;

  appendBubble(text, "user");
  userInput.value = "";

  try {
    const res = await fetch(`${BACKEND_URL}/chatbot`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: text }),
    });

    const data = await res.json();
    appendBubble(data.reply || "No reply from assistant.", "bot");
  } catch (err) {
    console.error(err);
    appendBubble("Error contacting backend chatbot.", "bot");
  }
}

sendButton.addEventListener("click", sendMessage);
userInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.shiftKey) {
    e.preventDefault();
    sendMessage();
  }
});
