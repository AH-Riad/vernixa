# QuickAI

QuickAI is an AI-powered SaaS application with a React/Vite frontend and an Express API. Features include article generation, blog-title generation, resume review, image generation, image background removal, object removal, and a community feed.

## Architecture

- **Frontend:** React, Vite, Tailwind CSS, Clerk
- **Backend:** Express 5 and Clerk Express middleware
- **Text generation:** Groq API using `openai/gpt-oss-20b`
- **Image generation:** Comfy's Stability-compatible API
- **Database:** Neon serverless PostgreSQL
- **Image storage and transformations:** Cloudinary
- **Deployment:** Vercel

## Provider migrations

### Text generation

Groq retired `llama-3.1-8b-instant` on August 16, 2026. The backend now defaults to Groq's recommended replacement, `openai/gpt-oss-20b`. Override it with `GROQ_MODEL` if needed.

### Image generation

Stability AI moved its image and 3D APIs to Comfy on December 10, 2026. Image generation now calls the compatible Comfy endpoint and uses a new `COMFY_API_KEY`. A Stability API key will not authenticate with Comfy. A Comfy account, new API key, and credits are required.

## Backend environment variables

Configure these in the backend Vercel project:

| Variable | Purpose |
|---|---|
| `GROQ_API_KEY` | Article, blog-title, and resume-review LLM requests |
| `GROQ_MODEL` | Optional; defaults to `openai/gpt-oss-20b` |
| `COMFY_API_KEY` | Image generation |
| `DATABASE_URL` | Neon PostgreSQL connection |
| `CLERK_SECRET_KEY` | Clerk backend authentication |
| `CLOUDINARY_CLOUD_NAME` | Image storage |
| `CLOUDINARY_API_KEY` | Image storage |
| `CLOUDINARY_API_SECRET` | Image storage |

See `.env.example` for a placeholder file. Never commit real secrets.

## Frontend environment variables

The frontend is inside `QuickAI/`. Deploy it as a separate Vercel project with **Root Directory = QuickAI**. Configure:

| Variable | Purpose |
|---|---|
| `VITE_CLERK_PUBLISHABLE_KEY` | Clerk frontend publishable key |
| `VITE_BASE_URL` | Backend Vercel URL, e.g. `https://your-api.vercel.app` |

See `QuickAI/.env.example` for local placeholders.

## Vercel deployment layout

1. **Backend:** Connect this repository as a Vercel project with the repository root as its Root Directory. The root `vercel.json` routes requests to `server/server.js`; root `package.json` and `package-lock.json` contain the backend dependencies required by that function.
2. **Frontend:** Connect the same repository as a separate Vercel project, set Root Directory to `QuickAI`, and set `VITE_BASE_URL` to the backend deployment URL.

After setting environment variables, redeploy both projects.

## Local development

Backend:

```bash
npm install
npm run dev
```

Frontend (in another terminal):

```bash
cd QuickAI
npm install
npm run dev
```

## Feature prerequisites

- Article generation, blog titles, and resume review require a valid `GROQ_API_KEY`.
- Image generation requires a Comfy API key, Comfy credits, Cloudinary credentials, and the Premium plan.
- Background and object removal remain Premium-only and require Cloudinary credentials and access to the corresponding transformations.
- Authentication and protected routes require Clerk configuration.
- Saving and retrieving creations requires a working Neon `DATABASE_URL`.

Cloudinary and Comfy may impose paid usage or account limits independent of the application code.

## Health check

After backend deployment, open `https://YOUR-BACKEND-DOMAIN/health`. The JSON response reports the active LLM model and whether Groq, Comfy, Neon, Cloudinary, and Clerk environment variables are present. It never returns secret values.
