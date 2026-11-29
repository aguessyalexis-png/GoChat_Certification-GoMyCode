
const jwt = require("jsonwebtoken");
const User = require("../Models/User");

// Middleware de vérification et d'identification de l'utilisateur
const authMiddleware = async (req, res, next) => {
  // 1. Vérifier la configuration JWT
  if (!process.env.JWT_SECRET) {
    console.error("JWT_SECRET non configuré.");

    return res.status(500).json({
      message: "Erreur de configuration du serveur."
    });
  }

  // 2. Vérifier la présence de l'en-tête Authorization
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({
      message: "Authentification requise."
    });
  }

  // 3. Extraire le token
  const token = authHeader.slice(7).trim();

  if (!token) {
    return res.status(401).json({
      message: "Jeton manquant."
    });
  }

  let decoded;

  // 4. Vérifier la signature et l'expiration du JWT
  try {
    decoded = jwt.verify(token, process.env.JWT_SECRET);

    // Vérifier que le contenu du JWT est exploitable
    if (
      !decoded ||
      typeof decoded !== "object" ||
      !decoded.userId
    ) {
      return res.status(401).json({
        message: "Identité utilisateur invalide."
      });
    }

  } catch (error) {
    if (error.name === "TokenExpiredError") {
      return res.status(401).json({
        message: "Votre session a expiré. Veuillez vous reconnecter."
      });
    }

    return res.status(401).json({
      message: "Jeton invalide."
    });
  }

  // 5. Vérifier que le compte existe toujours et est actif
  try {
    const user = await User.findOne({
      _id: decoded.userId,
      isActive: true
    }).select("_id name email isActive");

    if (!user) {
      return res.status(401).json({
        message: "Compte utilisateur introuvable ou désactivé."
      });
    }

    // 6. Transmettre l'identité aux routes suivantes
    req.userId = user._id.toString();
    req.user = user;

    // 7. Autoriser l'exécution de la route suivante
    next();

  } catch (error) {
    console.error("Erreur middleware authentification :", error);

    return res.status(500).json({
      message: "Erreur lors de la vérification du compte."
    });
  }
};

module.exports = authMiddleware;
