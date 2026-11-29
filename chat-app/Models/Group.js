const mongoose = require("mongoose");

const WorkGroupSchema = new mongoose.Schema(
{
  organizationId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Organization",
    required: true
  },

  name: {
    type: String,
    required: true,
    trim: true
  },

  description: {
    type: String,
    default: ""
  },

  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true
  },

  isActive: {
    type: Boolean,
    default: true
  }
}
)
const WorkGroupMember = mongoose.model(
  "WorkGroupMember",
  WorkGroupMemberSchema
);

module.exports = WorkGroupMember;