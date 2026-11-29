//représente un espace d'échange entre deux utilisateurs ou plusieurs membres d'un groupe


const mongoose = require("mongoose");

const conversationSchema = new mongoose.Schema(
  {
    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Organization",
      required: true,
    },

    scope: {
      type: String,
      enum: ["organization", "group"],
      default: "organization",
      required: true,
    },

    groupId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Group",
      default: null,
    },

    title: {
      type: String,
      required: true,
      trim: true,
    },

    description: {
      type: String,
      default: "",
      trim: true,
    },

    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    accessMode: {
      type: String,
      enum: ["open", "approval"],
      default: "open",
      required: true,
    },

    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true },
);

// Éviter les salons portant le même nom dans une entreprise
conversationSchema.index(
  { organizationId: 1, title: 1 },
  { unique: true }
);

const Conversation = mongoose.model(
  "Conversation",
  conversationSchema
);

module.exports = Conversation;
