
import React, { useEffect, useState, useCallback } from "react";
import {
  Card,
  Row,
  Col,
  Button,
  Table,
  Badge,
  Spinner,
  Alert,
} from "react-bootstrap";

import { getOrganizationMembers } from "../../../Services/organizationService";
import AddOrganizationMember from "./AddOrganizationMember";

function OrganizationMembers({ organizationId, currentUserRole }) {
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showAddModal, setShowAddModal] = useState(false);

  const isAdmin = currentUserRole === "admin";

  // Récupération des collaborateurs
  const fetchMembers = useCallback(async () => {
    if (!organizationId) {
      setMembers([]);
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError("");

      const data = await getOrganizationMembers(organizationId);
      setMembers(data.members || []);
    } catch (err) {
      setError(
        err.message || "Impossible de charger les collaborateurs."
      );
    } finally {
      setLoading(false);
    }
  }, [organizationId]);

  useEffect(() => {
    fetchMembers();
  }, [fetchMembers]);

  // Actualiser la liste après un ajout
  const handleMemberAdded = async () => {
    await fetchMembers();
  };

  return (
    <div className="organization-members">

      {/* En-tête */}
      <div className="d-flex flex-wrap justify-content-between align-items-center mb-4 gap-3">
        <div>
          <h3 className="mb-1">Gestion des membres</h3>
          <p className="text-muted mb-0">
            Gérez les collaborateurs de votre entreprise.
          </p>
        </div>

        {isAdmin && (
          <Button
            variant="primary"
            onClick={() => setShowAddModal(true)}
          >
            <i className="bi bi-person-plus me-2"></i>
            Ajouter un membre
          </Button>
        )}
      </div>

      {/* Message d'erreur */}
      {error && (
        <Alert
          variant="danger"
          dismissible
          onClose={() => setError("")}
        >
          {error}
        </Alert>
      )}

      {/* Indicateurs */}
      <Row className="g-3 mb-4">
        <Col md={6}>
          <Card className="border-0 shadow-sm h-100">
            <Card.Body>
              <p className="text-muted mb-1">
                Collaborateurs actifs
              </p>
              <h2 className="mb-0">{members.length}</h2>
            </Card.Body>
          </Card>
        </Col>

        <Col md={6}>
          <Card className="border-0 shadow-sm h-100">
            <Card.Body>
              <p className="text-muted mb-1">
                Administrateurs
              </p>
              <h2 className="mb-0">
                {members.filter(
                  (member) => member.role === "admin"
                ).length}
              </h2>
            </Card.Body>
          </Card>
        </Col>
      </Row>

      {/* Liste unique des collaborateurs */}
      <Card className="border-0 shadow-sm">
        <Card.Body>
          <div className="d-flex justify-content-between align-items-center mb-3">
            <h5 className="mb-0">
              Liste des collaborateurs
            </h5>

            <Badge bg="secondary">
              {members.length} membre(s)
            </Badge>
          </div>

          {loading ? (
            <div className="text-center py-5">
              <Spinner animation="border" variant="primary" />
              <p className="text-muted mt-2">
                Chargement des collaborateurs...
              </p>
            </div>
          ) : members.length === 0 ? (
            <Alert variant="info">
              Aucun collaborateur trouvé dans cette entreprise.
            </Alert>
          ) : (
            <Table responsive hover className="align-middle">
              <thead>
                <tr>
                  <th>Collaborateur</th>
                  <th>Adresse e-mail</th>
                  <th>Rôle</th>
                  <th>Date d'ajout</th>
                  <th>Statut</th>
                </tr>
              </thead>

              <tbody>
                {members.map((member) => {
                  const user = member.userId;
                  const isOnline = user?.isOnline === true;

                  return (
                    <tr key={member._id}>
                      <td>
                        <div className="d-flex align-items-center gap-2">
                          {user?.avatar ? (
                            <img
                              src={user.avatar}
                              alt={user.name}
                              className="rounded-circle"
                              width="38"
                              height="38"
                              style={{ objectFit: "cover" }}
                            />
                          ) : (
                            <div
                              className="rounded-circle bg-light text-primary d-flex align-items-center justify-content-center"
                              style={{
                                width: 38,
                                height: 38,
                                fontWeight: "bold",
                              }}
                            >
                              {user?.name?.charAt(0).toUpperCase() || "U"}
                            </div>
                          )}

                          <strong>
                            {user?.name || "Utilisateur inconnu"}
                          </strong>
                        </div>
                      </td>

                      <td>{user?.email || "—"}</td>

                      <td>
                        <Badge
                          bg={
                            member.role === "admin"
                              ? "success"
                              : "secondary"
                          }
                        >
                          {member.role === "admin"
                            ? "Administrateur"
                            : "Membre"}
                        </Badge>
                      </td>

                      <td>
                        {member.joinedAt
                          ? new Date(member.joinedAt).toLocaleDateString("fr-FR")
                          : "—"}
                      </td>

                      <td>
                        <Badge bg={isOnline ? "success" : "secondary"}>
                          {isOnline ? "Actif" : "Non actif"}
                        </Badge>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </Table>
          )}
        </Card.Body>
      </Card>

      {/* Monter la fenêtre uniquement à son ouverture */}
      {showAddModal && (
        <AddOrganizationMember
          show={showAddModal}
          onHide={() => setShowAddModal(false)}
          organizationId={organizationId}
          onMemberAdded={handleMemberAdded}
        />
      )}

    </div>
  );
}

export default OrganizationMembers;
