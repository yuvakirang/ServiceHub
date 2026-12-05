
import "dotenv/config";
import mongoose from "mongoose";

import connectDB from "./config/db.js";
import Service from "./models/Service.js";
import User from "./models/User.js";

const sampleServices = [
  {
    title: "Home Plumbing Repair",
    category: "Plumbing",
    description: "Leak repairs and general plumbing maintenance.",
    price: 500,
  },
  {
    title: "Electrical Installation",
    category: "Electrical",
    description: "Electrical repairs and household installations.",
    price: 800,
  },
  {
    title: "Home Deep Cleaning",
    category: "Cleaning",
    description: "Deep cleaning for kitchens, bathrooms and rooms.",
    price: 1200,
  },
];

try {
  await connectDB();

  const providerEmail = process.env.SEED_PROVIDER_EMAIL
    ?.trim()
    .toLowerCase();

  if (!providerEmail) {
    throw new Error(
      "SEED_PROVIDER_EMAIL is missing from the server environment."
    );
  }

  const provider = await User.findOne({
    email: providerEmail,
    role: "provider",
    isActive: true,
  });

  if (!provider) {
    throw new Error(
      "Active provider account not found. Register a provider before seeding."
    );
  }

  let created = 0;
  let assigned = 0;
  let skipped = 0;

  for (const sample of sampleServices) {
    const existing = await Service.findOne({
      title: sample.title,
      category: sample.category,
    });

    if (!existing) {
      await Service.create({
        ...sample,
        providerId: provider._id,
      });

      created++;

      console.log(
        `Created: ${sample.title} (${sample.category})`
      );

      continue;
    }

    if (!existing.providerId) {
      const result = await Service.updateOne(
        {
          _id: existing._id,
          $or: [
            { providerId: null },
            { providerId: { $exists: false } },
          ],
        },
        {
          $set: {
            providerId: provider._id,
          },
        }
      );

      if (result.modifiedCount === 1) {
        assigned++;

        console.log(
          `Assigned provider: ${sample.title} (${sample.category})`
        );
      } else {
        skipped++;

        console.log(
          `Skipped concurrent change: ${sample.title}`
        );
      }
    } else {
      skipped++;

      console.log(
        `Already exists; left unchanged: ${sample.title} (${sample.category})`
      );
    }
  }

  console.log("\n========== SEED SUMMARY ==========");
  console.log("New services created:", created);
  console.log("Existing services assigned:", assigned);
  console.log("Existing services left unchanged:", skipped);
} catch (error) {
  console.error("Seeding failed:", error.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}