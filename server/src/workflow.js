import { Router } from "express";
import { z } from "zod";
import {
  db,
  check,
  num,
  str,
  coords,
  allow,
  verified,
  page,
  transact,
} from "./core.js";
import { validateFile } from "./files.js";
const w = Router();
export default w;
const location = {
  select: { id: true, name: true, address: true, lat: true, lng: true },
};
const food = { category: true, donor: { select: { id: true, name: true } } };
const include = {
  ngo: location,
  donation: { include: food },
  assignment: {
    include: { delivery: true, volunteer: { select: { name: true } } },
  },
  distributions: true,
};
const open = {
  status: { in: ["AVAILABLE", "PARTIALLY_CLAIMED"] },
  donor: { status: "APPROVED", members: { some: { active: true } } },
};
export async function expire() {
  await db.donation.updateMany({
    where: {
      OR: [
        {
          status: { in: ["AVAILABLE", "PARTIALLY_CLAIMED"] },
          deadline: { lte: new Date() },
        },
        { status: "FULLY_CLAIMED", expiry: { lte: new Date() } },
      ],
    },
    data: { status: "EXPIRED" },
  });
}
w.get("/categories", async (r, s) => s.json(await db.category.findMany()));
w.get("/impact", async (r, s) => {
  const [donations, ngos, deliveries, distributions] = await Promise.all([
    db.donation.count({ where: { status: { not: "CANCELLED" } } }),
    db.organization.count({ where: { type: "NGO", status: "APPROVED" } }),
    db.delivery.count({ where: { receivedAt: { not: null } } }),
    db.distribution.count(),
  ]);
  s.json({
    donations,
    ngos,
    deliveries,
    distributions,
    demo: !!(await db.user.findUnique({ where: { email: "admin@demo.test" } })),
  });
});
w.get("/donations", async (r, s) => {
  await expire();
  const { q = "", area = "", before, category } = r.query;
  const where = {
    ...open,
    title: { contains: q, mode: "insensitive" },
    address: { contains: area, mode: "insensitive" },
    deadline: {
      gt: new Date(),
      lte: before ? z.coerce.date().parse(before) : undefined,
    },
    categoryId: category ? num.parse(category) : undefined,
  };
  s.json(
    await db.donation.findMany({
      where,
      include: food,
      ...page(r),
      orderBy: [{ deadline: "asc" }, { id: "asc" }],
    }),
  );
});
w.get("/inventory", allow("ADMIN", "DONOR"), async (r, s) => {
  await expire();
  s.json(
    await db.donation.findMany({
      where: {
        donorId: r.u.role === "DONOR" ? r.u.orgId || -1 : undefined,
        title: { contains: r.query.q || "", mode: "insensitive" },
        ...(r.query.history
          ? { status: { in: ["COMPLETED", "EXPIRED", "CANCELLED"] } }
          : {}),
      },
      include: food,
      ...page(r),
    }),
  );
});
w.get("/donations/:id", async (r, s) => {
  await expire();
  s.json(
    await db.donation.findUniqueOrThrow({
      where: { id: num.parse(r.params.id) },
      include: food,
    }),
  );
});
const listing = z.object({
  title: str,
  description: str,
  quantity: num,
  unit: z.enum(["KG", "GRAM", "LITER", "PACK", "ITEM"]),
  categoryId: num,
  prepared: z.coerce.date(),
  deadline: z.coerce.date(),
  expiry: z.coerce.date(),
  storage: str,
  allergens: str,
  declared: z.literal(true),
  image: str.nullish(),
  ...coords,
});
async function save(r, s) {
  verified(r.u);
  const data = listing.parse(r.body);
  check(
    data.prepared <= new Date() &&
      data.deadline > new Date() &&
      data.deadline <= data.expiry,
    "Check preparation, deadline and expiry",
    400,
  );
  await validateFile(r.u, data.image, "image");
  data.remaining = data.quantity;
  s.status(r.params.id ? 200 : 201).json(
    await transact(r, async (t, n) => {
      if (r.params.id)
        return t.donation.update({
          where: {
            id: num.parse(r.params.id),
            donorId: r.u.orgId,
            status: "AVAILABLE",
            deadline: { gt: new Date() },
          },
          data,
        });
      const d = await t.donation.create({
        data: { ...data, donorId: r.u.orgId },
      });
      await n(
        { role: "NGO", org: { status: "APPROVED" } },
        "Available • " + d.title,
      );
      return d;
    }),
  );
}
w.post("/donations", allow("DONOR"), save);
w.patch("/donations/:id", allow("DONOR"), save);
w.delete("/donations/:id", allow("DONOR"), async (r, s) => {
  verified(r.u);
  s.json(
    await transact(r, (t) =>
      t.donation.update({
        where: {
          id: num.parse(r.params.id),
          donorId: r.u.orgId,
          status: "AVAILABLE",
          deadline: { gt: new Date() },
        },
        data: { status: "CANCELLED" },
      }),
    ),
  );
});
async function lock(t, id) {
  await t.$queryRaw`SELECT id FROM "Donation" WHERE id=${id} FOR UPDATE`;
  return t.donation.findUniqueOrThrow({ where: { id } });
}
function stock(d, remaining) {
  return {
    remaining,
    status:
      remaining === 0
        ? "FULLY_CLAIMED"
        : remaining === d.quantity
          ? "AVAILABLE"
          : "PARTIALLY_CLAIMED",
  };
}
w.post("/donations/:id/claims", allow("NGO"), async (r, s) => {
  verified(r.u);
  const id = num.parse(r.params.id),
    quantity = num.parse(r.body.quantity);
  s.status(201).json(
    await transact(r, async (t, n) => {
      const d = await lock(t, id);
      check(
        d.deadline > new Date() &&
          d.remaining >= quantity &&
          (await t.donation.count({ where: { id, ...open } })),
        "No longer available in this quantity",
        409,
      );
      await t.donation.update({
        where: { id },
        data: stock(d, d.remaining - quantity),
      });
      await n(
        { orgId: d.donorId },
        r.u.org.name + " claimed " + quantity + " " + d.unit + " • " + d.title,
      );
      return t.claim.create({
        data: { donationId: id, ngoId: r.u.orgId, quantity },
      });
    }),
  );
});
function scope(u) {
  switch (u.role) {
    case "ADMIN":
      return {};
    case "NGO":
      return { ngoId: u.orgId || -1 };
    case "DONOR":
      return { donation: { donorId: u.orgId || -1 } };
    default:
      return { assignment: { volunteerId: u.id } };
  }
}
const eligible = (u) => ({
  status: "REQUESTED",
  assignment: { status: "OPEN", NOT: { declined: { has: u.id } } },
  donation: { deadline: { gt: new Date() } },
});
w.get("/claims", allow(), async (r, s) => {
  const { tasks, history, q = "", stage, delivery, distributed } = r.query;
  if (tasks)
    check(
      r.u.role === "VOLUNTEER" && r.u.available,
      "Set yourself available in Profile",
    );
  const where = {
    AND: [
      tasks ? eligible(r.u) : scope(r.u),
      { donation: { title: { contains: q, mode: "insensitive" } } },
    ],
  };
  if (history) where.status = { in: ["DELIVERED", "RECEIVED", "DISTRIBUTED"] };
  if (stage) where.status = stage;
  if (delivery) where.AND.push({ assignment: { delivery: { isNot: null } } });
  if (distributed) where.distributions = { some: {} };
  s.json(await db.claim.findMany({ where, include, ...page(r) }));
});
w.get("/claims/:id", allow(), async (r, s) =>
  s.json(
    await db.claim.findFirstOrThrow({
      where: {
        id: num.parse(r.params.id),
        OR: [
          scope(r.u),
          ...(r.u.role === "VOLUNTEER" && r.u.available ? [eligible(r.u)] : []),
        ],
      },
      include,
    }),
  ),
);
// action, permitted role, source stages, next stage
const flow = {
  cancel: ["NGO", ["RESERVED", "REQUESTED"], "CANCELLED"],
  request: ["NGO", ["RESERVED"], "REQUESTED"],
  decline: ["VOLUNTEER", ["REQUESTED"], "REQUESTED"],
  accept: ["VOLUNTEER", ["REQUESTED"], "ASSIGNED"],
  collect: ["VOLUNTEER", ["ASSIGNED"], "COLLECTED"],
  handover: ["DONOR", ["COLLECTED"], "IN_TRANSIT"],
  deliver: ["VOLUNTEER", ["IN_TRANSIT"], "DELIVERED"],
  receive: ["NGO", ["DELIVERED"], "RECEIVED"],
  distribute: ["NGO", ["RECEIVED"], "RECEIVED"],
};
w.post("/claims/:id/:action", allow(), async (r, s) => {
  const u = r.u,
    id = num.parse(r.params.id),
    action = r.params.action;
  check(Object.hasOwn(flow, action));
  const [role, from, next] = flow[action];
  check(u.role === role);
  if (role !== "VOLUNTEER") verified(u);
  const proof = str.nullish().parse(r.body?.proof);
  await validateFile(u, proof, "proof");
  s.json(
    await transact(r, async (t, n) => {
      const initial = await t.claim.findUniqueOrThrow({ where: { id } });
      const d = await lock(t, initial.donationId);
      const c = await t.claim.findUniqueOrThrow({ where: { id }, include });
      const a = c.assignment,
        now = new Date();
      if (role === "NGO") check(c.ngoId === u.orgId);
      if (role === "DONOR") check(d.donorId === u.orgId);
      if (role === "VOLUNTEER") {
        if (["accept", "decline"].includes(action))
          check(
            u.available && a?.status === "OPEN" && !a.declined.includes(u.id),
          );
        else check(a?.volunteerId === u.id);
      }
      check(from.includes(c.status), "Stage has changed", 409);
      if (action !== "cancel")
        check(
          d.expiry > now &&
            (!["request", "accept", "collect"].includes(action) ||
              d.deadline > now),
          "Collection or use-by time passed",
          409,
        );
      let status = next;
      const task = (data) =>
        t.assignment.update({ where: { claimId: id }, data });
      const delivery = (data) =>
        t.delivery.update({ where: { assignmentId: a.id }, data });
      switch (action) {
        case "cancel": {
          if (a) await task({ status: "CANCELLED" });
          const data = stock(d, d.remaining + c.quantity);
          if (d.deadline <= now) data.status = "EXPIRED";
          await t.donation.update({ where: { id: d.id }, data });
          break;
        }
        case "request":
          await t.assignment.create({ data: { claimId: id } });
          await n(
            { role: "VOLUNTEER", available: true },
            "Pickup available • " + d.title,
          );
          break;
        case "decline":
          return task({ declined: { push: u.id } });
        case "accept":
          await task({
            volunteerId: u.id,
            status: "ACCEPTED",
            acceptedAt: now,
          });
          break;
        case "collect":
          await t.delivery.create({
            data: { assignmentId: a.id, pickupProof: proof },
          });
          break;
        case "handover":
          await delivery({ status: "CONFIRMED", handedAt: now });
          break;
        case "deliver":
          await delivery({
            status: "DELIVERED",
            deliveredAt: now,
            deliveryProof: proof,
          });
          await task({ status: "COMPLETE" });
          break;
        case "receive":
          await delivery({ status: "RECEIVED", receivedAt: now });
          break;
        case "distribute": {
          const input = z
            .object({
              quantity: num,
              beneficiaries: num,
              notes: z.string().max(500).default(""),
            })
            .parse(r.body);
          const total =
            c.distributions.reduce((v, x) => v + x.quantity, 0) +
            input.quantity;
          check(total <= c.quantity, "Exceeds received quantity", 409);
          await t.distribution.create({ data: { claimId: id, ...input } });
          if (total === c.quantity) status = "DISTRIBUTED";
          break;
        }
      }
      const result = await t.claim.update({ where: { id }, data: { status } });
      if (
        status === "DISTRIBUTED" &&
        !d.remaining &&
        !(await t.claim.count({
          where: {
            donationId: d.id,
            status: { notIn: ["DISTRIBUTED", "CANCELLED"] },
          },
        }))
      )
        await t.donation.update({
          where: { id: d.id },
          data: { status: "COMPLETED" },
        });
      await n(
        {
          OR: [
            { orgId: { in: [d.donorId, c.ngoId] } },
            { id: a?.volunteerId || -1 },
          ],
        },
        d.title +
          " • #" +
          id +
          " " +
          (action === "distribute" ? "Distribution recorded" : status),
      );
      return result;
    }),
  );
});
w.get("/analytics", allow(), async (r, s) => {
  const u = r.u,
    where = scope(u);
  const claims = await db.claim.findMany({
    where: { ...where, status: { not: "CANCELLED" } },
    include: {
      donation: true,
      distributions: true,
      assignment: { include: { delivery: true } },
    },
  });
  const donations = ["ADMIN", "DONOR"].includes(u.role)
    ? await db.donation.findMany({
        where: {
          donorId: u.role === "ADMIN" ? undefined : u.orgId || -1,
          status: { not: "CANCELLED" },
        },
      })
    : [...new Map(claims.map((c) => [c.donationId, c.donation])).values()];
  const totals = {},
    months = {};
  let delivered = 0,
    received = 0,
    distributed = 0;
  for (const d of donations) {
    const month = d.createdAt.toISOString().slice(0, 7);
    months[month] = (months[month] || 0) + 1;
    totals[d.unit] ??= { claimed: 0, delivered: 0, distributed: 0 };
    if (["ADMIN", "DONOR"].includes(u.role))
      totals[d.unit].listed = (totals[d.unit].listed || 0) + d.quantity;
  }
  for (const c of claims) {
    const row = totals[c.donation.unit];
    row.claimed += c.quantity;
    if (c.assignment?.delivery?.deliveredAt) {
      delivered++;
      row.delivered += c.quantity;
    }
    if (c.assignment?.delivery?.receivedAt) received++;
    distributed += c.distributions.length;
    for (const x of c.distributions) row.distributed += x.quantity;
  }
  s.json({
    counts: {
      listings: donations.length,
      claims: claims.length,
      delivered,
      received,
      distributions: distributed,
    },
    totals,
    months,
  });
});
