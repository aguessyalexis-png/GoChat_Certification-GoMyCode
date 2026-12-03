
const express = require("express");
const mongoose = require("mongoose");

const Message = require("../Models/Message");
const Conversation = require("../Models/Conversation");
const ConversationMember = require("../Models/ConversationMember");
const authMiddleware = require("../middleware/authMiddleware");

const router = express.Router();

// ==========================================
// OUTILS DE VALIDATION
// ==========================================

const isValidId = (id) => mongoose.Types.ObjectId.isValid(id);

const getActiveMembership = async (conversationId, userId) => {
  return ConversationMember.findOne({
    conversationId,
    userId,
    status: "active",
  });
};

// ==========================================
// POST : ENVOYER UN MESSAGE
// ==========================================

router.post("/:conversationId", authMiddleware, async (req, res) => {
  try {
    const { conversationId } = req.params;
    const userId = req.userId;

    const {
      content,
      type = "text",
      attachments = [],
    } = req.body;

    // Vérifier l'identifiant de la conversation
    if (!isValidId(conversationId)) {
      return res.status(400).json({
        message: "Identifiant de conversation invalide.",
      });
    }

    // Vérifier le type de message
    const allowedTypes = ["text", "image", "file", "audio", "video"];

    if (!allowedTypes.includes(type)) {
      return res.status(400).json({
        message: "Type de message non autorisé.",
      });
    }

    // Vérifier le contenu
    if (type === "text" && (!content || !content.trim())) {
      return res.status(400).json({
        message: "Le contenu du message est obligatoire.",
      });
    }

    // Vérifier les pièces jointes
    if (!Array.isArray(attachments)) {
      return res.status(400).json({
        message: "Format des pièces jointes invalide.",
      });
    }

    if (type !== "text" && attachments.length === 0) {
      return res.status(400).json({
        message: "Une pièce jointe est nécessaire pour ce type de message.",
      });
    }

    // Vérifier l'existence de la conversation
    const conversation = await Conversation.findOne({
      _id: conversationId,
      isActive: true,
    });

    if (!conversation) {
      return res.status(404).json({
        message: "Conversation introuvable ou inactive.",
      });
    }

    // Vérifier que l'utilisateur est membre actif
    const membership = await getActiveMembership(
      conversationId,
      userId
    );

    if (!membership) {
      return res.status(403).json({
        message: "Vous n'êtes pas autorisé à envoyer un message dans cette conversation.",
      });
    }

    // Enregistrer le message
    const newMessage = await Message.create({
      conversationId,
      senderId: userId,
      content: type === "text" ? content.trim() : content?.trim() || "",
      type,
      attachments,
    });

    // Incrémenter les messages non lus des autres membres
    await ConversationMember.updateMany(
    {
        conversationId,
        status: "active",
        userId: { $ne: userId },
    },
    {
        $inc: { unreadCount: 1 },
    },
    );

    // Récupérer les informations de l'expéditeur
    const populatedMessage = await Message.findById(newMessage._id)
      .populate("senderId", "_id name email avatar");

    // Récupérer les membres actifs de la conversation
    const activeMembers = await ConversationMember.find({
      conversationId,
      status: "active",
    }).select("userId");

    // Diffuser le message aux utilisateurs autorisés
    const io = req.app.get("io");

    if (io) {
      for (const member of activeMembers) {
        io.to(`user:${member.userId.toString()}`).emit(
          "message:new",
          populatedMessage
        );
      }
    }

    return res.status(201).json({
      message: "Message envoyé avec succès.",
      data: populatedMessage,
    });

  } catch (error) {
    console.error("Erreur lors de l'envoi du message :", error);

    return res.status(500).json({
      message: "Une erreur est survenue lors de l'envoi du message.",
    });
  }
});

// ==========================================
// GET : RÉCUPÉRER L'HISTORIQUE
// ==========================================

router.get("/:conversationId", authMiddleware, async (req, res) => {
  try {
    const { conversationId } = req.params;
    const userId = req.userId;

    if (!isValidId(conversationId)) {
      return res.status(400).json({
        message: "Identifiant de conversation invalide.",
      });
    }

    // Vérifier l'existence de la conversation
    const conversation = await Conversation.findOne({
      _id: conversationId,
      isActive: true,
    });

    if (!conversation) {
      return res.status(404).json({
        message: "Conversation introuvable ou inactive.",
      });
    }

    // Vérifier l'accès à la conversation
    const membership = await getActiveMembership(
      conversationId,
      userId
    );

    if (!membership) {
      return res.status(403).json({
        message: "Vous n'êtes pas autorisé à consulter cette conversation.",
      });
    }

    // Nombre maximal de messages récupérés
    const limit = Math.min(
      Math.max(parseInt(req.query.limit, 10) || 50, 1),
      100
    );

    // Récupérer les messages les plus récents
    const messages = await Message.find({
      conversationId,
    })
      .populate("senderId", "_id name email avatar")
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean();

    // Remettre les messages dans l'ordre chronologique
    messages.reverse();

    // Remettre à zéro les messages non lus de l'utilisateur
    await ConversationMember.updateOne(
    {
        conversationId,
        userId,
        status: "active",
    },
    {
        $set: { unreadCount: 0 },
    }
    );

    return res.status(200).json({
      message: "Historique récupéré avec succès.",
      data: messages,
    });

  } catch (error) {
    console.error("Erreur lors de la récupération des messages :", error);

    return res.status(500).json({
      message: "Une erreur est survenue lors de la récupération des messages.",
    });
  }
});

module.exports = router;
