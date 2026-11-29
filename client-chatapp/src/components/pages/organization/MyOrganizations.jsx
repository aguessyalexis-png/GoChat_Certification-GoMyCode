
import React, { useCallback, useEffect, useState } from "react";
import {
  Container,
  Row,
  Col,
  Card,
  Button,
  Badge,
  Spinner,
  Alert,
  ListGroup,
} from "react-bootstrap";
import { useNavigate } from "react-router-dom";

import {
  getMyOrganizations,
  getOrganizationRequests,
  respondToOrganizationRequest,
} from "../../../Services/organizationService";

function MyOrganizations() {
  const navigate = useNavigate();

  // Organisations et adhésions de l'utilisateur connecté
  const [organizations, setOrganizations] = useState([]);

  // Demandes reçues par les organisations administrées
  const [incomingRequests, setIncomingRequests] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Identifiant de la demande en cours de traitement
  const [processingRequestId, setProcessingRequestId] = useState(null);

  // ==========================================
  // CHARGER LES ORGANISATIONS ET LES DEMANDES
  // ==========================================

  const fetchOrganizations = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      // Récupérer les adhésions de l'utilisateur connecté
      const data = await getMyOrganizations();

      const memberships = data.organizations || [];

      setOrganizations(memberships);

      // Identifier les organisations administrées
      const adminOrganizations = memberships.filter(
        (membership) =>
          membership.status === "active" &&
          membership.role === "admin" &&
          membership.organizationId
      );

      // Récupérer les demandes reçues pour chaque organisation
      const requestsResults = await Promise.allSettled(
        adminOrganizations.map(async (membership) => {
          const organization = membership.organizationId;

          const response = await getOrganizationRequests(
            organization._id
          );

          return (response.requests || []).map((request) => ({
            ...request,
            organization,
          }));
        })
      );

      // Regrouper les demandes de toutes les organisations administrées
      const allRequests = requestsResults.flatMap((result) => {
        if (result.status === "fulfilled") {
          return result.value;
        }

        console.error(
          "Erreur récupération des demandes reçues :",
          result.reason
        );

        return [];
      });

      setIncomingRequests(allRequests);

    } catch (err) {
      setError(
        err.message || "Impossible de charger vos organisations."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchOrganizations();
  }, [fetchOrganizations]);

  // ==========================================
  // ACCÉDER À UNE ORGANISATION
  // ==========================================

  const handleAccess = (membership) => {
    navigate("/chatrooms", {
      state: {
        organizationId: membership.organizationId._id,
        organizationName: membership.organizationId.name,
        role: membership.role,
      },
    });
  };

  // ==========================================
  // ACCEPTER OU REFUSER UNE DEMANDE
  // ==========================================

  const handleDecision = async (request, decision) => {
    const organizationId = request.organization._id;
    const userId = request.userId?._id;

    if (!userId) {
      setError("Impossible d'identifier le demandeur.");
      return;
    }

    const actionLabel =
      decision === "active" ? "accepter" : "refuser";

    const confirmed = window.confirm(
      `Voulez-vous vraiment ${actionLabel} la demande de ${
        request.userId.name
      } pour rejoindre ${request.organization.name} ?`
    );

    if (!confirmed) return;

    try {
      setProcessingRequestId(request._id);
      setError("");
      setSuccess("");

      const response = await respondToOrganizationRequest(
        organizationId,
        userId,
        decision
      );

      // Retirer la demande traitée de la liste
      setIncomingRequests((previousRequests) =>
        previousRequests.filter(
          (item) => item._id !== request._id
        )
      );

      setSuccess(
        response.message ||
          (decision === "active"
            ? "Demande acceptée avec succès."
            : "Demande refusée avec succès.")
      );

    } catch (err) {
      setError(
        err.message || "Impossible de traiter cette demande."
      );
    } finally {
      setProcessingRequestId(null);
    }
  };

  // ==========================================
  // SÉPARER LES ADHÉSIONS PAR STATUT
  // ==========================================

  const activeOrganizations = organizations.filter(
    (membership) =>
      membership.status === "active" &&
      membership.organizationId
  );

  const pendingOrganizations = organizations.filter(
    (membership) =>
      membership.status === "pending" &&
      membership.organizationId
  );

  // ==========================================
  // AFFICHAGE
  // ==========================================

  return (
    <Container className="py-5">

      {/* EN-TÊTE */}
      <div className="d-flex flex-wrap justify-content-between align-items-center mb-4">
        <div>
          <h3>Mes entreprises</h3>
          <p className="text-muted mb-0">
            Gérez vos appartenances et vos demandes d'adhésion.
          </p>
        </div>

        <Button
          variant="outline-primary"
          onClick={() => navigate("/organizations")}
        >
          <i className="bi bi-arrow-left me-2"></i>
          Accueil
        </Button>
      </div>

      {/* MESSAGES */}
      {error && (
        <Alert
          variant="danger"
          dismissible
          onClose={() => setError("")}
        >
          {error}
        </Alert>
      )}

      {success && (
        <Alert
          variant="success"
          dismissible
          onClose={() => setSuccess("")}
        >
          {success}
        </Alert>
      )}

      {/* CHARGEMENT */}
      {loading ? (
        <div className="text-center py-5">
          <Spinner animation="border" />
          <p className="text-muted mt-2">
            Chargement de vos entreprises...
          </p>
        </div>
      ) : (
        <>
          {/* ================================== */}
          {/* 1. ENTREPRISES ACTIVES */}
          {/* ================================== */}

          <div className="mb-5">

            <div className="d-flex align-items-center gap-2 mb-3">
              <h5 className="mb-0">
                Entreprises rejointes
              </h5>

              <Badge bg="success">
                {activeOrganizations.length}
              </Badge>
            </div>

            {activeOrganizations.length === 0 ? (
              <Alert variant="light" className="border">
                Vous ne faites actuellement partie d'aucune entreprise.
              </Alert>
            ) : (
              <Row className="g-3">
                {activeOrganizations.map((membership) => {
                  const organization = membership.organizationId;

                  return (
                    <Col md={6} lg={4} key={membership._id}>
                      <Card className="h-100 shadow-sm border-0">
                        <Card.Body className="p-4">

                          <div className="organization-card-icon mb-3">
                            <i className="bi bi-building"></i>
                          </div>

                          <h5>{organization.name}</h5>

                          <p className="text-muted small">
                            {organization.description ||
                              "Espace professionnel GoChat"}
                          </p>

                          <div className="mb-3">
                            <Badge
                              bg={
                                membership.role === "admin"
                                  ? "success"
                                  : "secondary"
                              }
                            >
                              {membership.role === "admin"
                                ? "Administrateur"
                                : "Membre"}
                            </Badge>
                          </div>

                          <Button
                            className="w-100"
                            onClick={() => handleAccess(membership)}
                          >
                            Accéder à l'espace
                            <i className="bi bi-arrow-right ms-2"></i>
                          </Button>

                        </Card.Body>
                      </Card>
                    </Col>
                  );
                })}
              </Row>
            )}
          </div>

          {/* ================================== */}
          {/* 2. DEMANDES REÇUES PAR LES ADMINS */}
          {/* ================================== */}

          <div className="mb-5">

            <div className="d-flex flex-wrap justify-content-between align-items-center mb-3">
              <div className="d-flex align-items-center gap-2">
                <h5 className="mb-0">
                  Demandes reçues
                </h5>

                <Badge bg="primary">
                  {incomingRequests.length}
                </Badge>
              </div>

              <Button
                variant="outline-secondary"
                size="sm"
                onClick={fetchOrganizations}
                disabled={loading}
              >
                <i className="bi bi-arrow-clockwise me-1"></i>
                Actualiser
              </Button>
            </div>

            {incomingRequests.length === 0 ? (
              <Alert variant="light" className="border">
                <i className="bi bi-inbox me-2"></i>
                Aucune demande d'adhésion reçue pour vos entreprises.
              </Alert>
            ) : (
              <Row className="g-3">
                {incomingRequests.map((request) => {
                  const requester = request.userId;
                  const organization = request.organization;
                  const isProcessing =
                    processingRequestId === request._id;

                  return (
                    <Col md={6} lg={4} key={request._id}>
                      <Card className="h-100 shadow-sm border-0">
                        <Card.Body className="p-4">

                          <div className="d-flex justify-content-between align-items-start mb-3">
                            <div className="organization-card-icon">
                              <i className="bi bi-person-plus"></i>
                            </div>

                            <Badge bg="warning" text="dark">
                              En attente
                            </Badge>
                          </div>

                          <h5 className="mb-1">
                            {requester?.name || "Utilisateur inconnu"}
                          </h5>

                          <p className="text-muted small mb-3">
                            {requester?.email || "E-mail non disponible"}
                          </p>

                          <ListGroup
                            variant="flush"
                            className="mb-3"
                          >
                            <ListGroup.Item className="px-0">
                              <small className="text-muted">
                                Entreprise concernée
                              </small>

                              <div className="fw-semibold">
                                {organization?.name}
                              </div>
                            </ListGroup.Item>

                            <ListGroup.Item className="px-0">
                              <small className="text-muted">
                                Date de la demande
                              </small>

                              <div>
                                {request.requestedAt
                                  ? new Date(
                                      request.requestedAt
                                    ).toLocaleDateString("fr-FR")
                                  : "Non renseignée"}
                              </div>
                            </ListGroup.Item>
                          </ListGroup>

                          <div className="d-flex gap-2">

                            <Button
                              variant="success"
                              className="flex-grow-1"
                              disabled={isProcessing}
                              onClick={() =>
                                handleDecision(request, "active")
                              }
                            >
                              {isProcessing ? (
                                <Spinner
                                  size="sm"
                                  animation="border"
                                />
                              ) : (
                                <>
                                  <i className="bi bi-check-lg me-1"></i>
                                  Accepter
                                </>
                              )}
                            </Button>

                            <Button
                              variant="outline-danger"
                              className="flex-grow-1"
                              disabled={isProcessing}
                              onClick={() =>
                                handleDecision(request, "rejected")
                              }
                            >
                              Refuser
                            </Button>

                          </div>

                        </Card.Body>
                      </Card>
                    </Col>
                  );
                })}
              </Row>
            )}
          </div>

          {/* ================================== */}
          {/* 3. DEMANDES ENVOYÉES PAR L'UTILISATEUR */}
          {/* ================================== */}

          <div>

            <div className="d-flex align-items-center gap-2 mb-3">
              <h5 className="mb-0">
                Mes demandes en attente
              </h5>

              <Badge bg="warning" text="dark">
                {pendingOrganizations.length}
              </Badge>
            </div>

            {pendingOrganizations.length === 0 ? (
              <Alert variant="light" className="border">
                Vous n'avez aucune demande d'adhésion en attente.
              </Alert>
            ) : (
              <Row className="g-3">
                {pendingOrganizations.map((membership) => (
                  <Col md={6} lg={4} key={membership._id}>
                    <Card className="border-0 shadow-sm">
                      <Card.Body className="p-4">

                        <div className="organization-card-icon mb-3">
                          <i className="bi bi-building"></i>
                        </div>

                        <h5>
                          {membership.organizationId.name}
                        </h5>

                        <Badge bg="warning" text="dark">
                          <i className="bi bi-clock me-1"></i>
                          En attente d'approbation
                        </Badge>

                        <p className="text-muted small mt-3 mb-0">
                          Votre demande sera examinée par
                          l'administrateur de cette entreprise.
                        </p>

                      </Card.Body>
                    </Card>
                  </Col>
                ))}
              </Row>
            )}
          </div>
        </>
      )}
    </Container>
  );
}

export default MyOrganizations;
