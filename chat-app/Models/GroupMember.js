const mongoose = require ("mongoose");

const GroupMemberSchema = new mongoose.Schema(
{
  groupId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Group",
    required: true
  },

  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true
  },

  role: {
    type: String,
    enum: ["manager", "member"],
    default: "member"
  },

  status: {
    type: String,
    enum: ["active", "removed"],
    default: "active"
  },

  joinedAt: {
    type: Date,
    default: Date.now
  }
}
)
const GroupMember = mongoose.model(
  "GroupMember",
  GroupMemberSchema
);

module.exports = GroupMember;