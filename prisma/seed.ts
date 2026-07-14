import { PrismaClient, OrgRole } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  const org = await prisma.organization.upsert({
    where: { slug: "demo-workspace" },
    update: {},
    create: { name: "Demo Workspace", slug: "demo-workspace" },
  });

  const passwordHash = await bcrypt.hash("demo1234", 10);
  const user = await prisma.user.upsert({
    where: { email: "demo@ai-qa-os.app" },
    update: { passwordHash },
    create: { name: "Demo User", email: "demo@ai-qa-os.app", passwordHash },
  });

  await prisma.membership.upsert({
    where: { userId_orgId: { userId: user.id, orgId: org.id } },
    update: {},
    create: { userId: user.id, orgId: org.id, role: OrgRole.OWNER },
  });

  await prisma.project.upsert({
    where: { orgId_key: { orgId: org.id, key: "QA" } },
    update: {},
    create: {
      orgId: org.id,
      key: "QA",
      name: "Sample QA Project",
      description: "Seeded starter project for AI QA OS.",
    },
  });

  console.log(`Seeded org "${org.name}" with owner ${user.email} (password: demo1234)`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
