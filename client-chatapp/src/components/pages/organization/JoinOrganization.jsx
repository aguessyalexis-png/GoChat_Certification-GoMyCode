
import React, { useState } from "react";
import {
  Container,
  Card,
  Form,
  Button,
  Alert,
  Spinner,
  Badge,
  Row,
  Col,
} from "react-bootstrap";
import { useNavigate } from "react-router-dom";

import {
  searchOrganizations,
  requestToJoinOrganization,
} from "../../../Services/organizationService";

function JoinOrganization() {
  const navigate = useNavigate();

  const [query, setQuery] = useState("");
  const [organizations, setOrganizations] = useState([]);

  const [loading, setLoading] = useState(false);
  const [requestingId, setRequestingId] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const handleSearch = async (e) => {
    e.preventDefault();

    setError("");
    setSuccess("");

    if (!query.trim()) {
      setError("Veuillez saisir un nom ou un code d'entreprise.");
      return;
    }

    try {
      setLoading(true);

      const data = await searchOrganizations(query.trim());

      // Accepter les formats de réponse usuels de l'API
      const results =
        data.organizations ||
        data.results ||
        [];

      setOrganizations(results);

      if (results.length === 0) {
        setSuccess("Aucune entreprise correspondante n'a été trouvée.");
      }

    } catch (err) {
      setError(err.message || "Erreur lors de la recherche.");
      setOrganizations([]);
    } finally {
      setLoading(false);
    }
  };

  const handleJoinRequest = async (organizationId) => {
    setError("");
    setSuccess("");

    try {
      setRequestingId(organizationId);

      const data = await requestToJoinOrganization(organizationId);

      setOrganizations((previous) =>
        previous.map((organization) =>
          organization._id === organizationId
            ? { ...organization, requestStatus: "pending" }
            : organization
        )
      );

      setSuccess(
        data.message || "Votre demande d'adhésion a été envoyée."
      );

    } catch (err) {
      setError(err.message || "Impossible d'envoyer votre demande.");
    } finally {
      setRequestingId("");
    }
  };

  return (
    <Container className="py-5">

      <Button
        variant="link"
        className="text-decoration-none mb-3 ps-0"
        onClick={() => navigate("/organizations")}
      >
        <i className="bi bi-arrow-left me-2"></i>
        Retour aux organisations
      </Button>

      <div className="mb-4">
        <h3>Rejoindre une entreprise</h3>

        <p className="text-muted">
          Recherchez une organisation avec son nom ou son code
          pour demander à la rejoindre.
        </p>
      </div>

      <Card className="border-0 shadow-sm mb-4">
        <Card.Body className="p-4">

          <Form onSubmit={handleSearch}>
            <Form.Group>
              <Form.Label>Nom ou code de l'entreprise</Form.Label>

              <div className="d-flex gap-2">
                <Form.Control
                  type="text"
                  placeholder="Ex : ADA SIGMA GROUP ou ADA-XXXX"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />

                <Button
                  type="submit"
                  disabled={loading}
                >
                  {loading ? (
                    <Spinner size="sm" animation="border" />
                  ) : (
                    <>
                      <i className="bi bi-search me-2"></i>
                      Rechercher
                    </>
                  )}
                </Button>
              </div>
            </Form.Group>
          </Form>

        </Card.Body>
      </Card>

      {error && (
        <Alert variant="danger" dismissible onClose={() => setError("")}>
          {error}
        </Alert>
      )}

      {success && (
        <Alert variant="info" dismissible onClose={() => setSuccess("")}>
          {success}
        </Alert>
      )}

      {organizations.length > 0 && (
        <>
          <h5 className="mb-3">
            Résultats de recherche ({organizations.length})
          </h5>

          <Row className="g-3">

            {organizations.map((organization) => (
              <Col md={6} lg={4} key={organization._id}>

                <Card className="h-100 shadow-sm border-0">
                  <Card.Body className="p-4">

                    <div className="organization-card-icon mb-3">
                      <i className="bi bi-building"></i>
                    </div>

                    <h5>{organization.name}</h5>

                    <p className="text-muted small">
                      {organization.description ||
                        "Aucune description disponible."}
                    </p>

                    {organization.code && (
                      <p className="small mb-3">
                        Code : <strong>{organization.code}</strong>
                      </p>
                    )}

                    {organization.requestStatus === "pending" ? (
                      <Button
                        variant="secondary"
                        className="w-100"
                        disabled
                      >
                        <i className="bi bi-clock me-2"></i>
                        Demande envoyée
                      </Button>
                    ) : organization.requestStatus === "active" ? (
                      <Badge bg="success" className="p-2">
                        Déjà membre
                      </Badge>
                    ) : (
                      <Button
                        variant="outline-primary"
                        className="w-100"
                        disabled={requestingId === organization._id}
                        onClick={() => handleJoinRequest(organization._id)}
                      >
                        {requestingId === organization._id ? (
                          <>
                            <Spinner
                              size="sm"
                              animation="border"
                              className="me-2"
                            />
                            Envoi...
                          </>
                        ) : (
                          "Demander à rejoindre"
                        )}
                      </Button>
                    )}

                  </Card.Body>
                </Card>

              </Col>
            ))}

          </Row>
        </>
      )}

    </Container>
  );
}

export default JoinOrganization;
