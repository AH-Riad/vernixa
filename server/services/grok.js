import Groq from "groq-sdk";

export const getGroqModel = () =>
  process.env.GROQ_MODEL?.trim() || "openai/gpt-oss-20b";

const createServiceError = (message, statusCode = 502) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

// Groq retired llama-3.1-8b-instant on August 16, 2026.
// GPT-OSS 20B is Groq's recommended replacement.
export const groqChat = async (prompt, maxCompletionTokens = 1000) => {
  const apiKey = process.env.GROQ_API_KEY;

  if (!apiKey) {
    throw createServiceError(
      "GROQ_API_KEY is missing. Add it to the backend environment variables.",
      503,
    );
  }

  if (!prompt || !String(prompt).trim()) {
    throw createServiceError("The AI prompt cannot be empty.", 400);
  }

  const requestedTokens = Number(maxCompletionTokens);
  const tokenLimit = Number.isFinite(requestedTokens)
    ? Math.min(Math.max(Math.floor(requestedTokens), 64), 8192)
    : 1000;

  const groq = new Groq({ apiKey });

  try {
    const response = await groq.chat.completions.create({
      model: getGroqModel(),
      messages: [{ role: "user", content: String(prompt) }],
      temperature: 0.6,
      top_p: 0.95,
      max_completion_tokens: tokenLimit,
      reasoning_effort: "low",
      reasoning_format: "hidden",
    });

    const content = response.choices?.[0]?.message?.content?.trim();

    if (!content) {
      throw createServiceError(
        "The AI model returned an empty response. Please try again.",
        502,
      );
    }

    return content;
  } catch (error) {
    const status = error.status ?? error.statusCode;

    if (status === 429) {
      throw createServiceError(
        "The Groq free-tier limit has been reached. Please wait and try again.",
        429,
      );
    }
    if (status === 401 || status === 403) {
      throw createServiceError(
        "Groq rejected the API key. Check GROQ_API_KEY in your backend environment variables.",
        502,
      );
    }
    if (status === 404) {
      throw createServiceError(
        `Groq model '${getGroqModel()}' is unavailable. Check GROQ_MODEL.`,
        502,
      );
    }
    if (error.statusCode) throw error;

    console.error("Groq API error:", error.message);
    throw createServiceError(
      "Groq could not complete the AI request. Check the backend logs and try again.",
      502,
    );
  }
};
