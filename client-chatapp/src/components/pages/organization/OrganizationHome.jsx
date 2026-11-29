
import React, { useEffect, useState } from "react";
import {
  Container,
  Row,
  Col,
  Card,
  Button,
  Spinner,
  Alert,
} from "react-bootstrap";
import { useNavigate, useLocation } from "react-router-dom";

import { getMyOrganizations } from "../../../Services/organizationService";

function OrganizationHome() {
  const navigate = useNavigate();
  const location = useLocation();

  const [organizations, setOrganizations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [user] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("user") || "{}");
    } catch {
      return {};
    }
  });

  useEffect(() => {
    let cancelled = false;

    const fetchOrganizations = async () => {
      try {
        const data = await getMyOrganizations();

        if (!cancelled) {
          setOrganizations(
            (data.organizations || []).filter(
              (item) => item.status === "active"
            )
          );
        }
      } catch (err) {
        if (!cancelled) {
          setError(err.message || "Impossible de charger vos entreprises.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    fetchOrganizations();

    return () => {
      cancelled = true;
    };
  }, []);

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    navigate("/", { replace: true });
  };

  return (
    <div className="organization-home">

      {/* EN-TÊTE */}
      <div className="border-bottom">
        <Container>
          <div className="d-flex justify-content-between align-items-center py-3">

            <div className="d-flex align-items-center gap-2">
              <div className="brand-icon">G</div>
              <h4 className="mb-0">GoChat</h4>
            </div>

            <div className="d-flex align-items-center gap-3">
              <span className="text-muted">
                {user.name || user.email}
              </span>

              <Button
                variant="outline-secondary"
                size="sm"
                onClick={handleLogout}
              >
                <i className="bi bi-box-arrow-right me-1"></i>
                Déconnexion
              </Button>
            </div>

          </div>
        </Container>
      </div>

      <Container className="py-5">

        {/* MESSAGE DE RETOUR */}
        {location.state?.success && (
          <Alert variant="success" dismissible>
            {location.state.success}
          </Alert>
        )}

        {/* BIENVENUE */}
        <div className="mb-5">
          <h2>Bienvenue sur GoChat</h2>

          <p className="text-muted">
            Votre espace de collaboration professionnelle.
            Créez une entreprise ou rejoignez une organisation existante.
          </p>
        </div>

        {error && (
          <Alert variant="danger">
            {error}
          </Alert>
        )}

        {/* ACTIONS */}
        <Row className="g-4 mb-5">

          <Col md={6}>
            <Card className="h-100 shadow-sm border-0">
              <Card.Body className="p-4">

                <div className="organization-action-icon mb-3">
                  <i className="bi bi-building-add"></i>
                </div>

                <h5>Créer une entreprise</h5>

                <p className="text-muted">
                  Créez votre espace professionnel et devenez
                  administrateur de votre organisation.
                </p>

                <Button
                  onClick={() => navigate("/organizations/create")}
                >
                  Créer une entreprise
                  <i className="bi bi-arrow-right ms-2"></i>
                </Button>

              </Card.Body>
            </Card>
          </Col>

          <Col md={6}>
            <Card className="h-100 shadow-sm border-0">
              <Card.Body className="p-4">

                <div className="organization-action-icon mb-3">
                  <i className="bi bi-search"></i>
                </div>

                <h5>Rejoindre une entreprise</h5>

                <p className="text-muted">
                  Recherchez une organisation avec son nom ou
                  son code et demandez à la rejoindre.
                </p>

                <Button
                  variant="outline-primary"
                  onClick={() => navigate("/organizations/join")}
                >
                  Rechercher une entreprise
                  <i className="bi bi-arrow-right ms-2"></i>
                </Button>

              </Card.Body>
            </Card>
          </Col>

        </Row>

        {/* MES ENTREPRISES */}
        <div className="d-flex justify-content-between align-items-center mb-3">
          <div>
            <h4>Mes entreprises</h4>
            <p className="text-muted">
              Retrouvez vos espaces professionnels.
            </p>
          </div>

          <Button
            variant="link"
            onClick={() => navigate("/organizations/mine")}
          >
            Tout afficher
            <i className="bi bi-arrow-right ms-1"></i>
          </Button>
        </div>

        {loading ? (
          <div className="text-center py-4">
            <Spinner animation="border" />
          </div>
        ) : organizations.length === 0 ? (
          <Alert variant="light" className="border">
            Vous ne faites actuellement partie d'aucune entreprise.
          </Alert>
        ) : (
          <Row className="g-3">
            {organizations.slice(0, 3).map((membership) => (
              <Col md={4} key={membership._id}>
                <Card className="h-100 shadow-sm border-0">
                  <Card.Body>
                    <h5>{membership.organizationId.name}</h5>

                    <p className="text-muted small">
                      Rôle : {membership.role}
                    </p>

                    <Button
                      size="sm"
                      onClick={() =>
                        navigate("/chatrooms", {
                          state: {
                            organizationId: membership.organizationId._id,
                            organizationName: membership.organizationId.name,
                            role: membership.role,
                          },
                        })
                      }
                    >
                      Accéder à l'espace
                    </Button>
                  </Card.Body>
                </Card>
              </Col>
            ))}
          </Row>
        )}

      </Container>
    </div>
  );
}

export default OrganizationHome;
