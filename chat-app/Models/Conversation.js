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
      enum: ["organization", "group", "private"],
      default: "organization",
      required: true,
    },

    // Identifiant unique d'une discussion privée
    privateKey: {
      type: String,
      default: null,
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
// Unicité des noms des salons classiques
conversationSchema.index(
  { organizationId: 1, title: 1 },
  {
    unique: true,
    partialFilterExpression: {
      scope: { $in: ["organization", "group"] },
    },
  },
);

// Une seule discussion privée par paire d'utilisateurs et par organisation.

conversationSchema.index(
  { organizationId: 1, privateKey: 1 },
  {
    unique: true,
    partialFilterExpression: {
      scope: "private",
    },
  },
);

const Conversation = mongoose.model("Conversation", conversationSchema);

module.exports = Conversation;
