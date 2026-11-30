
/*
//SOCKET TEST 
const jwt = require("jsonwebtoken");
const User = require("../Models/User");

// Initialisation des événements Socket.IO
const initializeSocket = (io) => {

  // ==========================================
  // AUTHENTIFICATION DES CONNEXIONS SOCKET
  // ==========================================

  io.use(async (socket, next) => {
    try {
      // Vérifier la configuration JWT
      if (!process.env.JWT_SECRET) {
        return next(new Error("Configuration JWT manquante."));
      }

      // Récupérer le token envoyé par React
      const token = socket.handshake.auth?.token;

      if (!token) {
        return next(new Error("Authentification requise."));
      }

      // Vérifier la validité du token
      const decoded = jwt.verify(
        token,
        process.env.JWT_SECRET
      );

      if (!decoded || !decoded.userId) {
        return next(new Error("Identité utilisateur invalide."));
      }

      // Vérifier que le compte existe et est actif
      const user = await User.findOne({
        _id: decoded.userId,
        isActive: true,
      }).select("_id name email avatar isActive");

      if (!user) {
        return next(new Error("Utilisateur introuvable ou désactivé."));
      }

      // Conserver l'identité sur la connexion Socket
      socket.user = user;
      socket.userId = user._id.toString();

      next();

    } catch (error) {
      console.error("Erreur authentification Socket.IO :", error.message);

      if (error.name === "TokenExpiredError") {
        return next(new Error("Votre session a expiré."));
      }

      return next(new Error("Jeton invalide."));
    }
  });

  // ==========================================
  // CONNEXION D'UN UTILISATEUR
  // ==========================================

  io.on("connection", (socket) => {

    console.log(
      `Utilisateur connecté à Socket.IO : ${socket.user.name} (${socket.userId})`
    );

    // Confirmation envoyée au client React
    socket.emit("connection:ready", {
      message: "Connexion Socket.IO établie.",
      user: {
        id: socket.userId,
        name: socket.user.name,
      },
    });

    // Déconnexion
    socket.on("disconnect", (reason) => {
      console.log(
        `Utilisateur déconnecté : ${socket.user.name}`,
        reason
      );
    });

  });
};

module.exports = initializeSocket;
*/

/*
//Diffusion globale
const jwt = require("jsonwebtoken");
const User = require("../Models/User");

// ==========================================
// SUIVI DES UTILISATEURS CONNECTÉS
// ==========================================

// Chaque utilisateur peut avoir plusieurs connexions.
// Exemple : plusieurs onglets ou plusieurs appareils.
//
// Structure :
// Map {
//   userId => Set(socketId)
// }

const onlineUsers = new Map();

// ==========================================
// INITIALISATION SOCKET.IO
// ==========================================

const initializeSocket = (io) => {

  // ==========================================
  // AUTHENTIFICATION JWT
  // ==========================================

  io.use(async (socket, next) => {
    try {
      if (!process.env.JWT_SECRET) {
        return next(new Error("Configuration JWT manquante."));
      }

      const token = socket.handshake.auth?.token;

      if (!token) {
        return next(new Error("Authentification requise."));
      }

      const decoded = jwt.verify(
        token,
        process.env.JWT_SECRET
      );

      if (!decoded || !decoded.userId) {
        return next(new Error("Identité utilisateur invalide."));
      }

      const user = await User.findOne({
        _id: decoded.userId,
        isActive: true,
      }).select("_id name email avatar isActive");

      if (!user) {
        return next(
          new Error("Utilisateur introuvable ou désactivé.")
        );
      }

      socket.user = user;
      socket.userId = user._id.toString();

      next();

    } catch (error) {
      console.error(
        "Erreur authentification Socket.IO :",
        error.message
      );

      if (error.name === "TokenExpiredError") {
        return next(new Error("Votre session a expiré."));
      }

      return next(new Error("Jeton invalide."));
    }
  });

  // ==========================================
  // CONNEXION UTILISATEUR
  // ==========================================

  io.on("connection", (socket) => {

    const userId = socket.userId;

    const userInfo = {
      id: userId,
      name: socket.user.name,
      avatar: socket.user.avatar || null,
    };

    console.log(
      `Connexion : ${socket.user.name} (${userId})`
    );

    // Vérifier si l'utilisateur possède déjà une connexion
    const alreadyOnline = onlineUsers.has(userId);

    // Récupérer ou créer son ensemble de connexions
    if (!onlineUsers.has(userId)) {
      onlineUsers.set(userId, new Set());
    }

    onlineUsers.get(userId).add(socket.id);

    // Construire la liste des utilisateurs en ligne
    const getOnlineUsers = () => {
      return Array.from(onlineUsers.keys()).map((id) => {
        const sockets = onlineUsers.get(id);

        return {
          id,
          socketCount: sockets.size,
        };
      });
    };

    // Envoyer l'état initial au nouvel utilisateur
    socket.emit("connection:ready", {
      message: "Connexion Socket.IO établie.",
      user: userInfo,
      onlineUsers: getOnlineUsers(),
    });

    // Informer tous les clients du nouvel état (gestion de la diffusion globale)
    io.emit("presence:update", {
      onlineUsers: getOnlineUsers(),
    });

    // Événement individuel lors de la première connexion
    if (!alreadyOnline) {
      io.emit("user:online", userInfo);
    }

    // ==========================================
    // DÉCONNEXION UTILISATEUR
    // ==========================================

    socket.on("disconnect", (reason) => {

      const userSockets = onlineUsers.get(userId);

      if (userSockets) {
        userSockets.delete(socket.id);

        // Ne déclarer l'utilisateur hors ligne
        // que s'il ne possède plus aucune connexion.
        if (userSockets.size === 0) {
          onlineUsers.delete(userId);

          io.emit("user:offline", {
            id: userId,
          });
        }
      }

      console.log(
        `Déconnexion : ${socket.user.name}`,
        reason
      );

      // Actualiser la liste globale
      io.emit("presence:update", {
        onlineUsers: getOnlineUsers(),
      });
    });

  });

};

module.exports = initializeSocket;*/

//Diffusion ciblée par organisation

const jwt = require("jsonwebtoken");
const User = require("../Models/User");
const OrganizationMember = require("../Models/OrganizationMember");

// ==========================================
// SUIVI DES UTILISATEURS CONNECTÉS
// ==========================================

// userId => Set(socketId)
const onlineUsers = new Map();

// ==========================================
// OUTILS DE PRÉSENCE
// ==========================================

// Générer le nom du salon d'une organisation
const getOrganizationRoom = (organizationId) => {
  return `organization:${organizationId}`;
};

// Récupérer les utilisateurs connectés
// appartenant aux organisations concernées.
const getOnlineUsersByOrganization = async (organizationIds) => {
  const onlineUserIds = Array.from(onlineUsers.keys());

  if (!onlineUserIds.length || !organizationIds.length) {
    return organizationIds.map((organizationId) => ({
      organizationId: organizationId.toString(),
      users: [],
    }));
  }

  const memberships = await OrganizationMember.find({
    organizationId: { $in: organizationIds },
    userId: { $in: onlineUserIds },
    status: "active",
  })
    .populate("userId", "_id name avatar")
    .select("organizationId userId");

  return organizationIds.map((organizationId) => {
    const users = memberships
      .filter(
        (membership) =>
          membership.organizationId.toString() ===
          organizationId.toString()
      )
      .filter((membership) => membership.userId)
      .map((membership) => ({
        id: membership.userId._id.toString(),
        name: membership.userId.name,
        avatar: membership.userId.avatar || null,
      }));

    return {
      organizationId: organizationId.toString(),
      users,
    };
  });
};

// ==========================================
// DIFFUSION DE LA PRÉSENCE PAR ORGANISATION
// ==========================================

const broadcastPresence = async (io, organizationIds) => {
  const presenceByOrganization =
    await getOnlineUsersByOrganization(organizationIds);

  for (const organization of presenceByOrganization) {
    io.to(getOrganizationRoom(organization.organizationId)).emit(
      "presence:update",
      organization
    );
  }
};

// ==========================================
// INITIALISATION SOCKET.IO
// ==========================================

const initializeSocket = (io) => {

  // ==========================================
  // AUTHENTIFICATION JWT
  // ==========================================

  io.use(async (socket, next) => {
    try {
      if (!process.env.JWT_SECRET) {
        return next(new Error("Configuration JWT manquante."));
      }

      const token = socket.handshake.auth?.token;

      if (!token) {
        return next(new Error("Authentification requise."));
      }

      const decoded = jwt.verify(
        token,
        process.env.JWT_SECRET
      );

      if (!decoded || !decoded.userId) {
        return next(new Error("Identité utilisateur invalide."));
      }

      const user = await User.findOne({
        _id: decoded.userId,
        isActive: true,
      }).select("_id name email avatar isActive");

      if (!user) {
        return next(
          new Error("Utilisateur introuvable ou désactivé.")
        );
      }

      socket.user = user;
      socket.userId = user._id.toString();

      next();

    } catch (error) {
      console.error(
        "Erreur authentification Socket.IO :",
        error.message
      );

      if (error.name === "TokenExpiredError") {
        return next(new Error("Votre session a expiré."));
      }

      return next(new Error("Jeton invalide."));
    }
  });

  // ==========================================
  // CONNEXION UTILISATEUR
  // ==========================================

  io.on("connection", async (socket) => {
    try {
      const userId = socket.userId;

      const userInfo = {
        id: userId,
        name: socket.user.name,
        avatar: socket.user.avatar || null,
      };

      console.log(
        `Connexion : ${socket.user.name} (${userId})`
      );

      // ==========================================
      // RÉCUPÉRER LES ORGANISATIONS ACTIVES
      // ==========================================

      const memberships = await OrganizationMember.find({
        userId,
        status: "active",
      }).select("organizationId");

      const organizationIds = [
        ...new Set(
          memberships.map((membership) =>
            membership.organizationId.toString()
          )
        ),
      ];

      // Conserver les organisations de cette connexion
      socket.organizationIds = organizationIds;

      // ==========================================
      // REJOINDRE LES SALONS AUTORISÉS
      // ==========================================

      for (const organizationId of organizationIds) {
        await socket.join(
          getOrganizationRoom(organizationId)
        );
      }

      // ==========================================
      // ENREGISTRER LA CONNEXION
      // ==========================================

      const alreadyOnline = onlineUsers.has(userId);

      if (!onlineUsers.has(userId)) {
        onlineUsers.set(userId, new Set());
      }

      onlineUsers.get(userId).add(socket.id);

      // ==========================================
      // PRÉSENCE INITIALE
      // ==========================================

      const onlineUsersByOrganization =
        await getOnlineUsersByOrganization(organizationIds);

      socket.emit("connection:ready", {
        message: "Connexion Socket.IO établie.",
        user: userInfo,
        onlineUsersByOrganization,
      });

      // ==========================================
      // INFORMER LES AUTRES MEMBRES
      // ==========================================

      if (!alreadyOnline) {
        for (const organizationId of organizationIds) {
          socket.to(
            getOrganizationRoom(organizationId)
          ).emit("user:online", {
            ...userInfo,
            organizationId,
          });
        }
      }

      // Actualiser la présence dans les organisations
      await broadcastPresence(io, organizationIds);

      // ==========================================
      // DEMANDE DE MISE À JOUR DE LA PRÉSENCE
      // ==========================================

      socket.on("presence:request", async () => {
        try {
          const currentOnlineUsers =
            await getOnlineUsersByOrganization(
              socket.organizationIds || []
            );

          socket.emit("connection:ready", {
            message: "État de présence actualisé.",
            user: userInfo,
            onlineUsersByOrganization: currentOnlineUsers,
          });

        } catch (error) {
          console.error(
            "Erreur lors de la récupération de la présence :",
            error.message
          );
        }
      });

      // ==========================================
      // DÉCONNEXION UTILISATEUR
      // ==========================================

      socket.on("disconnect", async (reason) => {
        try {
          const userSockets = onlineUsers.get(userId);

          if (userSockets) {
            userSockets.delete(socket.id);

            // L'utilisateur reste en ligne s'il possède
            // encore une autre connexion active.
            if (userSockets.size === 0) {
              onlineUsers.delete(userId);

              for (const organizationId of socket.organizationIds || []) {
                io.to(
                  getOrganizationRoom(organizationId)
                ).emit("user:offline", {
                  id: userId,
                  organizationId,
                });
              }
            }
          }

          console.log(
            `Déconnexion : ${socket.user.name}`,
            reason
          );

          // Actualiser uniquement les organisations concernées
          await broadcastPresence(
            io,
            socket.organizationIds || []
          );

        } catch (error) {
          console.error(
            "Erreur lors de la déconnexion :",
            error.message
          );
        }
      });

    } catch (error) {
      console.error(
        "Erreur lors de la connexion Socket.IO :",
        error
      );

      socket.disconnect(true);
    }
  });
};

module.exports = initializeSocket;


/*Cette première version utilise une Map en mémoire. Elle fonctionne avec un seul processus Node.js. 
Si nous déployons plus tard GoChat sur plusieurs serveurs, 
nous utiliserons notamment Redis pour synchroniser la présence entre les instances.*/