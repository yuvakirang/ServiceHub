
import mongoose from "mongoose";

const bookingSchema = new mongoose.Schema(
  {
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Customer is required."],
      index: true,
    },

    serviceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Service",
      required: [true, "Service is required."],
    },

    providerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Service provider is required."],
      index: true,
    },

    scheduledAt: {
      type: Date,
      required: [true, "Booking date is required."],
      validate: {
        validator: (value) =>
          value instanceof Date && !Number.isNaN(value.getTime()),
        message: "Please provide a valid booking date.",
      },
    },

    address: {
      type: String,
      required: [true, "Service address is required."],
      trim: true,
      minlength: [5, "Address must contain at least 5 characters."],
      maxlength: [300, "Address cannot exceed 300 characters."],
    },

    notes: {
      type: String,
      trim: true,
      maxlength: [500, "Notes cannot exceed 500 characters."],
      default: "",
    },

    price: {
      type: Number,
      required: [true, "Booking price is required."],
      min: [0, "Price cannot be negative."],
      validate: {
        validator: Number.isFinite,
        message: "Price must be a valid number.",
      },
    },

    status: {
      type: String,
      enum: [
        "pending",
        "accepted",
        "rejected",
        "cancelled",
        "completed",
      ],
      default: "pending",
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

// Optimize customer and provider booking history queries
bookingSchema.index({ customerId: 1, scheduledAt: -1 });
bookingSchema.index({ providerId: 1, scheduledAt: -1 });

const Booking = mongoose.model("Booking", bookingSchema);

export default Booking;