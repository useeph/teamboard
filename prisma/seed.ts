import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  const email = "demo@teamboard.dev";
  const passwordHash = await bcrypt.hash("password123", 10);

  const demo = await prisma.user.upsert({
    where: { email },
    update: {},
    create: { email, name: "Demo User", passwordHash },
  });

  const existing = await prisma.board.findFirst({ where: { ownerId: demo.id, title: "Product Launch" } });
  if (existing) {
    console.log("Seed data already present");
    return;
  }

  const columns: Record<string, { title: string; description?: string }[]> = {
    Backlog: [{ title: "Collect beta feedback" }, { title: "Write release notes" }],
    "To Do": [{ title: "Design pricing page", description: "Three tiers, annual toggle" }, { title: "Set up status page" }],
    "In Progress": [{ title: "Onboarding emails", description: "Day 0, 3 and 7 drip" }],
    Done: [{ title: "Landing page copy" }, { title: "Analytics events" }],
  };

  await prisma.board.create({
    data: {
      title: "Product Launch",
      ownerId: demo.id,
      columns: {
        create: Object.entries(columns).map(([title, cards], position) => ({
          title,
          position,
          cards: { create: cards.map((c, i) => ({ ...c, position: i })) },
        })),
      },
    },
  });
  console.log(`Seeded demo user ${email} / password123`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
