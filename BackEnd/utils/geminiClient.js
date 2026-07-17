require("dotenv").config();
const { GoogleGenerativeAI } = require("@google/generative-ai");

const apiKey = process.env.GEMINI_API_KEY || process.env.API_KEY;
const defaultModelName = process.env.GEMINI_MODEL || "gemini-2.5-flash";

let genAI;

if (!apiKey) {
  console.warn("GEMINI_API_KEY is not set in .env - some features will be unavailable");
} else {
  try {
    genAI = new GoogleGenerativeAI(apiKey);
  } catch (err) {
    console.warn("Failed to initialize Gemini AI client:", err.message);
  }
}

const candidateModels = [
  defaultModelName,
  "gemini-2.5-flash",
  "gemini-2.5-pro",
  "gemini-2.0-flash",
  "gemini-2.0-flash-lite",
  "gemini-flash-latest",
].filter((v, i, a) => a.indexOf(v) === i); // deduplicate

function formatMessages(messages) {
  if (typeof messages === "string") return messages;
  if (!Array.isArray(messages)) return "";
  return messages
    .map((msg) => {
      const role = msg.role || "user";
      return `${role}: ${msg.content}`;
    })
    .join("\n");
}

async function chatWithGemini(messages) {
  if (!genAI) {
    throw new Error("Gemini AI is not initialized. GEMINI_API_KEY is required.");
  }
  
  const prompt = formatMessages(messages);
  let lastError;

  for (const modelName of candidateModels) {
    try {
      const model = genAI.getGenerativeModel({ model: modelName });
      const result = await model.generateContent(prompt);
      const text = result?.response?.text?.();

      if (!text || text.trim().length === 0) {
        throw new Error("Gemini returned empty output");
      }

      console.log(`Gemini model used: ${modelName}`);
      return text;
    } catch (error) {
      // Keep first error to return if all fail.
      if (!lastError) lastError = error;

      // Explicit 404 model on this version -> try next fallback.
      const message = error?.message || "";
      if (message.includes("models/") && message.includes("not found")) {
        console.warn(`Gemini model not available: ${modelName}. Trying next fallback.`);
        continue;
      }

      // Permit other errors to propagate if not model-specific
      console.error(`Gemini API error from model ${modelName}:`, message);
      throw new Error(`Gemini API failed: ${message}`);
    }
  }

  console.error("Gemini fallback chain failed. Last error:", lastError);
  throw new Error(`Gemini API failed: ${lastError?.message || "unknown"}`);
}

module.exports = { chatWithGemini, defaultModelName };

