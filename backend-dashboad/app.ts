// app.ts
//
// Application factory — creates and configures the Express app.
// All setup is delegated to the loader system (src/loaders/).

import express from "express";
import { initLoaders } from "./src/loaders/index.js";

const app = express();

// initLoaders is async (tests DB connection) — called from server.ts
export { initLoaders };
export default app;
