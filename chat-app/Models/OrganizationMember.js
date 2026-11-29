
const mongoose = require("mongoose");

const organizationMemberSchema = new mongoose.Schema(
  {
    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Organization",
      required: true,
    },

    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    role: {
      type: String,
      enum: ["admin", "member", "consultant"],
      default: "member",
      required: true,
    },

    status: {
      type: String,
      enum: ["active", "pending", "rejected", "removed"],
      default: "active",
    },

    requestedAt: {
      type: Date,
      default: Date.now,
    },

    reviewedAt: {
      type: Date,
      default: null,
    },

    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    joinedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

// Un utilisateur ne peut avoir qu'une seule adhésion
// par entreprise.
organizationMemberSchema.index(
  { organizationId: 1, userId: 1 },
  { unique: true }
);

const OrganizationMember = mongoose.model(
  "OrganizationMember",
  organizationMemberSchema
);

module.exports = OrganizationMember;
