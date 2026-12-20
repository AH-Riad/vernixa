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

// Public diagnostics run before Clerk so configuration problems are visible.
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
  res.json({ success: true, message: "QuickAI API is running.", health: "/health" });
});

app.use(clerkMiddleware());
app.use("/api/ai", aiRouter);
app.use("/api/user", userRouter);

app.use((error, _req, res, _next) => {
  console.error("Unhandled server error:", error.message);
  if (res.headersSent) return;

  const statusCode = Number(error.statusCode || 500);
  res.status(statusCode >= 400 && statusCode < 600 ? statusCode : 500).json({
    success: false,
    message: error.message || "An unexpected server error occurred.",
  });
});

// Vercel uses this exported Express application as the Node function handler.
export default app;
