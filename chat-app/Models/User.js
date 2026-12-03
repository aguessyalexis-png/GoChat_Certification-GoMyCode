
const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
  {
    // Informations personnelles
    name: {
      type: String,
      required: true,
      trim: true
    },

    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true
    },

    passwordHash: {
      type: String,
      required: true
    },

    avatar: {
      type: String,
      default: null
    },

    phone: {
      type: String,
      default: null
    },

    // Statut du compte
    isActive: {
      type: Boolean,
      default: true
    },

    isVerified: {
      type: Boolean,
      default: false
    },

    verificationExpiresAt: {
      type: Date,
      default: null,
      expires: 0
    },

    // Statut de connexion
    isOnline: {
      type: Boolean,
      default: false
    },

    // Autorisation temporaire de réinitialisation du mot de passe
    resetPasswordTokenHash: {
      type: String,
      default: null
    },

    resetPasswordExpiresAt: {
      type: Date,
      default: null
    },
  },
  {
    timestamps: true
  }
  
);

const User = mongoose.model("User", userSchema);

module.exports = User;
