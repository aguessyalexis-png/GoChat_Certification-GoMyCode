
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
