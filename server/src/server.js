
import "dotenv/config";
import express from "express";
import cors from "cors";

import connectDB from "./config/db.js";
import serviceRoutes from "./routes/serviceRoutes.js";
import authRoutes from "./routes/authRoutes.js";
import bookingRoutes from "./routes/bookingRoutes.js";

const app = express();

// Validate required environment variables.
const requiredEnvironmentVariables = [
  "MONGODB_URI",
  "JWT_SECRET",
  "CLIENT_URL",
];

for (const variable of requiredEnvironmentVariables) {
  if (!process.env[variable]?.trim()) {
    throw new Error(
      `${variable} is missing from the server environment.`
    );
  }
}

// Middleware
app.use(
  cors({
    origin: process.env.CLIENT_URL,
  })
);

app.use(express.json({ limit: "1mb" }));

// API routes
app.use("/api/auth", authRoutes);
app.use("/api/bookings", bookingRoutes);
app.use("/api/services", serviceRoutes);

// Health check
app.get("/api/health", (req, res) => {
  res.status(200).json({
    success: true,
    message: "ServiceHub API is running",
  });
});

// Handle unknown routes.
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: "API endpoint not found.",
  });
});

// Global error handler.
app.use((error, req, res, next) => {
  if (res.headersSent) {
    return next(error);
  }

  console.error("API error:", error.message);

  res.status(error.status || 500).json({
    success: false,
    message:
      error.status && error.status < 500
        ? error.message
        : "Internal server error.",
  });
});

// Connect to MongoDB and start the server.
const startServer = async () => {
  await connectDB();

  const port = Number(process.env.PORT) || 5000;

  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("PORT must be a valid port number.");
  }

  await new Promise((resolve, reject) => {
    const server = app.listen(port, () => {
      console.log(`ServiceHub API running on port ${port}`);
      resolve();
    });

    server.once("error", reject);
  });
};

startServer().catch((error) => {
  console.error("Server startup failed:", error.message);
  process.exitCode = 1;
});