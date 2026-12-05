
import express from "express";
import mongoose from "mongoose";

import Booking from "../models/Booking.js";
import Service from "../models/Service.js";
import User from "../models/User.js";

import {
  authenticateToken,
  authorizeRoles,
} from "../middleware/authMiddleware.js";

const router = express.Router();

// Validate price-independent text input
const isValidText = (value, minLength, maxLength) => {
  return (
    typeof value === "string" &&
    value.trim().length >= minLength &&
    value.trim().length <= maxLength
  );
};

// CUSTOMER: Get providers offering the selected service
router.get(
  "/providers",
  authenticateToken,
  authorizeRoles("customer"),
  async (req, res, next) => {
    try {
      const { serviceId } = req.query;

      if (
        typeof serviceId !== "string" ||
        !mongoose.isValidObjectId(serviceId)
      ) {
        return res.status(400).json({
          message: "A valid serviceId is required.",
        });
      }

      const selectedService = await Service.findById(serviceId);

      if (!selectedService) {
        return res.status(404).json({
          message: "Service not found.",
        });
      }

      // Find other listings with the same service title.
      const matchingServices = await Service.find({
        title: selectedService.title,
      }).select("_id title price providerId");

      const providerIds = [
        ...new Set(
          matchingServices
            .map((service) => service.providerId?.toString())
            .filter(Boolean)
        ),
      ];

      const providers = await User.find({
        _id: { $in: providerIds },
        role: "provider",
        isActive: true,
      }).select("_id name email");

      const providerMap = new Map(
        providers.map((provider) => [
          provider._id.toString(),
          provider,
        ])
      );

      const options = matchingServices
        .filter((service) =>
          providerMap.has(service.providerId?.toString())
        )
        .map((service) => {
          const provider = providerMap.get(
            service.providerId.toString()
          );

          return {
            serviceId: service._id,
            providerId: provider._id,
            providerName: provider.name || provider.email,
            email: provider.email,
            price: service.price,
          };
        });

      return res.status(200).json({
        count: options.length,
        providers: options,
      });
    } catch (error) {
      return next(error);
    }
  }
);

// CUSTOMER: Create a booking
router.post(
  "/",
  authenticateToken,
  authorizeRoles("customer"),
  async (req, res, next) => {
    try {
      const {
        serviceId,
        providerId,
        scheduledAt,
        address,
        notes,
      } = req.body;

      if (
        typeof serviceId !== "string" ||
        !mongoose.isValidObjectId(serviceId) ||
        typeof providerId !== "string" ||
        !mongoose.isValidObjectId(providerId)
      ) {
        return res.status(400).json({
          message: "Valid serviceId and providerId are required.",
        });
      }

      // Validate appointment date
      if (typeof scheduledAt !== "string" || !scheduledAt.trim()) {
        return res.status(400).json({
          message: "A valid booking date and time are required.",
        });
      }

      const appointmentDate = new Date(scheduledAt);

      if (
        Number.isNaN(appointmentDate.getTime()) ||
        appointmentDate <= new Date()
      ) {
        return res.status(400).json({
          message: "Please provide a valid future date and time.",
        });
      }

      // Validate service address
      if (!isValidText(address, 5, 300)) {
        return res.status(400).json({
          message: "Address must contain 5-300 characters.",
        });
      }

      // Validate optional notes
      if (
        notes !== undefined &&
        notes !== null &&
        typeof notes !== "string"
      ) {
        return res.status(400).json({
          message: "Notes must be text.",
        });
      }

      const normalizedNotes = notes?.trim() || "";

      if (normalizedNotes.length > 500) {
        return res.status(400).json({
          message: "Notes cannot exceed 500 characters.",
        });
      }

      // Verify that the service belongs to the selected provider
      const service = await Service.findOne({
        _id: serviceId,
        providerId,
      });

      if (!service) {
        return res.status(400).json({
          message: "The selected provider does not offer this service.",
        });
      }

      // Prevent booking one's own service
      if (providerId === req.user.id) {
        return res.status(400).json({
          message: "You cannot book your own service.",
        });
      }

      // Verify provider account is active
      const provider = await User.findOne({
        _id: providerId,
        role: "provider",
        isActive: true,
      });

      if (!provider) {
        return res.status(409).json({
          message: "The selected service provider is unavailable.",
        });
      }

      const booking = await Booking.create({
        customerId: req.user.id,
        serviceId: service._id,
        providerId: provider._id,
        scheduledAt: appointmentDate,
        address: address.trim(),
        notes: normalizedNotes,
        price: service.price,
        status: "pending",
      });

      return res.status(201).json({
        message: "Booking created successfully.",
        booking,
      });
    } catch (error) {
      return next(error);
    }
  }
);

// CUSTOMER: View only their own bookings
router.get(
  "/mine",
  authenticateToken,
  authorizeRoles("customer"),
  async (req, res, next) => {
    try {
      const bookings = await Booking.find({
        customerId: req.user.id,
      })
        .populate("serviceId", "title category description")
        .populate("providerId", "name email")
        .sort({ createdAt: -1 });

      return res.status(200).json({
        count: bookings.length,
        bookings,
      });
    } catch (error) {
      return next(error);
    }
  }
);

// PROVIDER: View bookings assigned to them
router.get(
  "/provider",
  authenticateToken,
  authorizeRoles("provider"),
  async (req, res, next) => {
    try {
      const bookings = await Booking.find({
        providerId: req.user.id,
      })
        .populate("serviceId", "title category description")
        .populate("customerId", "name email")
        .sort({ createdAt: -1 });

      return res.status(200).json({
        count: bookings.length,
        bookings,
      });
    } catch (error) {
      return next(error);
    }
  }
);

// PROVIDER: Accept or reject a pending booking
router.patch(
  "/:id/status",
  authenticateToken,
  authorizeRoles("provider"),
  async (req, res, next) => {
    try {
      const { id } = req.params;
      const { status } = req.body;

      if (!mongoose.isValidObjectId(id)) {
        return res.status(400).json({
          message: "Invalid booking ID.",
        });
      }

      if (!["accepted", "rejected"].includes(status)) {
        return res.status(400).json({
          message: "Status must be accepted or rejected.",
        });
      }

      const booking = await Booking.findOneAndUpdate(
        {
          _id: id,
          providerId: req.user.id,
          status: "pending",
        },
        {
          $set: { status },
        },
        {
          new: true,
          runValidators: true,
        }
      );

      if (!booking) {
        return res.status(404).json({
          message:
            "Pending booking not found, or you are not its assigned provider.",
        });
      }

      return res.status(200).json({
        message: `Booking ${status} successfully.`,
        booking,
      });
    } catch (error) {
      return next(error);
    }
  }
);

// CUSTOMER: Cancel their own pending or accepted booking
router.patch(
  "/:id/cancel",
  authenticateToken,
  authorizeRoles("customer"),
  async (req, res, next) => {
    try {
      const { id } = req.params;

      if (!mongoose.isValidObjectId(id)) {
        return res.status(400).json({
          message: "Invalid booking ID.",
        });
      }

      const booking = await Booking.findOneAndUpdate(
        {
          _id: id,
          customerId: req.user.id,
          status: { $in: ["pending", "accepted"] },
        },
        {
          $set: { status: "cancelled" },
        },
        {
          new: true,
          runValidators: true,
        }
      );

      if (!booking) {
        return res.status(404).json({
          message:
            "Eligible booking not found, or you are not its customer.",
        });
      }

      return res.status(200).json({
        message: "Booking cancelled successfully.",
        booking,
      });
    } catch (error) {
      return next(error);
    }
  }
);

export default router;