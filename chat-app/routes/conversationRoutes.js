const express = require("express");
const mongoose = require("mongoose");

const User = require("../Models/User");
const Conversation = require("../Models/Conversation");
const ConversationMember = require("../Models/ConversationMember");
const Organization = require("../Models/Organization");
const OrganizationMember = require("../Models/OrganizationMember");
const authMiddleware = require("../middleware/authMiddleware");

const router = express.Router();

// =====================================================
// FONCTIONS UTILITAIRES
// =====================================================

// Vérifier la validité d'un identifiant MongoDB
const isValidId = (id) => mongoose.Types.ObjectId.isValid(id);

// Vérifier l'appartenance active à une entreprise
const checkOrganizationMembership = async (organizationId, userId) => {
  return OrganizationMember.findOne({
    organizationId,
    userId,
    status: "active"
  });
};

// Vérifier que l'entreprise existe et est active
const getActiveOrganization = async (organizationId) => {
  return Organization.findOne({
    _id: organizationId,
    isActive: true
  });
};

// Vérifier que l'utilisateur est administrateur actif
const checkOrganizationAdmin = async (organizationId, userId) => {
  const organization = await getActiveOrganization(organizationId);

  if (!organization) {
    return null;
  }

  return OrganizationMember.findOne({
    organizationId,
    userId,
    role: "admin",
    status: "active"
  });
};

// Vérifier si l'utilisateur est administrateur actif d'un salon
const checkConversationAdmin = async (conversationId, userId) => {
  return ConversationMember.findOne({
    conversationId,
    userId,
    role: "admin",
    status: "active"
  });
};

// Vérifier les doublons MongoDB
const isDuplicateError = (error) => error.code === 11000;

// =====================================================
// 0. CRÉER OU RÉCUPÉRER UNE DISCUSSION PRIVÉE
// POST /api/conversations/private/:userId
// =====================================================

router.post("/private/:userId", authMiddleware, async (req, res) => {
  try {
    const { userId: targetUserId } = req.params;
    const { organizationId } = req.body;
    const currentUserId = String(req.userId);

    // 1. Vérifier les identifiants
    if (!isValidId(targetUserId) || !isValidId(organizationId)) {
      return res.status(400).json({
        message: "Identifiant de l'utilisateur ou de l'entreprise invalide."
      });
    }

    // 2. Empêcher une discussion avec soi-même
    if (currentUserId === String(targetUserId)) {
      return res.status(400).json({
        message: "Vous ne pouvez pas créer une discussion avec vous-même."
      });
    }

    // 3. Vérifier que l'entreprise existe et est active
    const organization = await getActiveOrganization(organizationId);

    if (!organization) {
      return res.status(404).json({
        message: "Entreprise introuvable ou inactive."
      });
    }

    // 4. Vérifier l'appartenance active des deux utilisateurs
    const [currentMembership, targetMembership] = await Promise.all([
      checkOrganizationMembership(organizationId, currentUserId),
      OrganizationMember.findOne({
        organizationId,
        userId: targetUserId,
        status: "active"
      }).populate("userId", "isActive")
    ]);

    if (!currentMembership || !targetMembership) {
      return res.status(403).json({
        message: "Les deux utilisateurs doivent être membres actifs de cette entreprise."
      });
    }

    // Vérifier que le compte du destinataire est actif
    if (!targetMembership.userId || !targetMembership.userId.isActive) {
      return res.status(403).json({
        message: "Cet utilisateur n'est pas disponible."
      });
    }

    // 5. Construire une clé identique quel que soit l'ordre des utilisateurs
    const participants = [currentUserId, String(targetUserId)].sort();
    const privateKey = participants.join("_");

    // 6. Rechercher une conversation privée existante
    let conversation = await Conversation.findOne({
      organizationId,
      scope: "private",
      privateKey
    });

    let created = false;

    // 7. Créer la conversation si elle n'existe pas
    if (!conversation) {
      try {
        conversation = await Conversation.create({
          organizationId,
          scope: "private",
          privateKey,
          groupId: null,
          title: "Discussion privée",
          description: "",
          createdBy: currentUserId,
          accessMode: "open",
          isActive: true
        });

        created = true;
      } catch (error) {
        // Une autre requête a éventuellement créé la même conversation
        if (!isDuplicateError(error)) {
          throw error;
        }

        conversation = await Conversation.findOne({
          organizationId,
          scope: "private",
          privateKey
        });
      }
    }

    if (!conversation) {
      throw new Error("Impossible de récupérer la conversation privée.");
    }

    if (!conversation.isActive) {
      return res.status(403).json({
        message: "Cette discussion privée est inactive."
      });
    }

    // 8. Garantir l'adhésion active des deux utilisateurs
    const joinedAt = new Date();

    await Promise.all(
      participants.map((participantId) =>
        ConversationMember.updateOne(
          {
            conversationId: conversation._id,
            userId: participantId
          },
          {
            $set: {
              status: "active",
              joinedAt
            },
            $setOnInsert: {
              role: "member"
            }
          },
          { upsert: true }
        )
      )
    );

    // 9. Retourner la conversation
    return res.status(created ? 201 : 200).json({
      message: created
        ? "Discussion privée créée avec succès."
        : "Discussion privée récupérée avec succès.",
      created,
      conversation
    });
  } catch (error) {
    console.error("Erreur création/récupération discussion privée :", error);

    return res.status(500).json({
      message: "Impossible d'ouvrir la discussion privée."
    });
  }
});

// =====================================================
// 0.1 RÉCUPÉRER MES DISCUSSIONS PRIVÉES
// GET /api/conversations/private/:organizationId
// =====================================================

router.get(
  "/private/:organizationId",
  authMiddleware,
  async (req, res) => {
    try {
      const { organizationId } = req.params;
      const currentUserId = req.userId;

      // 1. Vérifier l'identifiant de l'entreprise
      if (!isValidId(organizationId)) {
        return res.status(400).json({
          message: "Identifiant de l'entreprise invalide."
        });
      }

      // 2. Vérifier que l'entreprise existe et est active
      const organization = await getActiveOrganization(organizationId);

      if (!organization) {
        return res.status(404).json({
          message: "Entreprise introuvable ou inactive."
        });
      }

      // 3. Vérifier l'appartenance de l'utilisateur
      const membership = await checkOrganizationMembership(
        organizationId,
        currentUserId
      );

      if (!membership) {
        return res.status(403).json({
          message: "Vous n'avez pas accès à cette entreprise."
        });
      }

      // 4. Récupérer les adhésions privées actives de l'utilisateur
      const memberships = await ConversationMember.find({
          userId: currentUserId,
          status: "active",
          hiddenAt: null
        }).populate({
        path: "conversationId",
        match: {
          organizationId,
          scope: "private",
          isActive: true
        }
      });

      // 5. Écarter les conversations non correspondantes
      // On conserve l'adhésion pour récupérer le compteur unreadCount.
      const validMemberships = memberships.filter(
        (item) => item.conversationId
      );

      const conversations = validMemberships.map(
        (item) => item.conversationId
      );

      const conversationIds = conversations.map(
        (conversation) => conversation._id
      );

      // 6. Récupérer les autres participants
      const otherMembers = await ConversationMember.find({
        conversationId: { $in: conversationIds },
        userId: { $ne: currentUserId },
        status: "active"
      }).populate("userId", "name email avatar");

      // 7. Associer chaque conversation à son interlocuteur
      // et transmettre le nombre de messages non lus.
      const conversationsWithParticipants = validMemberships.map(
        (membership) => {
          const conversation = membership.conversationId;

          const otherMember = otherMembers.find(
            (member) =>
              member.conversationId.toString() ===
              conversation._id.toString()
          );

          return {
            ...conversation.toObject(),
            unreadCount: membership.unreadCount || 0,
            otherParticipant: otherMember?.userId || null
          };
        }
      );

      // 8. Retourner les résultats
      return res.status(200).json({
        message: "Discussions privées récupérées avec succès.",
        total: conversationsWithParticipants.length,
        conversations: conversationsWithParticipants
      });

    } catch (error) {
      console.error(
        "Erreur récupération discussions privées :",
        error
      );

      return res.status(500).json({
        message: "Impossible de récupérer les discussions privées."
      });
    }
  }
);

// =====================================================
// 0.2 MASQUER UNE DISCUSSION PRIVÉE POUR L'UTILISATEUR CONNECTÉ
// DELETE /api/conversations/private/:conversationId
// =====================================================

router.delete(
  "/private/:conversationId",
  authMiddleware,
  async (req, res) => {
    try {
      const { conversationId } = req.params;
      const currentUserId = req.userId;

      if (!isValidId(conversationId)) {
        return res.status(400).json({
          message: "Identifiant de la discussion invalide."
        });
      }

      // Vérifier que la discussion privée existe et est active
      const conversation = await Conversation.findOne({
        _id: conversationId,
        scope: "private",
        isActive: true
      });

      if (!conversation) {
        return res.status(404).json({
          message: "Discussion privée introuvable."
        });
      }

      // Vérifier que l'utilisateur appartient toujours à l'entreprise
      const organizationMembership = await checkOrganizationMembership(
        conversation.organizationId,
        currentUserId
      );

      if (!organizationMembership) {
        return res.status(403).json({
          message: "Vous n'avez pas accès à cette entreprise."
        });
      }

      // Vérifier l'adhésion de l'utilisateur à cette discussion
      const membership = await ConversationMember.findOne({
        conversationId,
        userId: currentUserId,
        status: "active"
      });

      if (!membership) {
        return res.status(404).json({
          message: "Cette discussion n'est pas présente dans votre liste."
        });
      }

      // Masquer uniquement la discussion de l'utilisateur connecté
      membership.hiddenAt = new Date();
      await membership.save();

      return res.status(200).json({
        message: "Discussion retirée de votre liste avec succès."
      });

    } catch (error) {
      console.error("Erreur masquage discussion privée :", error);

      return res.status(500).json({
        message: "Impossible de retirer cette discussion."
      });
    }
  }
);

// =====================================================
// 1. CRÉER UN SALON AVEC SÉLECTION DES PARTICIPANTS
// POST /api/conversations
// =====================================================

// Tout membre actif de l'entreprise peut créer un salon.
// Le créateur devient automatiquement administrateur du salon.
// Les participants sont sélectionnés parmi les membres actifs
// de l'entreprise et ajoutés automatiquement.

router.post("/", authMiddleware, async (req, res) => {
  let conversation;
  const createdMembershipIds = [];

  try {
    const {
      organizationId,
      title,
      description,
      accessMode,
      participantIds = []
    } = req.body;

    // 1. Vérifier l'identifiant de l'entreprise
    if (!isValidId(organizationId)) {
      return res.status(400).json({
        message: "Identifiant de l'entreprise invalide."
      });
    }

    // 2. Vérifier le nom du salon
    if (typeof title !== "string" || !title.trim()) {
      return res.status(400).json({
        message: "Le nom du salon est obligatoire."
      });
    }

    // 3. Vérifier le mode d'accès
    if (
      accessMode &&
      !["open", "approval"].includes(accessMode)
    ) {
      return res.status(400).json({
        message: "Mode d'accès invalide."
      });
    }

    // 4. Vérifier la description
    if (
      description !== undefined &&
      typeof description !== "string"
    ) {
      return res.status(400).json({
        message: "La description doit être un texte."
      });
    }

    // 5. Vérifier le format du tableau des participants
    if (!Array.isArray(participantIds)) {
      return res.status(400).json({
        message: "Les participants doivent être transmis sous forme de tableau."
      });
    }

    // Limiter le nombre de participants par création
    if (participantIds.length > 100) {
      return res.status(400).json({
        message: "Vous ne pouvez pas sélectionner plus de 100 participants à la fois."
      });
    }

    // 6. Vérifier l'existence et l'activité de l'entreprise
    const organization = await getActiveOrganization(organizationId);

    if (!organization) {
      return res.status(404).json({
        message: "Entreprise introuvable ou inactive."
      });
    }

    // 7. Vérifier que le créateur est membre actif de l'entreprise
    const organizationMembership = await checkOrganizationMembership(
      organizationId,
      req.userId
    );

    if (!organizationMembership) {
      return res.status(403).json({
        message: "Seuls les membres actifs de cette entreprise peuvent créer un salon."
      });
    }

    // 8. Éliminer les identifiants en double
    const uniqueParticipantIds = [...new Set(
      participantIds.map((id) => String(id))
    )];

    // 9. Vérifier chaque identifiant MongoDB
    const invalidIds = uniqueParticipantIds.filter(
      (id) => !isValidId(id)
    );

    if (invalidIds.length > 0) {
      return res.status(400).json({
        message: "Un ou plusieurs identifiants de participants sont invalides."
      });
    }

    // 10. Empêcher l'ajout manuel du créateur dans la liste
    const participantIdsWithoutCreator = uniqueParticipantIds.filter(
      (id) => id !== String(req.userId)
    );

    // 11. Vérifier que tous les participants appartiennent
    // à l'entreprise et possèdent une adhésion active
    const validMemberships = await OrganizationMember.find({
      organizationId,
      userId: { $in: participantIdsWithoutCreator },
      status: "active"
    }).select("userId");

    const validUserIds = new Set(
      validMemberships.map((membership) => String(membership.userId))
    );

    const unauthorizedIds = participantIdsWithoutCreator.filter(
      (id) => !validUserIds.has(id)
    );

    if (unauthorizedIds.length > 0) {
      return res.status(403).json({
        message: "Un ou plusieurs participants ne sont pas membres actifs de cette entreprise.",
        invalidParticipants: unauthorizedIds
      });
    }

    // 12. Créer le salon
    conversation = await Conversation.create({
      organizationId,
      scope: "organization",
      groupId: null,
      title: title.trim(),
      description: description?.trim() || "",
      createdBy: req.userId,
      accessMode: accessMode || "open",
      isActive: true
    });

    // 13. Préparer les adhésions du créateur et des participants
    const conversationMembers = [
      {
        conversationId: conversation._id,
        userId: req.userId,
        role: "admin",
        status: "active",
        joinedAt: new Date()
      },
      ...participantIdsWithoutCreator.map((userId) => ({
        conversationId: conversation._id,
        userId,
        role: "member",
        status: "active",
        joinedAt: new Date()
      }))
    ];

    // 14. Enregistrer tous les participants
    const memberships = await ConversationMember.insertMany(
      conversationMembers,
      { ordered: true }
    );

    // Conserver les identifiants des adhésions créées
    memberships.forEach((membership) => {
      createdMembershipIds.push(membership._id);
    });

    // 15. Retourner le résultat
    return res.status(201).json({
      message: "Salon créé avec succès.",
      conversation,
      totalParticipants: memberships.length,
      memberships
    });

  } catch (error) {
    console.error("Erreur création salon :", error);

    // Nettoyer les adhésions créées si nécessaire
    if (createdMembershipIds.length > 0) {
      await ConversationMember.deleteMany({
        _id: { $in: createdMembershipIds }
      });
    }

    // Supprimer le salon si son enregistrement a échoué
    if (conversation) {
      await Conversation.findByIdAndDelete(conversation._id);
    }

    if (isDuplicateError(error)) {
      return res.status(409).json({
        message: "Un salon portant ce nom existe déjà dans cette entreprise."
      });
    }

    return res.status(500).json({
      message: "Impossible de créer le salon."
    });
  }
});

// =====================================================
// 2. RÉCUPÉRER LES SALONS DISPONIBLES
// GET /api/conversations/available/:organizationId
// =====================================================

router.get(
  "/available/:organizationId",
  authMiddleware,
  async (req, res) => {
    try {
      const { organizationId } = req.params;

      if (!isValidId(organizationId)) {
        return res.status(400).json({
          message: "Identifiant de l'entreprise invalide."
        });
      }

      // Vérifier que l'entreprise est active
      const organization = await getActiveOrganization(organizationId);

      if (!organization) {
        return res.status(404).json({
          message: "Entreprise introuvable ou inactive."
        });
      }

      // Vérifier l'appartenance à l'entreprise
      const organizationMembership = await checkOrganizationMembership(
        organizationId,
        req.userId
      );

      if (!organizationMembership) {
        return res.status(403).json({
          message: "Vous n'avez pas accès à cette entreprise."
        });
      }

      // Récupérer les salons auxquels l'utilisateur appartient
      // déjà ou pour lesquels sa demande est en attente
      const existingMemberships = await ConversationMember.find({
        userId: req.userId,
        status: { $in: ["active", "pending"] }
      }).select("conversationId");

      const excludedIds = existingMemberships.map(
        (membership) => membership.conversationId
      );

      // Récupérer uniquement les salons classiques
      const conversations = await Conversation.find({
        organizationId,
        scope: { $in: ["organization", "group"] },
        isActive: true,
        _id: { $nin: excludedIds }
      })
        .populate("createdBy", "name email")
        .sort({ createdAt: -1 });

      return res.status(200).json({
        message: "Salons disponibles récupérés avec succès.",
        total: conversations.length,
        conversations
      });

    } catch (error) {
      console.error("Erreur récupération salons disponibles :", error);

      return res.status(500).json({
        message: "Impossible de récupérer les salons disponibles."
      });
    }
  }
);

// =====================================================
// 3. RÉCUPÉRER MES SALONS
// GET /api/conversations/mine/:organizationId
// =====================================================

router.get(
  "/mine/:organizationId",
  authMiddleware,
  async (req, res) => {
    try {
      const { organizationId } = req.params;

      if (!isValidId(organizationId)) {
        return res.status(400).json({
          message: "Identifiant de l'entreprise invalide."
        });
      }

      const organization = await getActiveOrganization(organizationId);

      if (!organization) {
        return res.status(404).json({
          message: "Entreprise introuvable ou inactive."
        });
      }

      const organizationMembership = await checkOrganizationMembership(
        organizationId,
        req.userId
      );

      if (!organizationMembership) {
        return res.status(403).json({
          message: "Vous n'avez pas accès à cette entreprise."
        });
      }

      // Récupérer les salons actifs et les demandes en attente
      const memberships = await ConversationMember.find({
        userId: req.userId,
        status: { $in: ["active", "pending"] }
      }).populate({
        path: "conversationId",
        match: {
          organizationId,
          scope: { $in: ["organization", "group"] },
          isActive: true
        },
        populate: {
          path: "createdBy",
          select: "name email"
        }
      });

      const conversations = memberships
        .filter((membership) => membership.conversationId !== null)
        .map((membership) => ({
          conversation: membership.conversationId,
          role: membership.role,
          status: membership.status,
          joinedAt: membership.joinedAt,
          unreadCount: membership.unreadCount || 0
        }));

      return res.status(200).json({
        message: "Mes salons ont été récupérés avec succès.",
        total: conversations.length,
        conversations
      });

    } catch (error) {
      console.error("Erreur récupération de mes salons :", error);

      return res.status(500).json({
        message: "Impossible de récupérer vos salons."
      });
    }
  }
);

// =====================================================
// 4. GESTION DES DEMANDES D'ADHÉSION AUX SALONS
// =====================================================

// -----------------------------------------------------
// 4.1 DEMANDES REÇUES DANS TOUS LES SALONS DE L'ENTREPRISE
// GET /api/conversations/organization/:organizationId/requests
// Réservé à l'administrateur de l'entreprise
// -----------------------------------------------------

router.get(
  "/organization/:organizationId/requests",
  authMiddleware,
  async (req, res) => {
    try {
      const { organizationId } = req.params;

      if (!isValidId(organizationId)) {
        return res.status(400).json({
          message: "Identifiant de l'entreprise invalide."
        });
      }

      const admin = await checkOrganizationAdmin(
        organizationId,
        req.userId
      );

      if (!admin) {
        return res.status(403).json({
          message: "Seul un administrateur actif peut consulter ces demandes."
        });
      }

      // Récupérer uniquement les salons classiques de l'entreprise
      const conversations = await Conversation.find({
        organizationId,
        scope: { $in: ["organization", "group"] },
        isActive: true
      }).select("_id title accessMode");

      const conversationIds = conversations.map(
        (conversation) => conversation._id
      );

      // Récupérer toutes les demandes en attente de ces salons
      const requests = await ConversationMember.find({
        conversationId: { $in: conversationIds },
        status: "pending"
      })
        .populate("userId", "name email avatar")
        .populate("conversationId", "title accessMode")
        .sort({ createdAt: -1 });

      // Écarter les références manquantes
      const validRequests = requests.filter(
        (request) => request.userId && request.conversationId
      );

      return res.status(200).json({
        message: "Demandes reçues récupérées avec succès.",
        total: validRequests.length,
        requests: validRequests
      });

    } catch (error) {
      console.error("Erreur récupération demandes globales :", error);

      return res.status(500).json({
        message: "Impossible de récupérer les demandes reçues."
      });
    }
  }
);

// -----------------------------------------------------
// 4.2 DEMANDES REÇUES POUR UN SALON PRÉCIS
// GET /api/conversations/:conversationId/requests
// Accessible à l'administrateur de l'entreprise
// ou à l'administrateur du salon
// -----------------------------------------------------

router.get(
  "/:conversationId/requests",
  authMiddleware,
  async (req, res) => {
    try {
      const { conversationId } = req.params;

      if (!isValidId(conversationId)) {
        return res.status(400).json({
          message: "Identifiant du salon invalide."
        });
      }

      const conversation = await Conversation.findOne({
        _id: conversationId,
        scope: { $in: ["organization", "group"] },
        isActive: true
      });

      if (!conversation) {
        return res.status(404).json({
          message: "Salon introuvable ou inactif."
        });
      }

      // L'administrateur de l'entreprise peut superviser tous les salons,
      // même s'il n'en est pas membre. L'administrateur du salon peut
      // également gérer les demandes de son propre salon.
      const [organizationAdmin, conversationAdmin] = await Promise.all([
        checkOrganizationAdmin(conversation.organizationId, req.userId),
        checkConversationAdmin(conversationId, req.userId)
      ]);

      if (!organizationAdmin && !conversationAdmin) {
        return res.status(403).json({
          message: "Vous devez être administrateur de l'entreprise ou de ce salon pour consulter ces demandes."
        });
      }

      const requests = await ConversationMember.find({
        conversationId,
        status: "pending"
      })
        .populate("userId", "name email avatar")
        .sort({ createdAt: -1 });

      const validRequests = requests.filter(
        (request) => request.userId
      );

      return res.status(200).json({
        message: "Demandes du salon récupérées avec succès.",
        total: validRequests.length,
        requests: validRequests
      });

    } catch (error) {
      console.error("Erreur récupération demandes du salon :", error);

      return res.status(500).json({
        message: "Impossible de récupérer les demandes de ce salon."
      });
    }
  }
);

// -----------------------------------------------------
// 4.3 ACCEPTER OU REFUSER UNE DEMANDE
// PATCH /api/conversations/:conversationId/requests/:userId
// decision : "accepted" ou "rejected"
// Accessible à l'administrateur de l'entreprise
// ou à l'administrateur du salon
// -----------------------------------------------------

router.patch(
  "/:conversationId/requests/:userId",
  authMiddleware,
  async (req, res) => {
    try {
      const { conversationId, userId } = req.params;
      const { decision } = req.body;

      if (!isValidId(conversationId) || !isValidId(userId)) {
        return res.status(400).json({
          message: "Identifiant du salon ou de l'utilisateur invalide."
        });
      }

      if (!["accepted", "rejected"].includes(decision)) {
        return res.status(400).json({
          message: "Décision invalide. Utilisez accepted ou rejected."
        });
      }

      const conversation = await Conversation.findOne({
        _id: conversationId,
        scope: { $in: ["organization", "group"] },
        isActive: true
      });

      if (!conversation) {
        return res.status(404).json({
          message: "Salon introuvable ou inactif."
        });
      }

      // L'administrateur de l'entreprise peut traiter les demandes de
      // tous les salons. L'administrateur du salon peut traiter celles
      // de son propre salon.
      const [organizationAdmin, conversationAdmin] = await Promise.all([
        checkOrganizationAdmin(conversation.organizationId, req.userId),
        checkConversationAdmin(conversationId, req.userId)
      ]);

      if (!organizationAdmin && !conversationAdmin) {
        return res.status(403).json({
          message: "Vous devez être administrateur de l'entreprise ou de ce salon pour traiter cette demande."
        });
      }

      const membership = await ConversationMember.findOne({
        conversationId,
        userId,
        status: "pending"
      });

      if (!membership) {
        return res.status(404).json({
          message: "Aucune demande en attente trouvée pour cet utilisateur."
        });
      }

      if (decision === "accepted") {
        membership.status = "active";
        membership.joinedAt = new Date();
      } else {
        membership.status = "rejected";
        membership.joinedAt = null;
      }

      await membership.save();

      return res.status(200).json({
        message:
          decision === "accepted"
            ? "Demande acceptée. L'utilisateur est maintenant membre du salon."
            : "Demande refusée.",
        membership
      });

    } catch (error) {
      console.error("Erreur traitement demande salon :", error);

      return res.status(500).json({
        message: "Impossible de traiter cette demande."
      });
    }
  }
);

// =====================================================
// 5. LISTER LES PARTICIPANTS D'UN SALON
// GET /api/conversations/:conversationId/members
// =====================================================

router.get("/:conversationId/members", authMiddleware, async (req, res) => {
  try {
    const { conversationId } = req.params;

    // 1. Vérifier le format de l'identifiant
    if (!mongoose.Types.ObjectId.isValid(conversationId)) {
      return res.status(400).json({
        message: "Identifiant du salon invalide."
      });
    }

    // 2. Vérifier que le salon existe et est actif
    const conversation = await Conversation.findOne({
      _id: conversationId,
      isActive: true
    });

    if (!conversation) {
      return res.status(404).json({
        message: "Salon introuvable ou désactivé."
      });
    }

    // 3. Vérifier que l'organisation est active
    const organization = await Organization.findOne({
      _id: conversation.organizationId,
      isActive: true
    });

    if (!organization) {
      return res.status(404).json({
        message: "Organisation introuvable ou désactivée."
      });
    }

    // 4. Vérifier que l'utilisateur appartient à l'organisation
    const organizationMembership = await OrganizationMember.findOne({
      organizationId: conversation.organizationId,
      userId: req.userId,
      status: "active"
    });

    if (!organizationMembership) {
      return res.status(403).json({
        message: "Vous n'êtes pas membre actif de cette organisation."
      });
    }

    // 5. Vérifier que l'utilisateur appartient au salon
    const conversationMembership = await ConversationMember.findOne({
      conversationId,
      userId: req.userId,
      status: "active"
    });

    if (!conversationMembership) {
      return res.status(403).json({
        message: "Vous n'avez pas accès à ce salon."
      });
    }

    // 6. Récupérer les participants actifs
    const members = await ConversationMember.find({
      conversationId,
      status: "active"
    })
      .populate({
        path: "userId",
        select: "name email avatar isActive"
      })
      .sort({ joinedAt: 1 });

    // 7. Écarter les références utilisateur inexistantes ou inactives
    const participants = members
      .filter(member => member.userId && member.userId.isActive)
      .map(member => ({
        membershipId: member._id,
        userId: member.userId._id,
        name: member.userId.name,
        email: member.userId.email,
        avatar: member.userId.avatar,
        role: member.role,
        joinedAt: member.joinedAt
      }));

    return res.status(200).json({
      message: "Liste des participants récupérée avec succès.",
      totalParticipants: participants.length,
      participants
    });

  } catch (error) {
    console.error("Erreur récupération participants :", error);

    return res.status(500).json({
      message: "Erreur serveur lors de la récupération des participants."
    });
  }
});

// =====================================================
// 6. REJOINDRE UN SALON
// POST /api/conversations/:conversationId/join
// =====================================================

router.post(
  "/:conversationId/join",
  authMiddleware,
  async (req, res) => {
    try {
      const { conversationId } = req.params;

      if (!isValidId(conversationId)) {
        return res.status(400).json({
          message: "Identifiant du salon invalide."
        });
      }

      const conversation = await Conversation.findOne({
        _id: conversationId,
        scope: { $in: ["organization", "group"] },
        isActive: true
      });

      if (!conversation) {
        return res.status(404).json({
          message: "Salon introuvable ou inactif."
        });
      }

      // Vérifier que l'entreprise est toujours active
      const organization = await getActiveOrganization(
        conversation.organizationId
      );

      if (!organization) {
        return res.status(404).json({
          message: "L'entreprise associée à ce salon est inactive."
        });
      }

      // Vérifier l'appartenance à l'entreprise
      const organizationMembership = await checkOrganizationMembership(
        conversation.organizationId,
        req.userId
      );

      if (!organizationMembership) {
        return res.status(403).json({
          message: "Vous ne pouvez pas rejoindre ce salon."
        });
      }

      const existingMembership = await ConversationMember.findOne({
        conversationId,
        userId: req.userId
      });

      if (existingMembership?.status === "active") {
        return res.status(409).json({
          message: "Vous êtes déjà membre de ce salon."
        });
      }

      if (existingMembership?.status === "pending") {
        return res.status(409).json({
          message: "Votre demande d'adhésion est déjà en attente."
        });
      }

      if (existingMembership?.status === "removed") {
        return res.status(403).json({
          message: "Vous avez été retiré de ce salon. Contactez son administrateur."
        });
      }

      const newStatus =
        conversation.accessMode === "approval" ? "pending" : "active";

      let membership;

      if (existingMembership) {
        // Réactiver une ancienne adhésion après un départ volontaire
        // ou permettre une nouvelle demande après un refus.
        existingMembership.status = newStatus;
        existingMembership.joinedAt =
          newStatus === "active" ? new Date() : null;

        membership = await existingMembership.save();

      } else {
        membership = await ConversationMember.create({
          conversationId,
          userId: req.userId,
          role: "member",
          status: newStatus,
          joinedAt: newStatus === "active" ? new Date() : null
        });
      }


    /* ==========================================
      NOTIFIER LES ADMINISTRATEURS DU SALON
    ========================================== */

    if (newStatus === "pending") {
      try {
        const io = req.app.get("io");

        if (io) {
          // Récupérer les administrateurs de l'organisation
          const organizationAdmins = await OrganizationMember.find({
            organizationId: conversation.organizationId,
            role: "admin",
            status: "active"
          }).select("userId");

          // Récupérer les administrateurs du salon
          const conversationAdmins = await ConversationMember.find({
            conversationId,
            role: "admin",
            status: "active"
          }).select("userId");

          // Regrouper les destinataires sans doublons
          const adminIds = [
            ...new Set([
              ...organizationAdmins.map((item) => String(item.userId)),
              ...conversationAdmins.map((item) => String(item.userId))
            ])
          ];

          // Récupérer les informations du demandeur
          const requester = await User.findById(req.userId)
            .select("_id name email avatar");

          // Envoyer la notification
          for (const adminId of adminIds) {
            io.to(`user:${adminId}`).emit(
              "conversation:request:new",
              {
                organizationId: String(conversation.organizationId),
                organizationName: organization.name,
                conversationId: String(conversationId),
                conversationTitle: conversation.title,
                requestId: String(membership._id),
                requester: requester
                  ? {
                      _id: requester._id,
                      name: requester.name,
                      email: requester.email,
                      avatar: requester.avatar
                    }
                  : null
              }
            );
          }
        }
      } catch (notificationError) {
        console.error(
          "Erreur notification demande salon :",
          notificationError
        );
      }
    }
    
      return res.status(200).json({
        message:
          newStatus === "active"
            ? "Vous avez rejoint le salon avec succès."
            : "Votre demande d'adhésion a été envoyée.",
        membership
      });

    } catch (error) {
      console.error("Erreur adhésion au salon :", error);

      if (isDuplicateError(error)) {
        return res.status(409).json({
          message: "Une adhésion existe déjà pour ce salon."
        });
      }

      return res.status(500).json({
        message: "Impossible de rejoindre le salon."
      });
    }
  }
);

// =====================================================
// 7. QUITTER UN SALON
// DELETE /api/conversations/:conversationId/leave
// =====================================================

router.delete(
  "/:conversationId/leave",
  authMiddleware,
  async (req, res) => {
    try {
      const { conversationId } = req.params;

      if (!isValidId(conversationId)) {
        return res.status(400).json({
          message: "Identifiant du salon invalide."
        });
      }

      const conversation = await Conversation.findOne({
        _id: conversationId,
        scope: { $in: ["organization", "group"] },
        isActive: true
      });

      if (!conversation) {
        return res.status(404).json({
          message: "Salon introuvable ou inactif."
        });
      }

      // Vérifier que l'entreprise est active
      const organization = await getActiveOrganization(
        conversation.organizationId
      );

      if (!organization) {
        return res.status(404).json({
          message: "Entreprise introuvable ou inactive."
        });
      }

      // Vérifier l'appartenance à l'entreprise
      const organizationMembership = await checkOrganizationMembership(
        conversation.organizationId,
        req.userId
      );

      if (!organizationMembership) {
        return res.status(403).json({
          message: "Vous n'avez pas accès à cette entreprise."
        });
      }

      const membership = await ConversationMember.findOne({
        conversationId,
        userId: req.userId,
        status: "active"
      });

      if (!membership) {
        return res.status(404).json({
          message: "Vous n'êtes pas membre de ce salon."
        });
      }

      // Empêcher le départ du dernier administrateur actif
      if (membership.role === "admin") {
        const adminCount = await ConversationMember.countDocuments({
          conversationId,
          role: "admin",
          status: "active"
        });

        if (adminCount <= 1) {
          return res.status(403).json({
            message: "Vous êtes le dernier administrateur. Transférez d'abord cette responsabilité."
          });
        }
      }

      membership.status = "left";
      membership.joinedAt = null;

      await membership.save();

      return res.status(200).json({
        message: "Vous avez quitté le salon avec succès."
      });

    } catch (error) {
      console.error("Erreur lors de la sortie du salon :", error);

      return res.status(500).json({
        message: "Impossible de quitter ce salon."
      });
    }
  }
);

// =====================================================
// 8 SUPPRIMER UN SALON PAR SON CRÉATEUR
// DELETE /api/conversations/:conversationId
// =====================================================

router.delete(
  "/:conversationId",
  authMiddleware,
  async (req, res) => {
    try {
      const { conversationId } = req.params;
      const currentUserId = req.userId;

      if (!isValidId(conversationId)) {
        return res.status(400).json({
          message: "Identifiant du salon invalide."
        });
      }

      // Vérifier que le salon existe et qu'il est actif
      const conversation = await Conversation.findOne({
        _id: conversationId,
        scope: { $in: ["organization", "group"] },
        isActive: true
      });

      if (!conversation) {
        return res.status(404).json({
          message: "Salon introuvable ou déjà supprimé."
        });
      }

      // Vérifier strictement l'identité du créateur
      if (String(conversation.createdBy) !== String(currentUserId)) {
        return res.status(403).json({
          message: "Seul le créateur de ce salon peut le supprimer."
        });
      }

      // Suppression logique : conserver les messages et l'historique
      conversation.isActive = false;
      await conversation.save();

      return res.status(200).json({
        message: "Salon supprimé avec succès."
      });

    } catch (error) {
      console.error("Erreur suppression salon :", error);

      return res.status(500).json({
        message: "Impossible de supprimer ce salon."
      });
    }
  }
);

module.exports = router;