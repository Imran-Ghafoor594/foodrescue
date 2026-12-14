import "dotenv/config";
import { PrismaClient } from "@prisma/client";
const db = new PrismaClient();
await db.category.createMany({
  data: ["Fresh produce", "Bakery", "Prepared meals", "Pantry", "Dairy"].map(
    (name) => ({ name }),
  ),
  skipDuplicates: true,
});
await db.$disconnect();
