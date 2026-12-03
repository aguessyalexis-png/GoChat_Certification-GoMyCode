
import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import Button from "react-bootstrap/Button";
import Form from "react-bootstrap/Form";
import Spinner from "react-bootstrap/Spinner";

import { loginUser } from "../../Services/authService";



function LoginForm() {
  const location = useLocation();
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    email: "",
    password: "",
  });

  const [error, setError] = useState("");
  const [success, setSuccess] = useState(location.state?.success || "");
  const [loading, setLoading] = useState(false);

  // Modification des champs
  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  // Connexion
  const handleSubmit = async (event) => {
    event.preventDefault();

    setError("");
    setSuccess("");
    setLoading(true);

    try {
      const data = await loginUser(formData);

      // Enregistrer le JWT
      localStorage.setItem("token", data.token);

      // Enregistrer les informations utilisateur
      localStorage.setItem("user", JSON.stringify(data.user));

      // Rediriger vers l'accueil des organisations
      navigate("/organizations", { replace: true });

    } catch (err) {
      setError(
        err.message || "Échec de la connexion. Vérifiez vos identifiants."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-card">

      {/* En-tête */}
      <div className="auth-heading">
        <div className="brand-icon">G</div>

        <h2>Bienvenue sur GoChat</h2>

        <p>
          Connectez-vous pour retrouver votre espace de travail.
        </p>
      </div>

      {/* Messages */}
      {success && (
        <div className="alert-message success">
          {success}
        </div>
      )}

      {error && (
        <div className="alert-message error">
          {error}
        </div>
      )}

      {/* Formulaire */}
      <Form onSubmit={handleSubmit}>

        <Form.Group className="mb-3">
          <Form.Label>Adresse email</Form.Label>

          <Form.Control
            required
            type="email"
            name="email"
            placeholder="exemple@email.com"
            value={formData.email}
            onChange={handleChange}
            autoComplete="email"
          />
        </Form.Group>

        <Form.Group className="mb-2">
          <Form.Label>Mot de passe</Form.Label>

          <Form.Control
            required
            type="password"
            name="password"
            placeholder="Votre mot de passe"
            value={formData.password}
            onChange={handleChange}
            autoComplete="current-password"
          />
        </Form.Group>

        {/* Récupération du mot de passe */}
        <div className="forgot-password-link">
          <Link to="/forgot-password">
            Mot de passe oublié ?
          </Link>
        </div>

        <Button
          type="submit"
          className="auth-button w-100"
          disabled={loading}
        >
          {loading ? (
            <>
              <Spinner animation="border" size="sm" className="me-2" />
              Connexion...
            </>
          ) : (
            "Se connecter"
          )}
        </Button>

      </Form>

      {/* Pied de page */}
      <div className="auth-footer">
        Vous n'avez pas encore de compte ?{" "}
        <Link to="/register">Créer un compte</Link>
      </div>

    </div>
  );
}

export default LoginForm;
