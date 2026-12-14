import multer from "multer";
import { Router } from "express";
import { v2 as cloud } from "cloudinary";
import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { allow, db, env, check, prod, identify } from "./core.js";
const files = Router(),
  dir = path.resolve("private");
export default files;
const configured = !!(
  env.CLOUDINARY_CLOUD_NAME &&
  env.CLOUDINARY_API_KEY &&
  env.CLOUDINARY_API_SECRET
);
cloud.config({
  cloud_name: env.CLOUDINARY_CLOUD_NAME,
  api_key: env.CLOUDINARY_API_KEY,
  api_secret: env.CLOUDINARY_API_SECRET,
  secure: true,
});
export async function validateFile(u, id, kind) {
  if (id)
    check(
      await db.upload.findFirst({ where: { id, userId: u.id, kind } }),
      "Invalid file",
      400,
    );
}
files.post(
  "/files/:kind",
  allow(),
  multer({ limits: { files: 1, fileSize: 5 * 1024 ** 2 } }).single("file"),
  async (r, s) => {
    const { kind } = r.params,
      f = r.file;
    check(
      f && ["image", "document", "proof"].includes(kind),
      "Choose a file",
      400,
    );
    const sig = f.buffer.toString("hex", 0, 8);
    const mime = sig.startsWith("ffd8ff")
      ? "image/jpeg"
      : sig === "89504e470d0a1a0a"
        ? "image/png"
        : kind === "document" && sig.startsWith("255044462d")
          ? "application/pdf"
          : null;
    check(
      mime &&
        mime === f.mimetype &&
        {
          ".jpeg": "image/jpeg",
          ".jpg": "image/jpeg",
          ".png": "image/png",
          ".pdf": "application/pdf",
        }[path.extname(f.originalname).toLowerCase()] === mime,
      "Use JPEG, PNG or a verification PDF",
      400,
    );
    const id = randomUUID();
    if (configured)
      await new Promise((resolve, reject) =>
        cloud.uploader
          .upload_stream(
            { resource_type: "raw", type: "authenticated", public_id: id },
            (e, v) => (e ? reject(e) : resolve(v)),
          )
          .end(f.buffer),
      );
    else {
      check(!prod, "Configure Cloudinary first", 503);
      await mkdir(dir, { recursive: true });
      await writeFile(path.join(dir, id), f.buffer);
    }
    await db.upload.create({
      data: { id, userId: r.u.id, kind, mime, cloud: configured },
    });
    s.status(201).json({ id });
  },
);
files.get("/files/:id", async (r, s) => {
  const file = await db.upload.findUniqueOrThrow({
    where: { id: r.params.id },
  });
  if (file.kind !== "image") {
    const u = await identify(r.cookies.session);
    check(u && (u.role === "ADMIN" || u.id === file.userId));
    s.set("Cache-Control", "private,no-store");
  }
  s.type(file.mime);
  if (file.mime === "application/pdf") s.attachment("verification.pdf");
  if (!file.cloud) return s.sendFile(path.join(dir, file.id));
  const response = await fetch(
    cloud.url(file.id, {
      resource_type: "raw",
      type: "authenticated",
      sign_url: true,
      secure: true,
    }),
  );
  check(response.ok, "Storage unavailable", 502);
  s.send(Buffer.from(await response.arrayBuffer()));
});
