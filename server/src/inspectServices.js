
import "dotenv/config";
import mongoose from "mongoose";

import connectDB from "./config/db.js";
import Service from "./models/Service.js";
import Booking from "./models/Booking.js";

try {
  await connectDB();

  const services = await Service.aggregate([
    {
      $sort: {
        createdAt: 1,
      },
    },
    {
      $lookup: {
        from: Booking.collection.name,
        localField: "_id",
        foreignField: "serviceId",
        as: "bookings",
      },
    },
    {
      $project: {
        title: 1,
        category: 1,
        price: 1,
        hasProvider: {
          $ne: [
            { $ifNull: ["$providerId", null] },
            null,
          ],
        },
        bookingCount: {
          $size: "$bookings",
        },
        createdAt: 1,
      },
    },
  ]);

  console.log("\n========== SERVICE INVENTORY ==========");

  for (const service of services) {
    console.log({
      title: service.title,
      category: service.category,
      price: service.price,
      hasProvider: service.hasProvider,
      bookingCount: service.bookingCount,
      createdAt: service.createdAt,
    });
  }

  const totalServices = services.length;

  const servicesWithoutProvider = services.filter(
    (service) => !service.hasProvider
  ).length;

  const servicesWithBookings = services.filter(
    (service) => service.bookingCount > 0
  ).length;

  console.log("\n========== SUMMARY ==========");
  console.log("Total services:", totalServices);
  console.log("Services without provider:", servicesWithoutProvider);
  console.log("Services with bookings:", servicesWithBookings);
} catch (error) {
  console.error("Inspection failed:", error.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}