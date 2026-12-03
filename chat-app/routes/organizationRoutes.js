
const express = require("express");
const mongoose = require("mongoose");
const crypto = require("crypto");

const User = require("../Models/User");
const Organization = require("../Models/Organization");
const OrganizationMember = require("../Models/OrganizationMember");
const authMiddleware = require("../middleware/authMiddleware");

const router = express.Router();

// =====================================================
// FONCTIONS UTILITAIRES
// =====================================================

// Vérifier la validité d'un identifiant MongoDB
const isValidId = (id) => mongoose.Types.ObjectId.isValid(id);

// Générer un code unique pour chaque entreprise
const generateOrganizationCode = () => {
  return `ADA-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;
};

// Vérifier que l'organisation est active et que
// l'utilisateur connecté en est un administrateur actif.
const checkOrganizationAdmin = async (organizationId, userId) => {
  const organization = await Organization.findOne({
    _id: organizationId,
    isActive: true
  }).select("_id");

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

// Gérer les erreurs de doublons MongoDB
const isDuplicateError = (error) => error.code === 11000;

// =====================================================
// 1. CRÉER UNE ENTREPRISE
// POST /api/organizations
// =====================================================

router.post("/", authMiddleware, async (req, res) => {
  let organization;

  try {
    const { name, description, logo } = req.body;

    if (typeof name !== "string" || !name.trim()) {
      return res.status(400).json({
        message: "Le nom de l'entreprise est obligatoire."
      });
    }

    // Générer un code unique
    let code;
    let codeExists = true;

    while (codeExists) {
      code = generateOrganizationCode();
      codeExists = await Organization.exists({ code });
    }

    // Créer l'entreprise
    organization = await Organization.create({
      name: name.trim(),
      code,
      description:
        typeof description === "string" ? description.trim() : "",
      logo: logo || null,
      createdBy: req.userId,
      isActive: true
    });

    try {
      // Ajouter automatiquement le créateur comme administrateur
      await OrganizationMember.create({
        organizationId: organization._id,
        userId: req.userId,
        role: "admin",
        status: "active",
        joinedAt: new Date()
      });

    } catch (membershipError) {
      // Supprimer l'entreprise si l'adhésion admin échoue
      await Organization.deleteOne({
        _id: organization._id
      });

      throw membershipError;
    }

    return res.status(201).json({
      message: "Entreprise créée avec succès.",
      organization
    });

  } catch (error) {
    console.error("Erreur création entreprise :", error);

    if (isDuplicateError(error)) {
      return res.status(409).json({
        message: "Un conflit de données est survenu. Réessayez."
      });
    }

    return res.status(500).json({
      message: "Erreur lors de la création de l'entreprise."
    });
  }
});

// =====================================================
// 2. RÉCUPÉRER LES ENTREPRISES DE L'UTILISATEUR
// GET /api/organizations/mine
// =====================================================

// Récupérer les organisations de l'utilisateur connecté
router.get("/mine", authMiddleware, async (req, res) => {
  try {
    const memberships = await OrganizationMember.find({
      userId: req.userId,
      status: { $in: ["active", "pending"] }
    })
      .populate("organizationId")
      .sort({ requestedAt: -1 });

    return res.status(200).json({
      total: memberships.length,
      organizations: memberships
    });

  } catch (error) {
    console.error("Erreur récupération organisations :", error);

    return res.status(500).json({
      message: "Erreur lors de la récupération des organisations."
    });
  }
});


// =====================================================
// 3. RECHERCHER UNE ENTREPRISE PAR NOM OU PAR CODE
// GET /api/organizations/search?query=...
// =====================================================

// La recherche ne donne aucun droit d'accès à l'entreprise.

router.get("/search", authMiddleware, async (req, res) => {
  try {
    const query = req.query.query?.trim();

    if (!query || query.length < 2) {
      return res.status(400).json({
        message: "Saisissez au moins deux caractères."
      });
    }

    // Sécuriser la recherche par expression régulière
    const safeQuery = query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

    const organizations = await Organization.find({
      isActive: true,
      $or: [
        { name: { $regex: safeQuery, $options: "i" } },
        { code: { $regex: safeQuery, $options: "i" } }
      ]
    })
      .select("name code description logo")
      .limit(10);

    // Récupérer le statut d'adhésion de l'utilisateur
    const results = await Promise.all(
      organizations.map(async (organization) => {
        const membership = await OrganizationMember.findOne({
          organizationId: organization._id,
          userId: req.userId
        }).select("status");

        return {
          ...organization.toObject(),
          membershipStatus: membership?.status || null
        };
      })
    );

    return res.status(200).json({
      organizations: results
    });

  } catch (error) {
    console.error("Erreur recherche entreprise :", error);

    return res.status(500).json({
      message: "Erreur lors de la recherche des entreprises."
    });
  }
});

// =====================================================
// 4. DEMANDER À REJOINDRE UNE ENTREPRISE
// POST /api/organizations/:organizationId/request
// =====================================================

router.post(
  "/:organizationId/request",
  authMiddleware,
  async (req, res) => {
    try {
      const { organizationId } = req.params;

      if (!isValidId(organizationId)) {
        return res.status(400).json({
          message: "Identifiant d'entreprise invalide."
        });
      }

      const organization = await Organization.findOne({
        _id: organizationId,
        isActive: true
      });

      if (!organization) {
        return res.status(404).json({
          message: "Entreprise introuvable ou inactive."
        });
      }

      const existingMembership = await OrganizationMember.findOne({
        organizationId,
        userId: req.userId
      });

      if (existingMembership?.status === "active") {
        return res.status(409).json({
          message: "Vous appartenez déjà à cette entreprise."
        });
      }

      if (existingMembership?.status === "pending") {
        return res.status(409).json({
          message: "Votre demande est déjà en attente."
        });
      }

      let membership;

      if (existingMembership) {
        // Réutiliser une ancienne adhésion refusée ou retirée
        existingMembership.status = "pending";
        existingMembership.role = "member";
        existingMembership.requestedAt = new Date();
        existingMembership.reviewedAt = null;
        existingMembership.reviewedBy = null;
        existingMembership.joinedAt = null;

        membership = await existingMembership.save();

      } else {
        membership = await OrganizationMember.create({
          organizationId,
          userId: req.userId,
          role: "member",
          status: "pending",
          requestedAt: new Date()
        });
      }

      return res.status(201).json({
        message: "Votre demande a été envoyée à l'administrateur.",
        membership
      });


    // ==========================================
    // NOTIFIER LES ADMINISTRATEURS
    // ==========================================

    try {
      const io = req.app.get("io");

      if (io) {
        // Récupérer les administrateurs actifs
        const admins = await OrganizationMember.find({
          organizationId,
          role: "admin",
          status: "active"
        }).select("userId");

        // Récupérer les informations du demandeur
        const requester = await User.findById(req.userId)
          .select("_id name email avatar");

        // Éviter les doublons de destinataires
        const adminIds = [
          ...new Set(admins.map((admin) => String(admin.userId)))
        ];

        // Envoyer une notification à chaque administrateur
        for (const adminId of adminIds) {
          io.to(`user:${adminId}`).emit(
            "organization:request:new",
            {
              organizationId: String(organizationId),
              organizationName: organization.name,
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
        "Erreur notification demande organisation :",
        notificationError
      );
    }

    } catch (error) {
      console.error("Erreur demande adhésion :", error);

      if (isDuplicateError(error)) {
        return res.status(409).json({
          message: "Une demande existe déjà pour cette entreprise."
        });
      }

      return res.status(500).json({
        message: "Impossible d'envoyer votre demande."
      });
    }
  }
);

// =====================================================
// 5. CONSULTER LES DEMANDES D'ADHÉSION
// GET /api/organizations/:organizationId/requests
// =====================================================

router.get(
  "/:organizationId/requests",
  authMiddleware,
  async (req, res) => {
    try {
      const { organizationId } = req.params;

      if (!isValidId(organizationId)) {
        return res.status(400).json({
          message: "Identifiant d'entreprise invalide."
        });
      }

      // Vérifier l'existence de l'organisation, son activité
      // et les droits administrateur de l'utilisateur
      const admin = await checkOrganizationAdmin(
        organizationId,
        req.userId
      );

      if (!admin) {
        return res.status(403).json({
          message: "Accès refusé : administrateur actif requis."
        });
      }

      const requests = await OrganizationMember.find({
        organizationId,
        status: "pending"
      })
        .populate("userId", "name email avatar")
        .sort({ requestedAt: 1 });

      return res.status(200).json({
        requests
      });

    } catch (error) {
      console.error("Erreur récupération demandes :", error);

      return res.status(500).json({
        message: "Impossible de récupérer les demandes."
      });
    }
  }
);

// =====================================================
// 6. ACCEPTER OU REFUSER UNE DEMANDE
// PATCH /api/organizations/:organizationId/requests/:userId
// =====================================================

router.patch(
  "/:organizationId/requests/:userId",
  authMiddleware,
  async (req, res) => {
    try {
      const { organizationId, userId } = req.params;
      const { decision } = req.body;

      if (!isValidId(organizationId) || !isValidId(userId)) {
        return res.status(400).json({
          message: "Identifiant invalide."
        });
      }

      if (!["active", "rejected"].includes(decision)) {
        return res.status(400).json({
          message: "Décision invalide. Utilisez active ou rejected."
        });
      }

      // Vérifier les droits de l'administrateur
      const admin = await checkOrganizationAdmin(
        organizationId,
        req.userId
      );

      if (!admin) {
        return res.status(403).json({
          message: "Action réservée à un administrateur actif."
        });
      }

      // Seules les demandes en attente peuvent être traitées
      const membership = await OrganizationMember.findOne({
        organizationId,
        userId,
        status: "pending"
      });

      if (!membership) {
        return res.status(404).json({
          message: "Demande introuvable ou déjà traitée."
        });
      }

      membership.status = decision;
      membership.reviewedAt = new Date();
      membership.reviewedBy = req.userId;

      if (decision === "active") {
        membership.joinedAt = new Date();
      } else {
        membership.joinedAt = null;
      }

      await membership.save();

      return res.status(200).json({
        message:
          decision === "active"
            ? "Demande acceptée. L'utilisateur peut accéder à l'entreprise."
            : "Demande refusée.",
        membership
      });

    } catch (error) {
      console.error("Erreur traitement demande :", error);

      return res.status(500).json({
        message: "Impossible de traiter cette demande."
      });
    }
  }
);

// =====================================================
// 7. RECHERCHER DES UTILISATEURS POUR L'AJOUT DIRECT
// GET /api/organizations/:organizationId/search-users
// =====================================================

router.get(
  "/:organizationId/search-users",
  authMiddleware,
  async (req, res) => {
    try {
      const { organizationId } = req.params;
      const search = req.query.search?.trim();

      if (!isValidId(organizationId)) {
        return res.status(400).json({
          message: "Identifiant d'entreprise invalide."
        });
      }

      if (!search || search.length < 2) {
        return res.status(400).json({
          message: "Saisissez au moins deux caractères."
        });
      }

      // Vérifier les droits de l'administrateur
      const admin = await checkOrganizationAdmin(
        organizationId,
        req.userId
      );

      if (!admin) {
        return res.status(403).json({
          message: "Accès réservé à un administrateur actif."
        });
      }

      // Exclure uniquement les membres actifs
      const existingMembers = await OrganizationMember.find({
        organizationId,
        status: "active"
      }).select("userId");

      const excludedIds = existingMembers.map(
        (member) => member.userId
      );

      const safeSearch = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

      const users = await User.find({
        isActive: true,
        _id: { $nin: excludedIds },
        $or: [
          { name: { $regex: safeSearch, $options: "i" } },
          { email: { $regex: safeSearch, $options: "i" } }
        ]
      })
        .select("name email avatar")
        .limit(10);

      return res.status(200).json({
        users
      });

    } catch (error) {
      console.error("Erreur recherche utilisateurs :", error);

      return res.status(500).json({
        message: "Erreur lors de la recherche des utilisateurs."
      });
    }
  }
);

// =====================================================
// 8. AJOUTER DIRECTEMENT UN UTILISATEUR
// POST /api/organizations/:organizationId/members
// =====================================================

router.post(
  "/:organizationId/members",
  authMiddleware,
  async (req, res) => {
    try {
      const { organizationId } = req.params;
      const { userId } = req.body;

      if (!isValidId(organizationId) || !isValidId(userId)) {
        return res.status(400).json({
          message: "Identifiant invalide."
        });
      }

      // Vérifier les droits de l'administrateur
      const admin = await checkOrganizationAdmin(
        organizationId,
        req.userId
      );

      if (!admin) {
        return res.status(403).json({
          message: "Seul un administrateur actif peut ajouter des membres."
        });
      }

      const user = await User.findOne({
        _id: userId,
        isActive: true
      }).select("name email avatar");

      if (!user) {
        return res.status(404).json({
          message: "Utilisateur introuvable ou inactif."
        });
      }

      let membership = await OrganizationMember.findOne({
        organizationId,
        userId
      });

      if (membership?.status === "active") {
        return res.status(409).json({
          message: "Cet utilisateur appartient déjà à l'entreprise."
        });
      }

      if (membership) {
        // Réactiver une adhésion existante
        membership.status = "active";
        membership.role = "member";
        membership.joinedAt = new Date();
        membership.reviewedAt = null;
        membership.reviewedBy = null;

        await membership.save();

      } else {
        membership = await OrganizationMember.create({
          organizationId,
          userId,
          role: "member",
          status: "active",
          joinedAt: new Date()
        });
      }

      return res.status(201).json({
        message: "Utilisateur ajouté à l'entreprise avec succès.",
        membership,
        user
      });

    } catch (error) {
      console.error("Erreur ajout membre :", error);

      if (isDuplicateError(error)) {
        return res.status(409).json({
          message: "Cet utilisateur possède déjà une adhésion."
        });
      }

      return res.status(500).json({
        message: "Erreur lors de l'ajout du membre."
      });
    }
  }
);

// =====================================================
// 9. RÉCUPÉRER LES MEMBRES D'UNE ENTREPRISE
// GET /api/organizations/:organizationId/members
// =====================================================

// Seuls les membres actifs de l'entreprise peuvent
// consulter la liste des collaborateurs.

router.get(
  "/:organizationId/members",
  authMiddleware,
  async (req, res) => {
    try {
      const { organizationId } = req.params;

      if (!isValidId(organizationId)) {
        return res.status(400).json({
          message: "Identifiant d'entreprise invalide."
        });
      }

      // Vérifier que l'organisation existe et est active
      const organization = await Organization.findOne({
        _id: organizationId,
        isActive: true
      }).select("_id");

      if (!organization) {
        return res.status(404).json({
          message: "Entreprise introuvable ou inactive."
        });
      }

      // Vérifier l'adhésion active de l'utilisateur connecté
      const currentMembership = await OrganizationMember.findOne({
        organizationId,
        userId: req.userId,
        status: "active"
      });

      if (!currentMembership) {
        return res.status(403).json({
          message: "Accès non autorisé à cette entreprise."
        });
      }

      // Récupérer uniquement les membres actifs
      const members = await OrganizationMember.find({
        organizationId,
        status: "active"
      })
        .populate("userId", "name email avatar isOnline")
        .sort({ joinedAt: 1 });

      return res.status(200).json({
        members
      });

    } catch (error) {
      console.error("Erreur récupération membres :", error);

      return res.status(500).json({
        message: "Erreur lors de la récupération des membres."
      });
    }
  }
);

module.exports = router;
