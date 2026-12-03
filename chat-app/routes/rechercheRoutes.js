
const express = require("express");

const User = require("../Models/User");
const OrganizationMember = require("../Models/OrganizationMember");
const Conversation = require("../Models/Conversation");
const ConversationMember = require("../Models/ConversationMember");

const authMiddleware = require("../middleware/authMiddleware");

const router = express.Router();

// ==========================================
// OUTILS
// ==========================================

const escapeRegex = (value) => {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
};

const isValidSearch = (value) => {
  return typeof value === "string" && value.trim().length >= 2;
};

// ==========================================
// GET : RECHERCHER LES COLLABORATEURS
// ==========================================

router.get("/members/:organizationId", authMiddleware, async (req, res) => {
  try {
    const { organizationId } = req.params;
    const userId = req.userId;
    const { q } = req.query;

    if (!isValidSearch(q)) {
      return res.status(400).json({
        message: "Saisissez au moins deux caractères.",
      });
    }

    // Vérifier que l'utilisateur appartient à l'organisation
    const currentMembership = await OrganizationMember.findOne({
      organizationId,
      userId,
      status: "active",
    });

    if (!currentMembership) {
      return res.status(403).json({
        message: "Accès non autorisé à cette organisation.",
      });
    }

    const searchRegex = new RegExp(escapeRegex(q.trim()), "i");

    // Récupérer les membres actifs correspondants
    const memberships = await OrganizationMember.find({
      organizationId,
      status: "active",
    }).select("userId");

    const memberIds = memberships.map((member) => member.userId);

    const users = await User.find({
      _id: { $in: memberIds, $ne: userId },
      isActive: true,
      name: searchRegex,
    })
      .select("_id name email avatar")
      .limit(20)
      .lean();

    return res.status(200).json({
      message: "Recherche des collaborateurs effectuée.",
      data: users,
    });

  } catch (error) {
    console.error("Erreur recherche collaborateurs :", error);

    return res.status(500).json({
      message: "Erreur lors de la recherche des collaborateurs.",
    });
  }
});

// ==========================================
// GET : RECHERCHER LES GROUPES
// ==========================================

router.get("/groups/:organizationId", authMiddleware, async (req, res) => {
  try {
    const { organizationId } = req.params;
    const userId = req.userId;
    const { q } = req.query;

    if (!isValidSearch(q)) {
      return res.status(400).json({
        message: "Saisissez au moins deux caractères.",
      });
    }

    // Vérifier l'appartenance à l'organisation
    const organizationMembership = await OrganizationMember.findOne({
      organizationId,
      userId,
      status: "active",
    });

    if (!organizationMembership) {
      return res.status(403).json({
        message: "Accès non autorisé à cette organisation.",
      });
    }

    const searchRegex = new RegExp(escapeRegex(q.trim()), "i");

    // Récupérer les groupes dont l'utilisateur est membre actif
    const memberships = await ConversationMember.find({
      userId,
      status: "active",
    }).select("conversationId");

    const conversationIds = memberships.map(
      (membership) => membership.conversationId
    );

    const groups = await Conversation.find({
      _id: { $in: conversationIds },
      organizationId,
      scope: "group",
      isActive: true,
      title: searchRegex,
    })
      .select("_id title description createdBy accessMode")
      .populate("createdBy", "_id name avatar")
      .limit(20)
      .lean();

    return res.status(200).json({
      message: "Recherche des groupes effectuée.",
      data: groups,
    });

  } catch (error) {
    console.error("Erreur recherche groupes :", error);

    return res.status(500).json({
      message: "Erreur lors de la recherche des groupes.",
    });
  }
});

module.exports = router;
