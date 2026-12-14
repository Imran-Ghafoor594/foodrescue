import "dotenv/config";
import bcrypt from "bcrypt";
import { PrismaClient } from "@prisma/client";
if (
  process.env.NODE_ENV === "production" ||
  !["localhost", "127.0.0.1"].includes(
    new URL(process.env.DATABASE_URL).hostname,
  )
)
  throw Error("Local demo only");
await import("./categories.js");
const db = new PrismaClient();
const hash = await bcrypt.hash("RescueDemo!26", 12);
const categories = await db.category.findMany({ orderBy: { id: "asc" } });
const names = [
  "Market Garden",
  "Grain & Co.",
  "Lahore Community Table",
  "Share Kitchen",
  "Neighbour Aid",
];
const addresses = [
  "Main Market, Gulberg",
  "Y Block, DHA",
  "Model Town Market",
  "Johar Town",
  "Garden Town",
];
const points = [
  [31.52, 74.35],
  [31.47, 74.4],
  [31.48, 74.32],
  [31.46, 74.27],
  [31.5, 74.31],
];
const hour = (h) => new Date(Date.now() + h * 3600000);
await db.$transaction(
  async (t) => {
    if (await t.user.count()) throw Error("Seed requires empty user table");
    const users = [];
    for (const [i, key] of [
      "donor",
      "donor2",
      "ngo",
      "ngo2",
      "ngo3",
      "volunteer",
      "volunteer2",
      "volunteer3",
      "admin",
    ].entries()) {
      const role = key.replace(/\d/, "").toUpperCase();
      const org =
        i < 5
          ? {
              create: {
                name: names[i],
                type: role,
                address: addresses[i],
                lat: points[i][0],
                lng: points[i][1],
                license: "SAMPLE-" + i,
                document: "sample",
                status: "APPROVED",
              },
            }
          : undefined;
      users.push(
        await t.user.create({
          data: {
            name: [
              "Zara",
              "Ali",
              "Maryam",
              "Usman",
              "Mahnoor",
              "Hassan",
              "Sara",
              "Sami",
              "Noor",
            ][i],
            email: key + "@demo.test",
            hash,
            role,
            phone: "03000000000",
            org,
            notices: { create: { message: "Welcome to the Lahore demo" } },
          },
        }),
      );
    }
    for (const [i, title] of [
      "Fresh garden vegetables",
      "Artisan sourdough loaves",
      "Chickpea salad bowls",
      "Whole wheat bread",
      "Mixed seasonal vegetables",
      "Bakery bread packs",
      "Fresh vegetable boxes",
    ].entries()) {
      const j = i % 2,
        k = i === 2 ? 2 : j,
        donor = await t.organization.findUnique({
          where: { id: users[j].orgId },
        });
      const d = await t.donation.create({
        data: {
          title,
          categoryId: categories[k].id,
          description: [
            "Mixed vegetables from today’s market.",
            "Freshly baked bread, packed for pickup.",
            "Individually packed salad bowls.",
          ][k],
          quantity: 30,
          remaining: i < 3 ? 30 : 20,
          unit: k ? "PACK" : "KG",
          prepared: hour(-2),
          deadline: hour(5 + i * 2),
          expiry: hour(22),
          storage: "Keep refrigerated",
          allergens: k === 1 ? "Wheat" : "Ask donor",
          declared: true,
          address: donor.address,
          lat: donor.lat,
          lng: donor.lng,
          donorId: donor.id,
          status: i < 3 ? "AVAILABLE" : "PARTIALLY_CLAIMED",
          createdAt: hour(-2),
        },
      });
      if (i < 3) continue;
      const c = await t.claim.create({
        data: {
          donationId: d.id,
          ngoId: users[2].orgId,
          quantity: 10,
          status: ["REQUESTED", "ASSIGNED", "DELIVERED", "RECEIVED"][i - 3],
        },
      });
      const a = await t.assignment.create({
        data: {
          claimId: c.id,
          status: i === 3 ? "OPEN" : i === 4 ? "ACCEPTED" : "COMPLETE",
          volunteerId: i > 3 ? users[5].id : null,
          acceptedAt: i > 3 ? hour(-1) : null,
        },
      });
      if (i >= 5)
        await t.delivery.create({
          data: {
            assignmentId: a.id,
            status: i === 5 ? "DELIVERED" : "RECEIVED",
            collectedAt: hour(-0.8),
            handedAt: hour(-0.7),
            deliveredAt: hour(-0.5),
            receivedAt: i === 6 ? hour(-0.3) : null,
          },
        });
      if (i === 6)
        await t.distribution.create({
          data: {
            claimId: c.id,
            quantity: 4,
            beneficiaries: 8,
            notes: "Demo community kitchen",
          },
        });
    }
  },
  { timeout: 20000 },
);
await db.$disconnect();
