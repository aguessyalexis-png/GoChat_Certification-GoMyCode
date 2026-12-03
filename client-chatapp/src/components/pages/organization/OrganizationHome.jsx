
import React, { useEffect, useState } from "react";
import {
  Container,
  Row,
  Col,
  Card,
  Button,
  Spinner,
  Alert,
  Badge,
} from "react-bootstrap";
import { useNavigate, useLocation } from "react-router-dom";

import { getMyOrganizations, getOrganizationRequests } from "../../../Services/organizationService";

import {
  getMyConversations,
  getMyPrivateConversations,
  getOrganizationConversationRequests,
  getConversationRequests,
} from "../../../Services/conversationService";

import { connectSocket } from "../../../Services/socketService";
import {
  playRequestSound,
  unlockNotificationSound
} from "../../../Services/notificationSoundService";

import Footer from "../../common/Footer";

function OrganizationHome() {
  const navigate = useNavigate();
  const location = useLocation();

  const [organizations, setOrganizations] = useState([]);
  const [organizationCounters, setOrganizationCounters] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [user] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("user") || "{}");
    } catch {
      return {};
    }
  });

  // ==========================================
  // NOTIFICATIONS DES NOUVELLES DEMANDES
  // ==========================================

  useEffect(() => {
    let socket;

    const handleNewRequest = (request) => {
      console.log("Nouvelle demande reçue :", request);
      playRequestSound();
    };

    try {
      socket = connectSocket();

      socket.on("organization:request:new", handleNewRequest);
      socket.on("conversation:request:new", handleNewRequest);
    } catch (error) {
      console.error(
        "Erreur de connexion aux notifications :",
        error
      );
    }

    return () => {
      if (socket) {
        socket.off("organization:request:new", handleNewRequest);
        socket.off("conversation:request:new", handleNewRequest);
      }
    };
  }, []);

  // ==========================================
// DÉVERROUILLAGE DU SON
// ==========================================

useEffect(() => {
  const unlockAudio = () => {
    unlockNotificationSound();
  };

  window.addEventListener("pointerdown", unlockAudio, { once: true });
  window.addEventListener("keydown", unlockAudio, { once: true });

  return () => {
    window.removeEventListener("pointerdown", unlockAudio);
    window.removeEventListener("keydown", unlockAudio);
  };
}, []);

  // ==========================================
  // CHARGEMENT DES COMPTEURS PAR ORGANISATION
  // ==========================================

  const loadOrganizationCounters = async (
    activeOrganizations,
    allMemberships
  ) => {
    const counters = {};

    await Promise.all(
      activeOrganizations.map(async (membership) => {
        const organization =
          membership.organizationId;

        const organizationId =
          typeof organization === "object"
            ? organization?._id
            : organization;

        const role = membership.role;

        if (!organizationId) return;

        try {
          // Charger les discussions privées et les salons
          const [privateData, roomData] = await Promise.all([
            getMyPrivateConversations(organizationId),
            getMyConversations(organizationId),
          ]);

          const privateConversations =
            privateData.conversations || [];

          const roomMemberships =
            roomData.conversations || [];

          // ==================================
          // TOTAL DES MESSAGES NON LUS
          // ==================================

          const privateUnread = privateConversations.reduce(
            (total, conversation) =>
              total + Number(conversation.unreadCount || 0),
            0
          );

          const roomUnread = roomMemberships
            .filter((item) => item.status === "active")
            .reduce(
              (total, item) =>
                total + Number(item.unreadCount || 0),
              0
            );

          const unreadMessages = privateUnread + roomUnread;

          // ==================================
          // DEMANDES EN ATTENTE
          // ==================================

          // Demandes d'adhésion envoyées
          const sentOrganizationRequests = allMemberships.filter(
            (item) => {
              const org = item.organizationId;
              const id =
                typeof org === "object" ? org?._id : org;

              return (
                item.status === "pending" &&
                String(id) === String(organizationId)
              );
            }
          );

          // Demandes de salons envoyées
          const sentRoomRequests = roomMemberships.filter(
            (item) => item.status === "pending"
          );

          let receivedOrganizationRequests = [];
          let receivedRoomRequests = [];

          if (role === "admin") {
            // Demandes d'adhésion reçues
            const organizationRequestsData =
              await getOrganizationRequests(organizationId);

            receivedOrganizationRequests =
              organizationRequestsData.requests || [];

            // Demandes de salons reçues
            const roomRequestsData =
              await getOrganizationConversationRequests(organizationId);

            receivedRoomRequests =
              roomRequestsData.requests || [];
          } else {
            // Pour un membre : demandes reçues dans ses salons administrés
            const adminRooms = roomMemberships.filter(
              (item) =>
                item.status === "active" &&
                item.role === "admin" &&
                item.conversation?._id
            );

            const results = await Promise.all(
              adminRooms.map((item) =>
                getConversationRequests(item.conversation._id)
              )
            );

            receivedRoomRequests = results.flatMap(
              (result) => result.requests || []
            );
          }

          const totalRequests =
            sentOrganizationRequests.length +
            sentRoomRequests.length +
            receivedOrganizationRequests.length +
            receivedRoomRequests.length;

          counters[organizationId] = {
            unreadMessages,
            totalRequests,
          };
        } catch (err) {
          console.error(
            `Erreur de chargement des compteurs pour ${organizationId} :`,
            err
          );

          counters[organizationId] = {
            unreadMessages: 0,
            totalRequests: 0,
          };
        }
      })
    );

    setOrganizationCounters(counters);
  };

  // ==========================================
  // CHARGEMENT DES ENTREPRISES
  // ==========================================

  useEffect(() => {
    let cancelled = false;

    const fetchOrganizations = async () => {
      try {
        const data = await getMyOrganizations();

        const allMemberships = data.organizations || [];

        const activeOrganizations = allMemberships.filter(
          (item) => item.status === "active"
        );

        if (!cancelled) {
          setOrganizations(activeOrganizations);
        }

        await loadOrganizationCounters(
          activeOrganizations,
          allMemberships
        );

      } catch (err) {
        if (!cancelled) {
          setError(
            err.message || "Impossible de charger vos entreprises."
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    fetchOrganizations();

    return () => {
      cancelled = true;
    };
  }, []);

  // ==========================================
  // DÉCONNEXION
  // ==========================================

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    navigate("/", { replace: true });
  };

  // ==========================================
  // RENDU
  // ==========================================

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

            {organizations.slice(0, 3).map((membership) => {
              const organization = membership.organizationId;

              const organizationId =
                typeof organization === "object"
                  ? organization?._id
                  : organization;

              const organizationName =
                typeof organization === "object"
                  ? organization?.name
                  : "Entreprise";

              const counters =
                organizationCounters[organizationId] || {
                  unreadMessages: 0,
                  totalRequests: 0,
                };

              return (
                <Col md={4} key={membership._id}>
                  <Card className="h-100 shadow-sm border-0">
                    <Card.Body>

                      <h5>{organizationName}</h5>

                      <p className="text-muted small mb-3">
                        Rôle : {membership.role}
                      </p>

                      {/* COMPTEURS VERTICAUX */}
                      <div className="d-flex flex-column gap-2 mb-3">

                        <div className="d-flex align-items-center gap-2">
                          <span className="small">
                            Messages non lus
                          </span>

                          <Badge bg="warning" text="dark">
                            {counters.unreadMessages}
                          </Badge>
                        </div>

                        <div className="d-flex align-items-center gap-2">
                          <span className="small">
                            Demandes en attente
                          </span>

                          <Badge bg="info">
                            {counters.totalRequests}
                          </Badge>

                        </div>

                      </div>

                      <Button
                        size="sm"
                        onClick={() =>
                          navigate("/chatrooms", {
                            state: {
                              organizationId,
                              organizationName,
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
              );
            })}

          </Row>
        )}

      </Container>

      <Footer />
    </div>
  );
}

export default OrganizationHome;
