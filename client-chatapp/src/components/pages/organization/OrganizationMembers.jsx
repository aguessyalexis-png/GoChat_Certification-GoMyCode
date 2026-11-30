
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

function OrganizationMembers({
  organizationId,
  currentUserRole,
  onlineUserIds = [],
  onOpenPrivateDiscussion,
}) {
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showAddModal, setShowAddModal] = useState(false);
  const [openingUserId, setOpeningUserId] = useState(null);

  const isAdmin = currentUserRole === "admin";

  // ==========================================
  // RÉCUPÉRATION DES COLLABORATEURS
  // ==========================================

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

      const activeMembers = (data.members || []).filter(
        (member) =>
          member.status === "active" &&
          member.userId &&
          member.userId._id
      );

      setMembers(activeMembers);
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

  // ==========================================
  // ACTUALISER APRÈS UN AJOUT
  // ==========================================

  const handleMemberAdded = async () => {
    await fetchMembers();
  };

  // ==========================================
  // OUVRIR UNE DISCUSSION PRIVÉE
  // ==========================================

  const handleOpenDiscussion = async (member) => {
    const userId = member?.userId?._id;

    if (!userId || !onOpenPrivateDiscussion) {
      setError("Impossible d'ouvrir cette discussion.");
      return;
    }

    try {
      setOpeningUserId(userId);
      setError("");

      await onOpenPrivateDiscussion(member);
    } catch (err) {
      setError(
        err.message || "Impossible d'ouvrir la discussion privée."
      );
    } finally {
      setOpeningUserId(null);
    }
  };

  /*const handleOpenDiscussion = async (member) => {
  console.log("CLIC SUR LE MEMBRE :", member);
  console.log("FONCTION REÇUE :", onOpenPrivateDiscussion);

  const userId = member?.userId?._id;

  if (!userId) {
    console.error("Identifiant du membre introuvable.");
    return;
  }

  if (!onOpenPrivateDiscussion) {
    console.error("La fonction onOpenPrivateDiscussion n'est pas transmise.");
    setError("La fonction d'ouverture de discussion n'est pas disponible.");
    return;
  }

  try {
    setOpeningUserId(userId);
    setError("");

    await onOpenPrivateDiscussion(member);
  } catch (err) {
    console.error("Erreur ouverture discussion :", err);
    setError(err.message || "Impossible d'ouvrir la discussion privée.");
  } finally {
    setOpeningUserId(null);
  }
};*/

  // ==========================================
  // CALCULS DES INDICATEURS
  // ==========================================

  const onlineCount = members.filter((member) =>
    onlineUserIds.includes(member.userId?._id?.toString())
  ).length;

  const adminCount = members.filter(
    (member) => member.role === "admin"
  ).length;

  // ==========================================
  // AFFICHAGE
  // ==========================================

  return (
    <div className="organization-members">

      {/* EN-TÊTE */}
      <div className="d-flex flex-wrap justify-content-between align-items-center mb-4 gap-3">
        <div>
          <h3 className="mb-1">
            🧑‍🤝‍🧑 Gestion des membres
          </h3>

          <p className="text-muted mb-0">
            Consultez vos collaborateurs et démarrez une discussion privée.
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

      {/* MESSAGE D'ERREUR */}
      {error && (
        <Alert
          variant="danger"
          dismissible
          onClose={() => setError("")}
        >
          {error}
        </Alert>
      )}

      {/* INDICATEURS */}
      <Row className="g-3 mb-4">
        <Col md={4}>
          <Card className="border-0 shadow-sm h-100">
            <Card.Body>
              <p className="text-muted mb-1">
                Collaborateurs actifs
              </p>

              <h2 className="mb-0">{members.length}</h2>
            </Card.Body>
          </Card>
        </Col>

        <Col md={4}>
          <Card className="border-0 shadow-sm h-100">
            <Card.Body>
              <p className="text-muted mb-1">
                Administrateurs
              </p>

              <h2 className="mb-0">{adminCount}</h2>
            </Card.Body>
          </Card>
        </Col>

        <Col md={4}>
          <Card className="border-0 shadow-sm h-100">
            <Card.Body>
              <p className="text-muted mb-1">
                Membres en ligne
              </p>

              <h2 className="mb-0 text-success">
                {onlineCount}
              </h2>
            </Card.Body>
          </Card>
        </Col>
      </Row>

      {/* LISTE DES COLLABORATEURS */}
      <Card className="border-0 shadow-sm">
        <Card.Body>
          <div className="d-flex justify-content-between align-items-center mb-3 flex-wrap gap-2">
            <h5 className="mb-0">
              👥 Liste des collaborateurs
            </h5>

            <div className="d-flex gap-2">
              <Badge bg="success">
                {onlineCount} en ligne
              </Badge>

              <Badge bg="secondary">
                {members.length} membre(s)
              </Badge>
            </div>
          </div>

          <p className="text-muted small">
            Cliquez sur le nom d'un collaborateur pour ouvrir sa discussion privée.
          </p>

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
                  <th>Présence</th>
                </tr>
              </thead>

              <tbody>
                {members.map((member) => {
                  const user = member.userId;

                  const userId = user?._id?.toString();

                  const isOnline = userId
                    ? onlineUserIds.includes(userId)
                    : false;

                  const isOpening = openingUserId === userId;

                  return (
                    <tr key={member._id}>

                      {/* COLLABORATEUR */}
                      <td>
                        <div className="d-flex align-items-center gap-2">

                          {user?.avatar ? (
                            <img
                              src={user.avatar}
                              alt={user.name || "Avatar"}
                              className="rounded-circle"
                              width="40"
                              height="40"
                              style={{ objectFit: "cover" }}
                            />
                          ) : (
                            <div
                              className="rounded-circle bg-primary-subtle text-primary d-flex align-items-center justify-content-center"
                              style={{
                                width: 40,
                                height: 40,
                                fontWeight: "bold",
                                flexShrink: 0,
                              }}
                            >
                              {user?.name?.charAt(0).toUpperCase() || "U"}
                            </div>
                          )}

                          <Button
                            variant="link"
                            className="p-0 text-decoration-none text-start fw-semibold"
                            disabled={
                              !onOpenPrivateDiscussion ||
                              openingUserId !== null
                            }
                            onClick={() => handleOpenDiscussion(member)}
                            title="Ouvrir une discussion privée"
                          >
                            {isOpening ? (
                              <Spinner
                                animation="border"
                                size="sm"
                              />
                            ) : (
                              user?.name || "Utilisateur inconnu"
                            )}
                          </Button>
                        </div>
                      </td>

                      {/* EMAIL */}
                      <td>{user?.email || "—"}</td>

                      {/* RÔLE */}
                      <td>
                        <Badge
                          bg={
                            member.role === "admin"
                              ? "success"
                              : member.role === "consultant"
                              ? "info"
                              : "secondary"
                          }
                        >
                          {member.role === "admin"
                            ? "Administrateur"
                            : member.role === "consultant"
                            ? "Consultant"
                            : "Membre"}
                        </Badge>
                      </td>

                      {/* DATE D'AJOUT */}
                      <td>
                        {member.joinedAt
                          ? new Date(
                              member.joinedAt
                            ).toLocaleDateString("fr-FR")
                          : "—"}
                      </td>

                      {/* PRÉSENCE EN TEMPS RÉEL */}
                      <td>
                        <Badge
                          bg={isOnline ? "success" : "secondary"}
                          className="px-3 py-2"
                        >
                          <i
                            className={`bi bi-circle-fill me-2 ${
                              isOnline
                                ? "text-white"
                                : "text-light"
                            }`}
                            style={{ fontSize: "7px" }}
                          ></i>

                          {isOnline ? "En ligne" : "Hors ligne"}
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

      {/* FENÊTRE D'AJOUT DE MEMBRE */}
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
