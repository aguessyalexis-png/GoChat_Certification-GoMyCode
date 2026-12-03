
import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import Button from "react-bootstrap/Button";
import Form from "react-bootstrap/Form";
import Spinner from "react-bootstrap/Spinner";
import {
  verifyResetOtp,
  resetPassword
} from "../../Services/authService";

function ResetPassword() {
  const navigate = useNavigate();
  const location = useLocation();

  const email = location.state?.email || "";

  const [step, setStep] = useState("otp");
  const [code, setCode] = useState("");
  const [resetToken, setResetToken] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [validated, setValidated] = useState(false);

  const handleVerifyOtp = async (event) => {
    event.preventDefault();

    const form = event.currentTarget;

    if (!form.checkValidity()) {
      event.stopPropagation();
      setValidated(true);
      return;
    }

    setError("");
    setLoading(true);
    setValidated(true);

    try {
      const response = await verifyResetOtp({
        email,
        code
      });

      setResetToken(response.resetToken);
      setStep("password");
      setValidated(false);
    } catch (err) {
      setError(err.message || "Impossible de vérifier le code.");
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (event) => {
    event.preventDefault();

    const form = event.currentTarget;

    if (!form.checkValidity()) {
      event.stopPropagation();
      setValidated(true);
      return;
    }

    if (password !== confirmPassword) {
      setError("Les deux mots de passe ne correspondent pas.");
      return;
    }

    setError("");
    setLoading(true);
    setValidated(true);

    try {
      await resetPassword({
        email,
        resetToken,
        newPassword: password,
        confirmPassword
      });

      navigate("/", {
        state: {
          success: "Votre mot de passe a été réinitialisé. Vous pouvez vous connecter."
        }
      });
    } catch (err) {
      setError(err.message || "La réinitialisation a échoué.");
    } finally {
      setLoading(false);
    }
  };

  if (!email) {
    return (
      <div className="auth-card">
        <div className="auth-heading">
          <div className="brand-icon">G</div>
          <h2>Réinitialisation du mot de passe</h2>
          <p>Veuillez recommencer la procédure de réinitialisation.</p>
        </div>

        <Button
          className="auth-button w-100"
          onClick={() => navigate("/forgot-password")}
        >
          Recommencer
        </Button>
      </div>
    );
  }

  return (
    <div className="auth-card">
      <div className="auth-heading">
        <div className="brand-icon">G</div>

        {step === "otp" ? (
          <>
            <h2>Vérification du code</h2>
            <p>
              Un code de vérification a été envoyé à votre adresse e-mail.
            </p>
          </>
        ) : (
          <>
            <h2>Nouveau mot de passe</h2>
            <p>
              Définissez un nouveau mot de passe pour sécuriser votre compte.
            </p>
          </>
        )}
      </div>

      <div className="otp-email-info">
        {email}
      </div>

      {error && (
        <div className="alert-message error">
          {error}
        </div>
      )}

      {step === "otp" ? (
        <Form
          noValidate
          validated={validated}
          onSubmit={handleVerifyOtp}
        >
          <Form.Group className="mb-4" controlId="resetOtp">
            <Form.Label>Code de vérification</Form.Label>
            <Form.Control
              className="otp-input"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              placeholder="Saisissez les 6 chiffres"
              maxLength={6}
              value={code}
              onChange={(e) =>
                setCode(e.target.value.replace(/\D/g, ""))
              }
              pattern="[0-9]{6}"
              required
            />
            <Form.Control.Feedback type="invalid">
              Le code doit contenir exactement 6 chiffres.
            </Form.Control.Feedback>
          </Form.Group>

          <Button
            type="submit"
            className="auth-button w-100"
            disabled={loading}
          >
            {loading ? (
              <>
                <Spinner size="sm" animation="border" className="me-2" />
                Vérification...
              </>
            ) : (
              "Vérifier le code"
            )}
          </Button>
        </Form>
      ) : (
        <Form
          noValidate
          validated={validated}
          onSubmit={handleResetPassword}
        >
          <Form.Group className="mb-3" controlId="newPassword">
            <Form.Label>Nouveau mot de passe</Form.Label>
            <Form.Control
              type="password"
              placeholder="Minimum 8 caractères"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              minLength={8}
              required
            />
            <Form.Control.Feedback type="invalid">
              Le mot de passe doit contenir au moins 8 caractères.
            </Form.Control.Feedback>
          </Form.Group>

          <Form.Group className="mb-4" controlId="confirmNewPassword">
            <Form.Label>Confirmer le mot de passe</Form.Label>
            <Form.Control
              type="password"
              placeholder="Confirmez votre mot de passe"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              minLength={8}
              required
            />
            <Form.Control.Feedback type="invalid">
              Veuillez confirmer votre mot de passe.
            </Form.Control.Feedback>
          </Form.Group>

          <Button
            type="submit"
            className="auth-button w-100"
            disabled={loading}
          >
            {loading ? (
              <>
                <Spinner size="sm" animation="border" className="me-2" />
                Réinitialisation...
              </>
            ) : (
              "Réinitialiser le mot de passe"
            )}
          </Button>
        </Form>
      )}

      <div className="auth-footer">
        <Link to="/">Retour à la connexion</Link>
      </div>
    </div>
  );
}

export default ResetPassword;
