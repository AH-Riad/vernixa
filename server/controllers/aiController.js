import sql from "../configs/db.js";
import { v2 as cloudinary } from "cloudinary";
import fs from "fs";
import pdf from "pdf-parse/lib/pdf-parse.js";
import axios from "axios";
import { groqChat } from "../services/grok.js";

const saveCreation = async (queryFactory) => {
  try {
    await queryFactory();
    return true;
  } catch (error) {
    console.error("Creation could not be saved:", error.message);
    return false;
  }
};

const sendError = (res, error, fallback = "The request could not be completed.") => {
  console.error("AI controller error:", error.response?.data || error.message);
  const statusCode = Number(error.statusCode || error.status || 500);
  const safeStatus = statusCode >= 400 && statusCode < 600 ? statusCode : 500;
  return res.status(safeStatus).json({
    success: false,
    message: error.message || fallback,
  });
};

const getProviderErrorMessage = (error) => {
  const data = error.response?.data;
  if (typeof data === "string") return data;
  if (data?.message) return data.message;
  if (Array.isArray(data?.errors) && data.errors.length) {
    return String(data.errors[0]?.message || data.errors[0]);
  }
  return error.message || "The image provider request failed.";
};

export const generateArticle = async (req, res) => {
  try {
    const { userId, plan, free_usage } = req;
    const { prompt, length } = req.body || {};

    if (!prompt?.trim()) {
      return res.status(400).json({ success: false, message: "Please provide an article topic." });
    }
    if (plan !== "premium" && Number(free_usage || 0) >= 50) {
      return res.status(429).json({ success: false, message: "Your free generation limit has been reached." });
    }

    const content = await groqChat(prompt, length || 1200);
    const saved = await saveCreation(() => sql`
      INSERT INTO creations(user_id, prompt, content, type)
      VALUES(${userId}, ${prompt}, ${content}, 'article')
    `);
    return res.json({ success: true, content, saved });
  } catch (error) {
    return sendError(res, error, "Article generation failed.");
  }
};

export const generateBlogTitle = async (req, res) => {
  try {
    const { userId } = req;
    const { prompt } = req.body || {};

    if (!prompt?.trim()) {
      return res.status(400).json({ success: false, message: "Please provide a keyword for the blog title." });
    }

    const content = await groqChat(prompt, 180);
    const saved = await saveCreation(() => sql`
      INSERT INTO creations(user_id, prompt, content, type)
      VALUES(${userId}, ${prompt}, ${content}, 'blog-title')
    `);
    return res.json({ success: true, content, saved });
  } catch (error) {
    return sendError(res, error, "Blog title generation failed.");
  }
};

export const generateImage = async (req, res) => {
  try {
    const { userId, plan } = req;
    const { prompt, publish } = req.body || {};

    if (plan !== "premium") {
      return res.status(403).json({ success: false, message: "Image generation is available on the Premium plan." });
    }
    if (!prompt?.trim()) {
      return res.status(400).json({ success: false, message: "Please describe the image you want to generate." });
    }

    const apiKey = process.env.COMFY_API_KEY;
    if (!apiKey) {
      return res.status(503).json({
        success: false,
        message: "COMFY_API_KEY is missing. Create a Comfy API key, add credits, and configure it in the backend environment.",
      });
    }

    const response = await axios.post(
      "https://stability.comfy.org/v1/generation/stable-diffusion-xl-1024-v1-0/text-to-image",
      {
        text_prompts: [{ text: prompt }],
        cfg_scale: 7,
        height: 1024,
        width: 1024,
        samples: 1,
        steps: 30,
      },
      {
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        timeout: 120000,
      },
    );

    const base64 = response.data?.artifacts?.[0]?.base64;
    if (!base64) throw new Error("The image provider returned no image data.");

    const upload = await cloudinary.uploader.upload(
      `data:image/png;base64,${base64}`,
      { resource_type: "image" },
    );
    const saved = await saveCreation(() => sql`
      INSERT INTO creations(user_id, prompt, content, type, publish)
      VALUES(${userId}, ${prompt}, ${upload.secure_url}, 'image', ${Boolean(publish)})
    `);
    return res.json({ success: true, content: upload.secure_url, saved });
  } catch (error) {
    console.error("IMAGE GENERATION ERROR:", error.response?.data || error.message);
    return res.status(error.response?.status === 429 ? 429 : Number(error.statusCode || 502)).json({
      success: false,
      message: getProviderErrorMessage(error),
    });
  }
};

export const removeImageBackground = async (req, res) => {
  try {
    const { userId, plan } = req;
    const image = req.file;

    if (plan !== "premium") {
      return res.status(403).json({ success: false, message: "Background removal is available on the Premium plan." });
    }
    if (!image) {
      return res.status(400).json({ success: false, message: "Please upload an image." });
    }

    const result = await cloudinary.uploader.upload(image.path, {
      transformation: [{ effect: "background_removal" }],
    });
    const saved = await saveCreation(() => sql`
      INSERT INTO creations(user_id, prompt, content, type)
      VALUES(${userId}, 'Remove background', ${result.secure_url}, 'image')
    `);
    return res.json({ success: true, content: result.secure_url, saved });
  } catch (error) {
    return sendError(res, error, "Background removal failed.");
  }
};

export const removeImageObject = async (req, res) => {
  try {
    const { userId, plan } = req;
    const { object } = req.body || {};
    const image = req.file;

    if (plan !== "premium") {
      return res.status(403).json({ success: false, message: "Object removal is available on the Premium plan." });
    }
    if (!image || !object?.trim()) {
      return res.status(400).json({ success: false, message: "Please upload an image and enter the object to remove." });
    }

    const upload = await cloudinary.uploader.upload(image.path);
    const url = cloudinary.url(upload.public_id, {
      transformation: [{ effect: `gen_remove:${object.trim()}` }],
    });
    const saved = await saveCreation(() => sql`
      INSERT INTO creations(user_id, prompt, content, type)
      VALUES(${userId}, ${`Remove ${object.trim()}`}, ${url}, 'image')
    `);
    return res.json({ success: true, content: url, saved });
  } catch (error) {
    return sendError(res, error, "Object removal failed.");
  }
};

export const resumeReview = async (req, res) => {
  try {
    const { userId, plan } = req;
    const resume = req.file;

    if (plan !== "premium") {
      return res.status(403).json({ success: false, message: "Resume review is available on the Premium plan." });
    }
    if (!resume) {
      return res.status(400).json({ success: false, message: "Please upload your resume as a PDF file." });
    }

    const data = fs.readFileSync(resume.path);
    const pdfData = await pdf(data);
    if (!pdfData.text?.trim()) {
      return res.status(400).json({ success: false, message: "No readable text was found in this PDF." });
    }

    const prompt = `Review this resume and provide practical, structured feedback. Cover strengths, weaknesses, skills, experience, formatting, and specific improvements. Do not invent information.\n\nResume text:\n${pdfData.text}`;
    const content = await groqChat(prompt, 1800);
    const saved = await saveCreation(() => sql`
      INSERT INTO creations(user_id, prompt, content, type)
      VALUES(${userId}, 'Resume review', ${content}, 'resume-review')
    `);
    return res.json({ success: true, content, saved });
  } catch (error) {
    return sendError(res, error, "Resume review failed.");
  }
};
