// Gestion des routes d'authentification GoChat (connexion, inscription avec une vérification otp)

const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const crypto = require("crypto");

const User = require("../Models/User");
const Otp = require("../Models/Otp");
const sendEmail = require("../../client-chatapp/src/Services/emailService");

const router = express.Router();

// Hachage du code OTP
const hashOtp = (otp) =>
  crypto.createHash("sha256").update(otp).digest("hex");


// ==================================================
// ROUTE 1 : INSCRIPTION ET ENVOI DU CODE OTP
// POST /register
// ==================================================

router.post("/register", async (req, res) => {
  try {
    const { name, password, avatar, phone } = req.body;
    const email = req.body.email?.trim().toLowerCase();

    // Vérification des champs obligatoires
    if (!name?.trim() || !email || !password) {
      return res.status(400).json({
        message: "Le nom, l'email et le mot de passe sont obligatoires."
      });
    }

    // Vérifier si l'adresse email existe déjà
    let user = await User.findOne({ email });

    if (user && user.isVerified) {
      return res.status(409).json({
        message: "Cette adresse email est déjà utilisée."
      });
    }

    // Si le compte provisoire a dépassé les 24 heures,
    // on le supprime avant de permettre une nouvelle inscription.
    if (
      user &&
      user.verificationExpiresAt &&
      user.verificationExpiresAt <= new Date()
    ) {
      await User.deleteOne({ _id: user._id });
      await Otp.deleteMany({ email });
      user = null;
    }

    // Hachage du mot de passe
    const passwordHash = await bcrypt.hash(password, 10);

    // Génération d'un OTP sécurisé à 6 chiffres
    const otpCode = crypto.randomInt(100000, 1000000).toString();

    // Date d'expiration du compte : 24 heures
    const accountExpiration = new Date(
      Date.now() + 24 * 60 * 60 * 1000
    );

    // Création ou mise à jour du compte provisoire
    if (user) {
      user.name = name.trim();
      user.passwordHash = passwordHash;
      user.avatar = avatar ?? user.avatar;
      user.phone = phone ?? user.phone;
      user.isActive = true;

      // On conserve la date limite initiale des 24 heures.
      if (!user.verificationExpiresAt) {
        user.verificationExpiresAt = accountExpiration;
      }

      await user.save();

    } else {
      user = await User.create({
        name: name.trim(),
        email,
        passwordHash,
        avatar,
        phone,
        isActive: true,
        isVerified: false,
        verificationExpiresAt: accountExpiration
      });
    }

    // Supprimer les anciens codes OTP
    await Otp.deleteMany({ email });

    // Enregistrer le nouveau code haché
    await Otp.create({
      email,
      otpHash: hashOtp(otpCode),
      attempts: 0,
      purpose: "email-verification",
      expiresAt: new Date(Date.now() + 10 * 60 * 1000)
    });

    // Envoyer le code par email
    try {
      await sendEmail({
        to: email,
        subject: "Vérification de votre compte GoChat",
        text: `Bonjour ${name.trim()},

Bienvenue sur GoChat !

Votre code de vérification est : ${otpCode}

Ce code est valable pendant 10 minutes.

Votre compte doit être activé dans les 24 heures suivant votre inscription.

L'équipe GoChat`
      });

    } catch (emailError) {
      // Le compte provisoire reste disponible pour une nouvelle tentative.
      await Otp.deleteMany({ email });

      throw emailError;
    }

    return res.status(200).json({
      message: "Un code de vérification a été envoyé à votre adresse email."
    });

  } catch (error) {
    console.error("Erreur inscription :", error);

    return res.status(500).json({
      message: "Erreur lors de l'inscription ou de l'envoi du code."
    });
  }
});


// ==================================================
// ROUTE 2 : VÉRIFICATION DU CODE OTP
// POST /verify-otp
// ==================================================

router.post("/verify-otp", async (req, res) => {
  try {
    const email = req.body.email?.trim().toLowerCase();
    const code = req.body.code?.trim();

    // Vérification des données
    if (!email || !code || !/^\d{6}$/.test(code)) {
      return res.status(400).json({
        message: "Adresse email ou code invalide."
      });
    }

    // Rechercher le compte
    const user = await User.findOne({ email });

    if (!user) {
      return res.status(404).json({
        message: "Compte introuvable."
      });
    }

    if (user.isVerified) {
      return res.status(400).json({
        message: "Ce compte est déjà vérifié."
      });
    }

    // Vérifier la limite de 24 heures
    if (
      !user.verificationExpiresAt ||
      user.verificationExpiresAt <= new Date()
    ) {
      await User.deleteOne({ _id: user._id });
      await Otp.deleteMany({ email });

      return res.status(400).json({
        message: "Votre délai d'inscription est expiré. Veuillez vous réinscrire."
      });
    }

    // Rechercher le code OTP
    const otpRecord = await Otp.findOne({
      email,
      purpose: "email-verification" //un code destiné à la récupération du mot de passe ne pourra pas activer un compte
    });

    if (!otpRecord || otpRecord.expiresAt <= new Date()) {
      return res.status(400).json({
        message: "Code invalide ou expiré."
      });
    }

    // Limiter le nombre de tentatives à 5
    if (otpRecord.attempts >= 5) {
      await Otp.deleteOne({ _id: otpRecord._id });

      return res.status(429).json({
        message: "Trop de tentatives. Demandez un nouveau code."
      });
    }

    // Comparaison sécurisée des empreintes
    const submittedHash = hashOtp(code);

    const storedBuffer = Buffer.from(otpRecord.otpHash, "hex");
    const submittedBuffer = Buffer.from(submittedHash, "hex");

    const isMatch =
      storedBuffer.length === submittedBuffer.length &&
      crypto.timingSafeEqual(storedBuffer, submittedBuffer);

    if (!isMatch) {
      otpRecord.attempts += 1;
      await otpRecord.save();

      return res.status(400).json({
        message: "Code incorrect."
      });
    }

    // Activer le compte
    user.isVerified = true;

    // Annuler l'expiration TTL du compte
    user.verificationExpiresAt = null;

    await user.save();

    // Supprimer le code OTP utilisé
    await Otp.deleteOne({ _id: otpRecord._id });

    return res.status(200).json({
      message: "Votre compte GoChat est maintenant activé."
    });

  } catch (error) {
    console.error("Erreur vérification OTP :", error);

    return res.status(500).json({
      message: "Erreur lors de la vérification."
    });
  }
});


// ==================================================
// ROUTE 3 : CONNEXION
// POST /login
// ==================================================

router.post("/login", async (req, res) => {
  try {
    const email = req.body.email?.trim().toLowerCase();
    const { password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        message: "L'email et le mot de passe sont obligatoires."
      });
    }

    const user = await User.findOne({ email });

    if (!user || !user.isActive) {
      return res.status(401).json({
        message: "Identifiants incorrects."
      });
    }

    // Empêcher la connexion avant la vérification de l'email
    if (!user.isVerified) {
      return res.status(403).json({
        message: "Veuillez vérifier votre adresse email avant de vous connecter."
      });
    }

    // Vérifier le mot de passe
    const isMatch = await bcrypt.compare(
      password,
      user.passwordHash
    );

    if (!isMatch) {
      return res.status(401).json({
        message: "Identifiants incorrects."
      });
    }

    // Génération du JWT
    const token = jwt.sign(
      { userId: user._id },
      process.env.JWT_SECRET,
      {
        expiresIn: process.env.JWT_EXPIRES_IN || "1d"
      }
    );

    return res.status(200).json({
      message: "Connexion réussie.",
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        avatar: user.avatar
      }
    });

  } catch (error) {
    console.error("Erreur connexion :", error);

    return res.status(500).json({
      message: "Erreur lors de la connexion."
    });
  }
});


// ==================================================
// ROUTE 4 : DEMANDE DE RÉINITIALISATION
// POST /forgot-password
// ==================================================

router.post("/forgot-password", async (req, res) => {
  try {
    const email = req.body.email?.trim().toLowerCase();

    if (!email) {
      return res.status(400).json({
        message: "Veuillez saisir votre adresse email."
      });
    }

    // Rechercher un compte actif et vérifié
    const user = await User.findOne({
      email,
      isActive: true,
      isVerified: true
    });

    // Ne pas révéler si l'adresse existe dans GoChat
    if (!user) {
      return res.status(200).json({
        message: "Si cette adresse correspond à un compte actif, un code de réinitialisation sera envoyé."
      });
    }

    // Générer un OTP à six chiffres
    const otpCode = crypto.randomInt(100000, 1000000).toString();

    // Supprimer les anciens OTP de réinitialisation
    await Otp.deleteMany({
      email,
      purpose: "password-reset"
    });

    // Enregistrer le nouvel OTP
    await Otp.create({
      email,
      otpHash: hashOtp(otpCode),
      purpose: "password-reset",
      attempts: 0,
      expiresAt: new Date(Date.now() + 10 * 60 * 1000)
    });

    // Envoyer le code
    try {
      await sendEmail({
        to: email,
        subject: "Réinitialisation de votre mot de passe GoChat",
        text: `Bonjour ${user.name},

Vous avez demandé la réinitialisation de votre mot de passe GoChat.

Votre code de vérification est : ${otpCode}

Ce code est valable pendant 10 minutes.

Si vous n'êtes pas à l'origine de cette demande, ignorez cet email.

L'équipe GoChat`
      });
    } catch (emailError) {
      await Otp.deleteMany({
        email,
        purpose: "password-reset"
      });

      throw emailError;
    }

    return res.status(200).json({
      message: "Si cette adresse correspond à un compte actif, un code de réinitialisation sera envoyé."
    });

  } catch (error) {
    console.error("Erreur demande réinitialisation :", error);

    return res.status(500).json({
      message: "Une erreur est survenue lors de la demande de réinitialisation."
    });
  }
});


// ==================================================
// ROUTE 5 : VÉRIFICATION OTP DE RÉINITIALISATION
// POST /verify-reset-otp
// ==================================================

router.post("/verify-reset-otp", async (req, res) => {
  try {
    const email = req.body.email?.trim().toLowerCase();
    const code = req.body.code?.trim();

    if (!email || !code || !/^\d{6}$/.test(code)) {
      return res.status(400).json({
        message: "Adresse email ou code invalide."
      });
    }

    // Vérifier le compte
    const user = await User.findOne({
      email,
      isActive: true,
      isVerified: true
    });

    if (!user) {
      return res.status(400).json({
        message: "Code invalide ou expiré."
      });
    }

    // Rechercher exclusivement un OTP de réinitialisation
    const otpRecord = await Otp.findOne({
      email,
      purpose: "password-reset"
    });

    if (!otpRecord || otpRecord.expiresAt <= new Date()) {
      return res.status(400).json({
        message: "Code invalide ou expiré."
      });
    }

    // Limiter les tentatives
    if (otpRecord.attempts >= 5) {
      await Otp.deleteOne({
        _id: otpRecord._id
      });

      return res.status(429).json({
        message: "Trop de tentatives. Demandez un nouveau code."
      });
    }

    // Comparer les empreintes
    const submittedHash = hashOtp(code);

    const storedBuffer = Buffer.from(otpRecord.otpHash, "hex");
    const submittedBuffer = Buffer.from(submittedHash, "hex");

    const isMatch =
      storedBuffer.length === submittedBuffer.length &&
      crypto.timingSafeEqual(storedBuffer, submittedBuffer);

    if (!isMatch) {
      otpRecord.attempts += 1;
      await otpRecord.save();

      return res.status(400).json({
        message: "Code incorrect."
      });
    }

    // Générer un jeton temporaire de réinitialisation
    const resetToken = crypto.randomBytes(32).toString("hex");

    // Conserver uniquement son empreinte
    user.resetPasswordTokenHash = crypto
      .createHash("sha256")
      .update(resetToken)
      .digest("hex");

    // Autorisation valable 10 minutes
    user.resetPasswordExpiresAt = new Date(
      Date.now() + 10 * 60 * 1000
    );

    await user.save();

    // Supprimer l'OTP utilisé
    await Otp.deleteOne({
      _id: otpRecord._id
    });

    return res.status(200).json({
      message: "Code vérifié avec succès.",
      resetToken
    });

  } catch (error) {
    console.error("Erreur vérification OTP réinitialisation :", error);

    return res.status(500).json({
      message: "Erreur lors de la vérification du code."
    });
  }
});


// ==================================================
// ROUTE 6 : ENREGISTREMENT DU NOUVEAU MOT DE PASSE
// POST /reset-password
// ==================================================

router.post("/reset-password", async (req, res) => {
  try {
    const email = req.body.email?.trim().toLowerCase();

    const {
      resetToken,
      newPassword,
      confirmPassword
    } = req.body;

    // Vérification des champs
    if (!email || !resetToken || !newPassword || !confirmPassword) {
      return res.status(400).json({
        message: "Tous les champs sont obligatoires."
      });
    }

    // Vérification du mot de passe
    if (newPassword.length < 8) {
      return res.status(400).json({
        message: "Le mot de passe doit contenir au moins 8 caractères."
      });
    }

    if (newPassword !== confirmPassword) {
      return res.status(400).json({
        message: "Les deux mots de passe ne correspondent pas."
      });
    }

    // Rechercher le compte
    const user = await User.findOne({
      email,
      isActive: true,
      isVerified: true
    });

    if (!user || !user.resetPasswordTokenHash) {
      return res.status(400).json({
        message: "Autorisation invalide ou expirée."
      });
    }

    // Vérifier l'expiration de l'autorisation
    if (
      !user.resetPasswordExpiresAt ||
      user.resetPasswordExpiresAt <= new Date()
    ) {
      user.resetPasswordTokenHash = null;
      user.resetPasswordExpiresAt = null;

      await user.save();

      return res.status(400).json({
        message: "Votre autorisation a expiré. Recommencez la procédure."
      });
    }

    // Comparer le jeton fourni à son empreinte stockée
    const submittedHash = crypto
      .createHash("sha256")
      .update(resetToken)
      .digest("hex");

    const storedBuffer = Buffer.from(
      user.resetPasswordTokenHash,
      "hex"
    );

    const submittedBuffer = Buffer.from(submittedHash, "hex");

    const isMatch =
      storedBuffer.length === submittedBuffer.length &&
      crypto.timingSafeEqual(storedBuffer, submittedBuffer);

    if (!isMatch) {
      return res.status(400).json({
        message: "Autorisation invalide ou expirée."
      });
    }

    // Hacher le nouveau mot de passe
    user.passwordHash = await bcrypt.hash(newPassword, 10);

    // Invalider immédiatement le jeton
    user.resetPasswordTokenHash = null;
    user.resetPasswordExpiresAt = null;

    await user.save();

    return res.status(200).json({
      message: "Votre mot de passe a été réinitialisé avec succès."
    });

  } catch (error) {
    console.error("Erreur réinitialisation mot de passe :", error);

    return res.status(500).json({
      message: "Erreur lors de la réinitialisation du mot de passe."
    });
  }
});

module.exports = router;
