import Groq from "groq-sdk";

export const getGroqModel = () =>
  process.env.GROQ_MODEL?.trim() || "openai/gpt-oss-20b";

const serviceError = (message, statusCode = 502) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

export const groqChat = async (prompt, maxCompletionTokens = 1000) => {
  const apiKey = process.env.GROQ_API_KEY;

  if (!apiKey) {
    throw serviceError(
      "GROQ_API_KEY is missing. Add it to the backend Vercel project's environment variables.",
      503,
    );
  }

  if (typeof prompt !== "string" || !prompt.trim()) {
    throw serviceError("The AI prompt cannot be empty.", 400);
  }

  const requestedTokens = Number(maxCompletionTokens);
  const tokenLimit = Number.isFinite(requestedTokens)
    ? Math.min(Math.max(Math.floor(requestedTokens), 64), 8192)
    : 1000;

  const groq = new Groq({ apiKey });

  try {
    const response = await groq.chat.completions.create({
      model: getGroqModel(),
      messages: [{ role: "user", content: prompt }],
      temperature: 0.6,
      top_p: 0.95,
      max_completion_tokens: tokenLimit,
      reasoning_effort: "low",
      // GPT-OSS does not support reasoning_format. Use this field instead.
      include_reasoning: false,
    });

    const content = response.choices?.[0]?.message?.content?.trim();
    if (!content) {
      throw serviceError("Groq returned an empty response. Please try again.", 502);
    }
    return content;
  } catch (error) {
    const status = error.status ?? error.statusCode;

    if (status === 429) {
      throw serviceError(
        "Groq's rate limit or daily free quota has been reached. Please wait and try again.",
        429,
      );
    }
    if (status === 401 || status === 403) {
      throw serviceError(
        "Groq rejected GROQ_API_KEY. Check the key in the backend Vercel project.",
        502,
      );
    }
    if (status === 404) {
      throw serviceError(
        `Groq model '${getGroqModel()}' is unavailable. Check GROQ_MODEL.`,
        502,
      );
    }
    if (error.statusCode) throw error;

    console.error("Groq API error:", error.message);
    throw serviceError(
      "Groq could not complete the request. Check the backend function logs.",
      502,
    );
  }
};
