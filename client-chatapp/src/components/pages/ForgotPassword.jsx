
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import Button from "react-bootstrap/Button";
import Form from "react-bootstrap/Form";
import Spinner from "react-bootstrap/Spinner";
import { forgotPassword } from "../../Services/authService";

function ForgotPassword() {
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [validated, setValidated] = useState(false);

  const handleSubmit = async (event) => {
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
      await forgotPassword({ email: email.trim().toLowerCase() });

      navigate("/reset-password", {
        state: { email: email.trim().toLowerCase() }
      });
    } catch (err) {
      setError(err.message || "Une erreur est survenue.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-card">
      <div className="auth-heading">
        <div className="brand-icon">G</div>
        <h2>Mot de passe oublié ?</h2>
        <p>
          Saisissez l'adresse e-mail associée à votre compte.
          Nous vous enverrons un code de vérification.
        </p>
      </div>

      {error && (
        <div className="alert-message error">
          {error}
        </div>
      )}

      <Form noValidate validated={validated} onSubmit={handleSubmit}>
        <Form.Group className="mb-4" controlId="forgotEmail">
          <Form.Label>Adresse e-mail</Form.Label>
          <Form.Control
            type="email"
            name="email"
            placeholder="exemple@email.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
          <Form.Control.Feedback type="invalid">
            Veuillez saisir une adresse e-mail valide.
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
              Envoi en cours...
            </>
          ) : (
            "Envoyer le code"
          )}
        </Button>
      </Form>

      <div className="auth-footer">
        <Link to="/">Retour à la connexion</Link>
      </div>
    </div>
  );
}

export default ForgotPassword;
