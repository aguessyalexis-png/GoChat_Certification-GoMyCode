
import React, { useState } from "react";
import {
  Container,
  Card,
  Form,
  Button,
  Alert,
  Spinner,
} from "react-bootstrap";
import { useNavigate } from "react-router-dom";

import { createOrganization } from "../../../Services/organizationService";

function CreateOrganization() {
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    name: "",
    description: "",
  });

  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!formData.name.trim()) {
      setError("Veuillez renseigner le nom de l'entreprise.");
      return;
    }

    try {
      setLoading(true);

      await createOrganization({
        name: formData.name.trim(),
        description: formData.description.trim(),
      });

      navigate("/organizations", {
        replace: true,
        state: {
          success: "Votre entreprise a été créée avec succès.",
        },
      });

    } catch (err) {
      setError(err.message || "Impossible de créer l'entreprise.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Container className="py-5" style={{ maxWidth: "700px" }}>

      <Button
        variant="link"
        className="text-decoration-none mb-3 ps-0"
        onClick={() => navigate("/organizations")}
      >
        <i className="bi bi-arrow-left me-2"></i>
        Retour aux organisations
      </Button>

      <Card className="shadow-sm border-0">
        <Card.Body className="p-4 p-md-5">

          <div className="mb-4">
            <div className="organization-action-icon mb-3">
              <i className="bi bi-building-add"></i>
            </div>

            <h3>Créer une entreprise</h3>

            <p className="text-muted">
              Créez votre espace professionnel et commencez
              à collaborer avec vos équipes sur GoChat.
            </p>
          </div>

          {error && (
            <Alert variant="danger">
              {error}
            </Alert>
          )}

          <Form onSubmit={handleSubmit}>

            <Form.Group className="mb-3">
              <Form.Label>Nom de l'entreprise</Form.Label>

              <Form.Control
                type="text"
                name="name"
                placeholder="Ex : ADA SIGMA GROUP"
                value={formData.name}
                onChange={handleChange}
                maxLength={100}
                required
              />
            </Form.Group>

            <Form.Group className="mb-4">
              <Form.Label>Description</Form.Label>

              <Form.Control
                as="textarea"
                rows={4}
                name="description"
                placeholder="Présentez brièvement votre entreprise et ses activités..."
                value={formData.description}
                onChange={handleChange}
              />
            </Form.Group>

            <Alert variant="info">
              <i className="bi bi-info-circle me-2"></i>
              En créant cette entreprise, vous en devenez
              automatiquement l'administrateur.
            </Alert>

            <Button
              type="submit"
              variant="primary"
              className="w-100"
              disabled={loading}
            >
              {loading ? (
                <>
                  <Spinner size="sm" animation="border" className="me-2" />
                  Création en cours...
                </>
              ) : (
                "Créer mon entreprise"
              )}
            </Button>

          </Form>
        </Card.Body>
      </Card>
    </Container>
  );
}

export default CreateOrganization;
