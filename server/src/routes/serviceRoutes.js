
import express from "express";
import mongoose from "mongoose";

import Service from "../models/Service.js";

import {
  authenticateToken,
  authorizeRoles,
} from "../middleware/authMiddleware.js";

const router = express.Router();

const validateText = (value, min, max) => {
  return (
    typeof value === "string" &&
    value.trim().length >= min &&
    value.trim().length <= max
  );
};

const validatePrice = (value) => {
  if (
    typeof value !== "number" &&
    typeof value !== "string"
  ) {
    return false;
  }

  if (typeof value === "string" && value.trim() === "") {
    return false;
  }

  const price = Number(value);

  return Number.isFinite(price) && price >= 0;
};

// GET: Find providers offering the same service category
router.get("/:id/providers", async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid service ID.",
      });
    }

    const selectedService = await Service.findById(id);

    if (!selectedService) {
      return res.status(404).json({
        success: false,
        message: "Service not found.",
      });
    }

    const services = await Service.find({
      category: selectedService.category,
      providerId: { $ne: null },
    })
      .populate({
        path: "providerId",
        select: "name email role isActive",
        match: {
          role: "provider",
          isActive: true,
        },
      })
      .sort({ createdAt: -1 })
      .lean();

    const availableServices = services.filter(
      (service) => service.providerId
    );

    return res.json({
      success: true,
      count: availableServices.length,
      data: availableServices,
    });
  } catch (error) {
    return next(error);
  }
});

// GET: Fetch all services (public)
router.get("/", async (req, res, next) => {
  try {
    const services = await Service.find()
      .sort({ createdAt: -1 });

    return res.json({
      success: true,
      count: services.length,
      data: services,
    });
  } catch (error) {
    return next(error);
  }
});

// GET: Fetch one service (public)
router.get("/:id", async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid service ID.",
      });
    }

    const service = await Service.findById(id);

    if (!service) {
      return res.status(404).json({
        success: false,
        message: "Service not found.",
      });
    }

    return res.json({
      success: true,
      data: service,
    });
  } catch (error) {
    return next(error);
  }
});

// POST: Create a service (provider only)
router.post(
  "/",
  authenticateToken,
  authorizeRoles("provider"),
  async (req, res, next) => {
    try {
      const { title, category, description, price } = req.body;

      if (
        !validateText(title, 3, 100) ||
        !validateText(category, 2, 50) ||
        !validateText(description, 10, 2000) ||
        !validatePrice(price)
      ) {
        return res.status(400).json({
          success: false,
          message:
            "Provide a valid title, category, description and non-negative price.",
        });
      }

      const service = await Service.create({
        title: title.trim(),
        category: category.trim(),
        description: description.trim(),
        price: Number(price),
        providerId: req.user.id,
      });

      return res.status(201).json({
        success: true,
        message: "Service created successfully.",
        data: service,
      });
    } catch (error) {
      return next(error);
    }
  }
);

// PATCH: Update a service (owner provider/admin only)
router.patch(
  "/:id",
  authenticateToken,
  authorizeRoles("provider", "admin"),
  async (req, res, next) => {
    try {
      const { id } = req.params;

      if (!mongoose.isValidObjectId(id)) {
        return res.status(400).json({
          success: false,
          message: "Invalid service ID.",
        });
      }

      const allowedFields = [
        "title",
        "category",
        "description",
        "price",
      ];

      const updates = {};

      for (const field of allowedFields) {
        if (Object.hasOwn(req.body, field)) {
          updates[field] = req.body[field];
        }
      }

      if (Object.keys(updates).length === 0) {
        return res.status(400).json({
          success: false,
          message: "Provide at least one valid field to update.",
        });
      }

      const textLimits = {
        title: [3, 100],
        category: [2, 50],
        description: [10, 2000],
      };

      for (const [field, limits] of Object.entries(textLimits)) {
        if (Object.hasOwn(updates, field)) {
          if (!validateText(updates[field], ...limits)) {
            return res.status(400).json({
              success: false,
              message: `Invalid ${field}. Please check its length.`,
            });
          }

          updates[field] = updates[field].trim();
        }
      }

      if (Object.hasOwn(updates, "price")) {
        if (!validatePrice(updates.price)) {
          return res.status(400).json({
            success: false,
            message: "Price must be a valid non-negative number.",
          });
        }

        updates.price = Number(updates.price);
      }

      const filter =
        req.user.role === "admin"
          ? { _id: id }
          : { _id: id, providerId: req.user.id };

      const service = await Service.findOneAndUpdate(
        filter,
        updates,
        {
          new: true,
          runValidators: true,
        }
      );

      if (!service) {
        return res.status(404).json({
          success: false,
          message:
            "Service not found or you do not own this service.",
        });
      }

      return res.json({
        success: true,
        message: "Service updated successfully.",
        data: service,
      });
    } catch (error) {
      return next(error);
    }
  }
);

// DELETE: Delete a service (owner provider/admin only)
router.delete(
  "/:id",
  authenticateToken,
  authorizeRoles("provider", "admin"),
  async (req, res, next) => {
    try {
      const { id } = req.params;

      if (!mongoose.isValidObjectId(id)) {
        return res.status(400).json({
          success: false,
          message: "Invalid service ID.",
        });
      }

      const filter =
        req.user.role === "admin"
          ? { _id: id }
          : { _id: id, providerId: req.user.id };

      const service = await Service.findOneAndDelete(filter);

      if (!service) {
        return res.status(404).json({
          success: false,
          message:
            "Service not found or you do not own this service.",
        });
      }

      return res.json({
        success: true,
        message: "Service deleted successfully.",
      });
    } catch (error) {
      return next(error);
    }
  }
);

export default router;