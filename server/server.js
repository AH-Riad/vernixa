import express from "express";
import cors from "cors";
import { clerkMiddleware } from "@clerk/express";

import connectCloudinary from "./configs/cloudinary.js";
import aiRouter from "./routes/aiRoutes.js";
import userRouter from "./routes/userRouter.js";
import { getGroqModel } from "./services/grok.js";

const app = express();

connectCloudinary();

app.use(cors());
app.use(express.json({ limit: "2mb" }));
app.use(clerkMiddleware());

app.get("/health", (_req, res) => {
  res.json({
    status: "ok",
    llm: {
      provider: "Groq",
      model: getGroqModel(),
      configured: Boolean(process.env.GROQ_API_KEY),
    },
    imageGeneration: {
      provider: "Comfy",
      configured: Boolean(process.env.COMFY_API_KEY),
    },
    databaseConfigured: Boolean(process.env.DATABASE_URL),
    cloudinaryConfigured: Boolean(
      process.env.CLOUDINARY_CLOUD_NAME &&
      process.env.CLOUDINARY_API_KEY &&
      process.env.CLOUDINARY_API_SECRET
    ),
    clerkConfigured: Boolean(process.env.CLERK_SECRET_KEY),
  });
});

app.get("/", (_req, res) => {
  res.send("QuickAI API is running. Visit /health for service configuration status.");
});

// This route checks Express routing only; it does not consume LLM quota.
app.get("/test-grok", (_req, res) => {
  res.json({
    success: true,
    message: "Backend routing is working. Use /health to check LLM configuration.",
    model: getGroqModel(),
  });
});

// Authentication is applied once per protected route inside the routers.
app.use("/api/ai", aiRouter);
app.use("/api/user", userRouter);

app.use((error, _req, res, _next) => {
  console.error("Unhandled server error:", error.message);
  if (res.headersSent) return;
  res.status(500).json({
    success: false,
    message: "An unexpected server error occurred.",
  });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`QuickAI server listening on port ${PORT}`);
});
