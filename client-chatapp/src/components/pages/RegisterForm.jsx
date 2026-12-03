
// RegisterForm.jsx

import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import Button from "react-bootstrap/Button";
import Form from "react-bootstrap/Form";

import {
  registerUser,
  verifyOtp
} from "../../Services/authService";

import AvatarModal from "../common/avatarModal";

function RegisterForm() {
  const [showAvatars, setShowAvatars] = useState(false);
  const navigate = useNavigate();

  // Étapes du formulaire
  const [step, setStep] = useState("register");

  const [formData, setFormData] = useState({
    firstName: "",
    lastName: "",
    email: "",
    phone: "",
    avatar: "",
    password: "",
    confirmPassword: "",
  });

  const [otpCode, setOtpCode] = useState("");

  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const [validated, setValidated] = useState(false);
  const [otpValidated, setOtpValidated] = useState(false);

  // Gestion des changements dans les champs
  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  // =========================================
  // ÉTAPE 1 : INSCRIPTION
  // =========================================

  const handleSubmit = async (event) => {
    event.preventDefault();

    const form = event.currentTarget;

    if (!form.checkValidity()) {
      event.stopPropagation();
      setValidated(true);
      return;
    }

    // Vérification des mots de passe
    const passwordMatch =
      formData.password === formData.confirmPassword;

    if (!passwordMatch) {
      setError("Les deux mots de passe ne correspondent pas.");
      return;
    }

    setError("");
    setLoading(true);
    setValidated(true);

    try {
      const {
        firstName,
        lastName,
        email,
        phone,
        avatar,
        password
      } = formData;

      // Appel de l'API d'inscription
      await registerUser({
        name: `${firstName.trim()} ${lastName.trim()}`,
        email: email.trim().toLowerCase(),
        phone,
        avatar,
        password,
      });

      // Passage à l'étape de vérification
      setStep("otp");

    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  // =========================================
  // ÉTAPE 2 : VÉRIFICATION OTP
  // =========================================

  const handleOtpSubmit = async (event) => {
    event.preventDefault();

    const form = event.currentTarget;

    if (!form.checkValidity()) {
      event.stopPropagation();
      setOtpValidated(true);
      return;
    }

    setError("");
    setLoading(true);
    setOtpValidated(true);

    try {
      const email = formData.email.trim().toLowerCase();

      // Appel de l'API de vérification
      await verifyOtp({
        email,
        code: otpCode
      });

      // Activation réussie : retour à la connexion
      navigate("/", {
        state: {
          success: "Votre compte GoChat a été activé avec succès. Vous pouvez maintenant vous connecter."
        },
      });

    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  // =========================================
  // AFFICHAGE DU FORMULAIRE
  // =========================================

  return (
    <div className="auth-card">

      <div className="auth-heading">
        <div className="brand-icon">G</div>

        <h2>
          {step === "register"
            ? "Rejoignez GoChat"
            : "Vérifiez votre adresse email"}
        </h2>

        <p>
          {step === "register"
            ? "Créez votre compte pour commencer à collaborer."
            : "Saisissez le code à 6 chiffres envoyé à votre adresse email."}
        </p>
      </div>

      {error && (
        <div className="alert-message error">
          {error}
        </div>
      )}

      {/* ================================= */}
      {/* FORMULAIRE D'INSCRIPTION */}
      {/* ================================= */}

      {step === "register" && (
        <Form
          noValidate
          validated={validated}
          onSubmit={handleSubmit}
        >

          <div className="form-row">

            <Form.Group className="mb-3">
              <Form.Label>Prénom</Form.Label>

              <Form.Control
                required
                type="text"
                name="firstName"
                placeholder="Votre prénom"
                value={formData.firstName}
                onChange={handleChange}
              />

              <Form.Control.Feedback type="invalid">
                Veuillez saisir votre prénom.
              </Form.Control.Feedback>
            </Form.Group>

            <Form.Group className="mb-3">
              <Form.Label>Nom</Form.Label>

              <Form.Control
                required
                type="text"
                name="lastName"
                placeholder="Votre nom"
                value={formData.lastName}
                onChange={handleChange}
              />

              <Form.Control.Feedback type="invalid">
                Veuillez saisir votre nom.
              </Form.Control.Feedback>
            </Form.Group>

          </div>

          <Form.Group className="mb-3">
            <Form.Label>Adresse email</Form.Label>

            <Form.Control
              required
              type="email"
              name="email"
              placeholder="exemple@email.com"
              value={formData.email}
              onChange={handleChange}
            />

            <Form.Control.Feedback type="invalid">
              Veuillez saisir une adresse email valide.
            </Form.Control.Feedback>
          </Form.Group>

          <Form.Group className="mb-3">
            <Form.Label>Numéro de téléphone</Form.Label>

            <Form.Control
              required
              type="text"
              name="phone"
              placeholder="+225 0700000000"
              value={formData.phone}
              onChange={handleChange}
            />

            <Form.Control.Feedback type="invalid">
              Veuillez saisir un numéro de téléphone.
            </Form.Control.Feedback>
          </Form.Group>

          <Form.Group className="mb-3">
            <Form.Label>Photo de profil</Form.Label>

            <div className="avatar-selection">

              {formData.avatar && (
                <img
                  src={formData.avatar}
                  alt="Avatar sélectionné"
                  className="selected-avatar"
                />
              )}

              <button
                type="button"
                className="choose-avatar-link"
                onClick={() => setShowAvatars(true)}
              >
                {formData.avatar
                  ? "Changer d'avatar"
                  : "Choisir un avatar"}
              </button>

            </div>
          </Form.Group>

          <Form.Group className="mb-4">
            <Form.Label>Mot de passe</Form.Label>

            <Form.Control
              required
              minLength={8}
              type="password"
              name="password"
              placeholder="8 caractères minimum"
              value={formData.password}
              onChange={handleChange}
            />

            <Form.Control.Feedback type="invalid">
              Le mot de passe doit contenir au moins 8 caractères.
            </Form.Control.Feedback>
          </Form.Group>

          <Form.Group className="mb-4">
            <Form.Label>Confirmation du mot de passe</Form.Label>

            <Form.Control
              required
              minLength={8}
              type="password"
              name="confirmPassword"
              placeholder="Confirmez votre mot de passe"
              value={formData.confirmPassword}
              onChange={handleChange}
              isInvalid={
                formData.confirmPassword !== "" &&
                formData.password !== formData.confirmPassword
              }
            />

            <Form.Control.Feedback type="invalid">
              {formData.password !== formData.confirmPassword
                ? "Les deux mots de passe ne correspondent pas."
                : "Veuillez confirmer votre mot de passe."}
            </Form.Control.Feedback>
          </Form.Group>

          <Button
            type="submit"
            className="auth-button w-100"
            disabled={loading}
          >
            {loading
              ? "Envoi du code..."
              : "Créer mon compte"}
          </Button>

        </Form>
      )}

      {/* ================================= */}
      {/* FORMULAIRE DE VÉRIFICATION OTP */}
      {/* ================================= */}

      {step === "otp" && (
        <Form
          noValidate
          validated={otpValidated}
          onSubmit={handleOtpSubmit}
        >

          <div className="otp-email-info">
            <p>
              Un code de vérification a été envoyé à :
            </p>

            <strong>{formData.email}</strong>
          </div>

          <Form.Group className="mb-4">
            <Form.Label>Code de vérification</Form.Label>

            <Form.Control
              required
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              pattern="[0-9]{6}"
              placeholder="000000"
              value={otpCode}
              onChange={(e) => {
                setOtpCode(
                  e.target.value.replace(/\D/g, "").slice(0, 6)
                );
              }}
              className="otp-input"
            />

            <Form.Control.Feedback type="invalid">
              Veuillez saisir le code à 6 chiffres reçu par email.
            </Form.Control.Feedback>
          </Form.Group>

          <Button
            type="submit"
            className="auth-button w-100"
            disabled={loading || otpCode.length !== 6}
          >
            {loading
              ? "Vérification..."
              : "Vérifier mon adresse email"}
          </Button>

          <div className="otp-actions">
            <button
              type="button"
              className="choose-avatar-link"
              onClick={() => {
                setStep("register");
                setError("");
                setOtpCode("");
                setOtpValidated(false);
              }}
              disabled={loading}
            >
              Modifier mes informations
            </button>
          </div>

        </Form>
      )}

      {/* ================================= */}
      {/* PIED DU FORMULAIRE */}
      {/* ================================= */}

      <div className="auth-footer">
        Vous avez déjà un compte ?{" "}
        <Link to="/">Se connecter</Link>
      </div>

      {/* Modal de sélection d'avatar */}
      <AvatarModal
        show={showAvatars}
        onHide={() => setShowAvatars(false)}
        selectedAvatar={formData.avatar}
        onSelect={(avatar) =>
          setFormData({
            ...formData,
            avatar: avatar,
          })
        }
      />

    </div>
  );
}

export default RegisterForm;
