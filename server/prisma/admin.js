import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcrypt";
import { z } from "zod";
const email = z.string().email().toLowerCase().parse(process.env.ADMIN_EMAIL);
const password = process.env.ADMIN_PASSWORD;
if (!password || password.length < 16 || Buffer.byteLength(password) > 72)
  throw Error("Set a 16-72 byte ADMIN_PASSWORD");
const db = new PrismaClient();
try {
  await db.user.create({
    data: {
      name: "Administrator",
      email,
      phone: "00000000000",
      role: "ADMIN",
      hash: await bcrypt.hash(password, 12),
    },
  });
} finally {
  await db.$disconnect();
}
