import "dotenv/config";
import bcrypt from "bcrypt";
import { PrismaClient } from "@prisma/client";
import { randomBytes } from "node:crypto";

const url = new URL(process.env.DATABASE_URL);

if (
  process.env.NODE_ENV !== "development" ||
  !process.argv.includes("--demo") ||
  !(
    ["localhost", "127.0.0.1"].includes(url.hostname) ||
    url.hostname.endsWith(".neon.tech")
  )
) {
  console.error(
    "Set NODE_ENV=development and run node prisma/seed-neon.mjs --demo"
  );
  process.exit(1);
}

const db = new PrismaClient();

const password = randomBytes(18).toString("base64url");
const hash = await bcrypt.hash(password, 12);

const keys = [
  "donor",
  "donor2",
  "ngo",
  "ngo2",
  "ngo3",
  "volunteer",
  "volunteer2",
  "volunteer3",
];

const emails = [...keys, "admin"].map(
  (key) => key + "@demo.test"
);

const marker = "FoodRescue demo marker v1";

const categoryNames = [
  "Fresh produce",
  "Bakery",
  "Prepared meals",
  "Pantry",
  "Dairy",
];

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

const hour = (h) =>
  new Date(Date.now() + h * 3600000);

try {
  console.log("Connecting to database...");

  const inserted = await db.$transaction(
    async (t) => {

      // Check existing demo users

      const existing = await t.user.findMany({
        where: {
          email: {
            in: emails,
          },
        },
        select: {
          email: true,
          name: true,
          active: true,
        },
      });

      if (existing.length) {
        if (
          existing.length === emails.length &&
          existing.some(
            (x) =>
              x.email === "admin@demo.test" &&
              x.name === marker &&
              !x.active
          )
        ) {
          return false;
        }

        throw Error("Conflict");
      }

      // Create categories without duplicates

      await t.category.createMany({
        data: categoryNames.map((name) => ({
          name,
        })),
        skipDuplicates: true,
      });

      const rows = await t.category.findMany();

      const categories = categoryNames.map((name) =>
        rows.find((c) => c.name === name)
      );

      console.log("Categories ready");

      // Disabled marker for demo statistics

      await t.user.create({
        data: {
          name: marker,
          role: "VOLUNTEER",
          active: false,
          available: false,
          email: "admin@demo.test",
          phone: "00000000000",
          hash: await bcrypt.hash(
            randomBytes(32).toString("hex"),
            12
          ),
        },
      });

      // Create donor, NGO and volunteer accounts

      const users = [];

      for (const [i, key] of keys.entries()) {
        const role = key
          .replace(/\d/, "")
          .toUpperCase();

        const org =
          i < 5
            ? {
                create: {
                  name: "[Demo] " + names[i],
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

        const user = await t.user.create({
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
            ][i],

            email: key + "@demo.test",
            hash,
            role,
            phone: "03000000000",

            org,

            notices: {
              create: {
                message: "Welcome to the Lahore demo",
              },
            },
          },
        });

        users.push(user);
      }

      console.log("Users and organizations created");

      // Food donations

      const foodTitles = [
        "Fresh garden vegetables",
        "Artisan sourdough loaves",
        "Chickpea salad bowls",
        "Whole wheat bread",
        "Mixed seasonal vegetables",
        "Bakery bread packs",
        "Fresh vegetable boxes",
      ];

      for (const [i, title] of foodTitles.entries()) {
        const j = i % 2;
        const k = i === 2 ? 2 : j;

        const donor = await t.organization.findUnique({
          where: {
            id: users[j].orgId,
          },
        });

        const donation = await t.donation.create({
          data: {
            title: "[Demo] " + title,

            categoryId: categories[k].id,

            description: [
              "Mixed vegetables from today's market.",
              "Freshly baked bread, packed for pickup.",
              "Individually packed salad bowls.",
            ][k],

            quantity: 30,

            remaining: i < 3 ? 30 : 20,

            unit: k ? "PACK" : "KG",

            prepared: hour(-2),

            deadline: hour(48 + i * 2),

            expiry: hour(72),

            storage: "Keep refrigerated",

            allergens: k === 1
              ? "Wheat"
              : "Ask donor",

            declared: true,

            address: donor.address,

            lat: donor.lat,

            lng: donor.lng,

            donorId: donor.id,

            status:
              i < 3
                ? "AVAILABLE"
                : "PARTIALLY_CLAIMED",

            createdAt: hour(-2),
          },
        });

        console.log("Donation created:", title);

        // First three donations remain completely available

        if (i < 3) continue;

        // Create NGO claims

        const claim = await t.claim.create({
          data: {
            donationId: donation.id,

            ngoId: users[2].orgId,

            quantity: 10,

            status: [
              "REQUESTED",
              "ASSIGNED",
              "DELIVERED",
              "RECEIVED",
            ][i - 3],
          },
        });

        // Create volunteer assignments

        const assignment = await t.assignment.create({
          data: {
            claimId: claim.id,

            status:
              i === 3
                ? "OPEN"
                : i === 4
                ? "ACCEPTED"
                : "COMPLETE",

            volunteerId:
              i > 3 ? users[5].id : null,

            acceptedAt:
              i > 3 ? hour(-1) : null,
          },
        });

        // Create delivery records

        if (i >= 5) {
          await t.delivery.create({
            data: {
              assignmentId: assignment.id,

              status:
                i === 5
                  ? "DELIVERED"
                  : "RECEIVED",

              collectedAt: hour(-0.8),

              handedAt: hour(-0.7),

              deliveredAt: hour(-0.5),

              receivedAt:
                i === 6 ? hour(-0.3) : null,
            },
          });
        }

        // Create distribution record

        if (i === 6) {
          await t.distribution.create({
            data: {
              claimId: claim.id,

              quantity: 4,

              beneficiaries: 8,

              notes: "Demo community kitchen",
            },
          });
        }
      }

      return true;
    },

    {
      timeout: 90000,
      maxWait: 15000,
    }
  );

  if (inserted) {
    console.log("\n================================");
    console.log("DEMO DATA ADDED SUCCESSFULLY");
    console.log("================================");

    console.log("Donors: 2");
    console.log("NGOs: 3");
    console.log("Volunteers: 3");
    console.log("Donations: 7");
    console.log("Claims: 4");
    console.log("Deliveries: 2");
    console.log("Distributions: 1");

    console.log("\nDEMO LOGIN EMAILS");

    console.log("Donor: donor@demo.test");
    console.log("Donor 2: donor2@demo.test");

    console.log("NGO: ngo@demo.test");
    console.log("NGO 2: ngo2@demo.test");
    console.log("NGO 3: ngo3@demo.test");

    console.log("Volunteer: volunteer@demo.test");
    console.log("Volunteer 2: volunteer2@demo.test");
    console.log("Volunteer 3: volunteer3@demo.test");

    console.log("\nDemo Password:", password);

    console.log("Save this password now.");
    console.log("Existing accounts remain unchanged.");
  } else {
    console.log(
      "Demo data already installed. No changes made."
    );
  }
} catch (error) {
  if (error.message === "Conflict") {
    console.error(
      "Demo email conflict. Existing accounts were not changed."
    );
  } else {
    console.error(
      "Seed failed. Check database connection and migrations."
    );

    console.error(
      "Error code:",
      error.code || error.name
    );
  }

  process.exitCode = 1;
} finally {
  await db.$disconnect();
}