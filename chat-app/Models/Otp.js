// Gestion des codes OTP GoChat

const mongoose = require("mongoose");

const otpSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true
    },

    otpHash: {
      type: String,
      required: true
    },

    // Objectif du code OTP
    purpose: {
      type: String,
      required: true,
      enum: ["email-verification", "password-reset"]
    },

    attempts: {
      type: Number,
      default: 0,
      min: 0
    },

    expiresAt: {
      type: Date,
      required: true,
      index: {
        expires: 0
      }
    }
  },
  {
    timestamps: true
  }
);

const Otp = mongoose.model("Otp", otpSchema);

module.exports = Otp;
