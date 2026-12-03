
const mongoose = require("mongoose");

const conversationMemberSchema = new mongoose.Schema(
  {
    conversationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Conversation",
      required: true
    },

    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },

    role: {
      type: String,
      enum: ["admin", "member"],
      default: "member",
      required: true
    },

    status: {
      type: String,
      enum: ["active", "pending", "left", "removed", "rejected"],
      default: "active",
      required: true
    },

    unreadCount: {
    type: Number,
    default: 0,
    min: 0,
    },

    hiddenAt: {
    type: Date,
    default: null,
  },

    joinedAt: {
      type: Date,
      default: null
    }
  },
  { timestamps: true }
);

// Empêcher les adhésions en double
conversationMemberSchema.index(
  { conversationId: 1, userId: 1 },
  { unique: true }
);

const ConversationMember = mongoose.model(
  "ConversationMember",
  conversationMemberSchema
);

module.exports = ConversationMember;
