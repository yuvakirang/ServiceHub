
import "dotenv/config";
import mongoose from "mongoose";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import connectDB from "./config/db.js";
import Service from "./models/Service.js";
import Booking from "./models/Booking.js";

const currentDirectory = path.dirname(
  fileURLToPath(import.meta.url)
);

const backupDirectory = path.resolve(
  currentDirectory,
  "../backups"
);

try {
  await connectDB();

  const services = await Service.find().lean();
  const bookings = await Booking.find().lean();

  await fs.mkdir(backupDirectory, {
    recursive: true,
  });

  const timestamp = new Date()
    .toISOString()
    .replace(/[:.]/g, "-");

  const backupPath = path.join(
    backupDirectory,
    `servicehub-backup-${timestamp}.json`
  );

  const backupData = {
    createdAt: new Date().toISOString(),
    services,
    bookings,
  };

  await fs.writeFile(
    backupPath,
    JSON.stringify(backupData, null, 2),
    {
      encoding: "utf8",
      mode: 0o600,
      flag: "wx",
    }
  );

  console.log("\n========== BACKUP COMPLETE ==========");
  console.log("Services backed up:", services.length);
  console.log("Bookings backed up:", bookings.length);
  console.log("Backup location:", backupPath);
} catch (error) {
  console.error("Backup failed:", error.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}