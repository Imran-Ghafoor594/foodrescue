import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import jwt from "jsonwebtoken";
import { z } from "zod";
export const db = new PrismaClient(),
  env = process.env,
  prod = env.NODE_ENV === "production";
if (!env.CLIENT_URL || !(env.JWT_SECRET?.length >= 32))
  throw Error("Set CLIENT_URL and a strong JWT_SECRET");
export const check = (ok, message = "Access denied", status = 403) => {
  if (!ok) throw Object.assign(Error(message), { status });
};
export const str = z.string().trim().min(1).max(500),
  num = z.coerce.number().int().positive().max(1000000000);
export const coords = {
  address: str,
  lat: z.coerce.number().min(-90).max(90),
  lng: z.coerce.number().min(-180).max(180),
};
export const fields = {
  id: true,
  name: true,
  email: true,
  role: true,
  active: true,
  phone: true,
  available: true,
  orgId: true,
  createdAt: true,
};
export async function identify(token) {
  let data;
  try {
    data = jwt.verify(token, env.JWT_SECRET);
  } catch {
    return null;
  }
  const u = await db.user.findUnique({
    where: { id: data.id },
    select: { ...fields, org: true, version: true },
  });
  return u?.active && u.version === data.version ? u : null;
}
export const allow =
  (...roles) =>
  async (r, s, next) => {
    r.u = await identify(r.cookies.session);
    check(r.u, "Sign in again", 401);
    check(!roles.length || roles.includes(r.u.role));
    next();
  };
export function verified(u) {
  check(
    u.org?.status === "APPROVED" && u.org.type === u.role,
    "Organization approval required",
  );
}
export function page(r) {
  return {
    skip: (num.parse(r.query.page || 1) - 1) * 25,
    take: 25,
    orderBy: { id: "desc" },
  };
}
export async function transact(r, fn) {
  const rooms = new Set();
  const result = await db.$transaction(async (t) => {
    const notify = async (where, message) => {
      const ids = await t.user.findMany({
        where: { ...where, active: true },
        select: { id: true },
      });
      if (ids.length)
        await t.notice.createMany({
          data: ids.map(({ id }) => ({ userId: id, message })),
        });
      ids.forEach(({ id }) => rooms.add(id));
    };
    const value = await fn(t, notify);
    await t.audit.create({
      data: {
        userId: r.u.id,
        action:
          r.method +
          " " +
          r.originalUrl.split("?")[0] +
          " " +
          (value?.status ?? "") +
          " #" +
          (value?.id ?? ""),
      },
    });
    return value;
  });
  for (const id of rooms) r.app.locals.io?.to(String(id)).emit("notice");
  return result;
}
