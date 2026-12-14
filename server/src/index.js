import express from "express";
import helmet from "helmet";
import cors from "cors";
import cookieParser from "cookie-parser";
import { parseCookie } from "cookie";
import { createServer } from "node:http";
import { Server } from "socket.io";
import { env, identify, prod, check } from "./core.js";
import auth from "./auth.js";
import files from "./files.js";
import workflow, { expire } from "./workflow.js";
export const app = express();
const options = { origin: env.CLIENT_URL, credentials: true };
if (prod) app.set("trust proxy", 1);
app.use(
  helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }),
  cors(options),
  express.json({ limit: "32kb" }),
  cookieParser(),
  (r, s, next) => {
    if (!["GET", "HEAD"].includes(r.method))
      check(
        r.headers.origin === env.CLIENT_URL || (!prod && !r.headers.origin),
      );
    next();
  },
);
app.use("/api", auth, files, workflow);
app.use((err, r, s, next) => {
  const invalid =
    err.name === "ZodError" ||
    err.name === "MulterError" ||
    err.type === "entity.parse.failed";
  const code = invalid
    ? 400
    : err.code === "P2002"
      ? 409
      : err.code === "P2025"
        ? 404
        : err.code === "P2003"
          ? 400
          : err.status || 500;
  if (code >= 500) console.error(err.name, err.code);
  s.status(code).json({
    error: invalid
      ? "Check your inputs and file size"
      : code === 409 && err.code
        ? "Already registered"
        : code === 404
          ? "Record missing or no longer editable"
          : code >= 500
            ? "Service unavailable"
            : err.status
              ? err.message
              : "Invalid request",
  });
});
export function start() {
  const http = createServer(app),
    io = (app.locals.io = new Server(http, { cors: options }));
  io.use(async (socket, next) => {
    try {
      const u = await identify(
        parseCookie(socket.handshake.headers.cookie || "").session,
      );
      if (!u) return next(Error("Unauthorized"));
      socket.data.id = u.id;
      next();
    } catch {
      next(Error("Unauthorized"));
    }
  });
  io.on("connection", (socket) => {
    socket.join(String(socket.data.id));
    const timer = setTimeout(() => socket.disconnect(), 28800000);
    socket.on("disconnect", () => clearTimeout(timer));
  });
  setInterval(
    () => expire().catch(() => console.error("Expiry job failed")),
    60000,
  ).unref();
  return http.listen(env.PORT || 4000);
}
if (process.env.NODE_ENV !== "test") start();
