
import mongoose from "mongoose";

const serviceSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, "Service title is required."],
      trim: true,
      minlength: [3, "Title must contain at least 3 characters."],
      maxlength: [100, "Title cannot exceed 100 characters."],
    },

    category: {
      type: String,
      required: [true, "Service category is required."],
      trim: true,
      minlength: [2, "Category must contain at least 2 characters."],
      maxlength: [50, "Category cannot exceed 50 characters."],
    },

    description: {
      type: String,
      required: [true, "Service description is required."],
      trim: true,
      minlength: [10, "Description must contain at least 10 characters."],
      maxlength: [2000, "Description cannot exceed 2000 characters."],
    },

    price: {
      type: Number,
      required: [true, "Service price is required."],
      min: [0, "Price cannot be negative."],
      validate: {
        validator: Number.isFinite,
        message: "Price must be a valid number.",
      },
    },

    providerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Service provider is required."],
    },
  },
  {
    timestamps: true,
  }
);

// Improve category and provider filtering
serviceSchema.index({ category: 1 });
serviceSchema.index({ providerId: 1 });

const Service = mongoose.model("Service", serviceSchema);

export default Service;