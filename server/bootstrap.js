import dotenv from "dotenv";

dotenv.config();

// Start local development without printing environment secrets to logs.
await import("./server.js");
