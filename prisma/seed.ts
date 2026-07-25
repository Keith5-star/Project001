import { PrismaClient } from "@prisma/client";
import * as bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  console.log("Starting seed...");

  // Create admin user
  const adminPassword = await bcrypt.hash("admin123", 10);
  const admin = await prisma.user.upsert({
    where: { email: "admin@example.com" },
    update: {},
    create: {
      name: "Admin User",
      email: "admin@example.com",
      passwordHash: adminPassword,
      role: "ADMIN",
    },
  });
  console.log("Created admin user:", admin.email);

  // Create demo customer
  const customerPassword = await bcrypt.hash("customer123", 10);
  const customer = await prisma.user.upsert({
    where: { email: "customer@example.com" },
    update: {},
    create: {
      name: "Demo Customer",
      email: "customer@example.com",
      passwordHash: customerPassword,
      role: "CUSTOMER",
    },
  });
  console.log("Created customer user:", customer.email);

  // Create categories
  const businessCardCategory = await prisma.category.upsert({
    where: { slug: "business-cards" },
    update: {},
    create: {
      name: "Business Cards",
      slug: "business-cards",
      description: "Professional business card templates for networking and branding",
    },
  });

  const certificateCategory = await prisma.category.upsert({
    where: { slug: "certificates" },
    update: {},
    create: {
      name: "Certificates",
      slug: "certificates",
      description: "Achievement and completion certificates for courses and events",
    },
  });

  const invitationCategory = await prisma.category.upsert({
    where: { slug: "invitations" },
    update: {},
    create: {
      name: "Invitations",
      slug: "invitations",
      description: "Wedding, party, and corporate event invitation templates",
    },
  });

  const posterCategory = await prisma.category.upsert({
    where: { slug: "posters-flyers" },
    update: {},
    create: {
      name: "Posters & Flyers",
      slug: "posters-flyers",
      description: "Marketing posters and promotional flyers for events and products",
    },
  });

  console.log("Created categories:", [
    businessCardCategory.name,
    certificateCategory.name,
    invitationCategory.name,
    posterCategory.name,
  ]);

  // Note: Templates cannot be seeded without actual PSD files
  // Admin users can upload PSD templates through the admin dashboard
  console.log("Seed completed successfully!");
  console.log("\nDemo credentials:");
  console.log("Admin: admin@example.com / admin123");
  console.log("Customer: customer@example.com / customer123");
}

main()
  .catch((e) => {
    console.error("Seed failed:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
