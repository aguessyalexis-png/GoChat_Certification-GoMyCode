const express = require("express");
const mongoose = require("mongoose");

const Conversation = require("../Models/Conversation");
const User = require("../Models/User");
const GroupMember = require("../Models/GroupMember");
const authMiddleware = require("../middleware/authMiddleware");

const router = express.Router();

// Récupérer les salons accessibles à l'utilisateur connecté
router.get("/salons", authMiddleware, async (req, res) => {
  try {
    // Récupérer les groupes auxquels appartient l'utilisateur
    const memberships = await GroupMember.find({
      userId: req.userId,
      status: "active",
    }).select("groupId");

    const groupIds = memberships.map((membership) => membership.groupId);

    // Récupérer les conversations accessibles
    const conversations = await Conversation.find({
      $or: [
        {
          type: "direct",
          participants: req.userId,
        },
        {
          type: "group",
          groupId: { $in: groupIds },
        },
      ],
    })
      .populate("createdBy", "name email avatar")
      .populate("participants", "name email avatar")
      .populate("groupId", "name")
      .sort({ updatedAt: -1 });

    return res.status(200).json({
      message: "Liste des conversations récupérée avec succès.",
      total: conversations.length,
      conversations,
    });
  } catch (error) {
    console.error("Erreur lors de la récupération des conversations :", error);

    return res.status(500).json({
      message: "Erreur lors de la récupération des conversations.",
    });
  }
});
module.exports = router;