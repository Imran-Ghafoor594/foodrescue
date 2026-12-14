import { Router } from "express";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { rateLimit } from "express-rate-limit";
import { z } from "zod";
import {
  allow,
  db,
  env,
  prod,
  check,
  str,
  coords,
  transact,
  fields,
  num,
  page,
} from "./core.js";
import { validateFile } from "./files.js";
const a = Router();
export default a;
const credentials = z.object({
  email: z.string().trim().email().max(200).toLowerCase(),
  password: z
    .string()
    .min(10)
    .refine((p) => Buffer.byteLength(p) <= 72),
});
const profile = z.object({
  name: str,
  phone: z.string().regex(/^\+?[\d -]{7,20}$/),
});
const cookie = { httpOnly: true, secure: prod, sameSite: "lax", path: "/" };
const issue = (s, u) =>
  s
    .cookie(
      "session",
      jwt.sign({ id: u.id, version: u.version }, env.JWT_SECRET, {
        expiresIn: "8h",
      }),
      { ...cookie, maxAge: 28800000 },
    )
    .json({ role: u.role });
a.use(
  ["/auth/login", "/auth/register"],
  rateLimit({
    windowMs: 900000,
    limit: 35,
    message: { error: "Please try again later" },
  }),
);
a.post("/auth/register", async (r, s) => {
  const { password, ...data } = credentials
    .merge(profile)
    .extend({ role: z.enum(["VOLUNTEER", "NGO", "DONOR"]) })
    .parse(r.body);
  issue(
    s.status(201),
    await db.user.create({
      data: { ...data, hash: await bcrypt.hash(password, 12) },
    }),
  );
});
a.post("/auth/login", async (r, s) => {
  const { email, password } = credentials.parse(r.body);
  const u = await db.user.findUnique({ where: { email } });
  check(
    u?.active && (await bcrypt.compare(password, u.hash)),
    "Invalid credentials or inactive account",
    401,
  );
  issue(s, u);
});
a.get("/auth/me", allow(), (r, s) => s.json(r.u));
a.post("/auth/logout", allow(), async (r, s) => {
  await db.user.update({
    where: { id: r.u.id },
    data: { version: { increment: 1 } },
  });
  r.app.locals.io?.in(String(r.u.id)).disconnectSockets();
  s.clearCookie("session", cookie).sendStatus(204);
});
a.patch("/profile", allow(), async (r, s) =>
  s.json(
    await db.user.update({
      where: { id: r.u.id },
      data: profile.extend({ available: z.boolean().optional() }).parse(r.body),
      select: fields,
    }),
  ),
);
a.post("/organizations", allow("DONOR", "NGO"), async (r, s) => {
  const data = z
    .object({ name: str, license: str, document: str, ...coords })
    .parse(r.body);
  await validateFile(r.u, data.document, "document");
  s.status(201).json(
    await transact(r, async (t, notify) => {
      await t.$queryRaw`SELECT id FROM "User" WHERE id=${r.u.id} FOR UPDATE`;
      const u = await t.user.findUnique({
        where: { id: r.u.id },
        include: { org: true },
      });
      check(!u.org || u.org.status === "REJECTED");
      const org = u.org
        ? await t.organization.update({
            where: { id: u.orgId, status: "REJECTED" },
            data: { ...data, status: "PENDING" },
          })
        : await t.organization.create({
            data: { ...data, type: u.role, members: { connect: { id: u.id } } },
          });
      await notify({ role: "ADMIN" }, "Verification requested by " + org.name);
      return org;
    }),
  );
});
a.get("/notifications", allow(), async (r, s) =>
  s.json(await db.notice.findMany({ where: { userId: r.u.id }, ...page(r) })),
);
a.patch("/notifications/:id/read", allow(), async (r, s) =>
  s.json(
    await db.notice.update({
      where: { id: num.parse(r.params.id), userId: r.u.id },
      data: { read: true },
    }),
  ),
);
a.post("/reports", allow(), async (r, s) =>
  s.status(201).json(
    await transact(r, async (t, n) => {
      await n({ role: "ADMIN" }, "New support report");
      return t.report.create({
        data: { userId: r.u.id, message: str.parse(r.body.message) },
      });
    }),
  ),
);
a.use("/admin", allow("ADMIN"));
const models = {
  users: "user",
  organizations: "organization",
  reports: "report",
  audit: "audit",
};
a.get("/admin/:list", async (r, s) => {
  const model = models[r.params.list];
  check(Object.hasOwn(models, r.params.list));
  const q = r.query.q || "";
  const key = {
    user: "email",
    organization: "name",
    report: "message",
    audit: "action",
  }[model];
  const where = { [key]: { contains: q, mode: "insensitive" } };
  if (model === "organization" && r.query.pending) where.status = "PENDING";
  if (model === "user" && r.query.volunteers) where.role = "VOLUNTEER";
  s.json(
    await db[model].findMany({
      where,
      ...page(r),
      select: model === "user" ? fields : undefined,
    }),
  );
});
a.patch("/admin/:list/:id", async (r, s) => {
  const id = num.parse(r.params.id),
    list = r.params.list;
  const result = await transact(r, async (t, n) => {
    if (list === "organizations") {
      const status = z.enum(["APPROVED", "REJECTED"]).parse(r.body.status);
      const org = await t.organization.update({
        where: { id, status: "PENDING" },
        data: { status },
      });
      await n({ orgId: id }, org.name + " • " + status);
      return org;
    }
    if (list === "reports") {
      const report = await t.report.update({
        where: { id },
        data: { resolved: true },
      });
      await n({ id: report.userId }, "Report #" + id + " resolved");
      return report;
    }
    check(list === "users" && id !== r.u.id);
    const active = z.boolean().parse(r.body.active);
    const u = await t.user.update({
      where: { id, role: { not: "ADMIN" } },
      data: { active, version: { increment: 1 } },
      select: fields,
    });
    await t.audit.create({
      data: {
        userId: r.u.id,
        action: (active ? "Reactivated " : "Suspended ") + id,
      },
    });
    return u;
  });
  if (list === "users") r.app.locals.io?.in(String(id)).disconnectSockets();
  s.json(result);
});
