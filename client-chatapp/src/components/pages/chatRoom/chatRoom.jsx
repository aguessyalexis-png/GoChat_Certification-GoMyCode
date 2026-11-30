import React, { useEffect, useState, useCallback } from "react";
import { useLocation, useNavigate } from "react-router-dom";

import {
  Card,
  Alert,
  Spinner,
  Button,
  Badge,
  Nav,
} from "react-bootstrap";

import { connectSocket } from "../../../Services/socketService";

import {
  getMyConversations,
  getAvailableConversations,
  createConversation,
  joinConversation,
  leaveConversation,
  getOrganizationConversationRequests,
  getConversationRequests,
  respondToConversationRequest,
  getOrCreatePrivateConversation,
} from "../../../Services/conversationService";

import {
  getMyOrganizations,
  getOrganizationMembers,
  getOrganizationRequests,
  respondToOrganizationRequest,
} from "../../../Services/organizationService";

import ChatRoomList from "./ChatRoomList";
import CreateChatRoomForm from "./CreateChatRoomForm";
import OrganizationSelector from "./OrganizationSelector";
import OrganizationMembers from "../organization/OrganizationMembers";

function ChatRoom() {
  const location = useLocation();
  const navigate = useNavigate();

  const organizationFromHome = location.state || {};

  // ==========================================
  // UTILISATEUR CONNECTÉ
  // ==========================================

  const [currentUserId] = useState(() => {
    try {
      const user = JSON.parse(localStorage.getItem("user") || "{}");
      return user._id || user.id || "";
    } catch {
      return "";
    }
  });

  // ==========================================
  // ÉTATS PRINCIPAUX
  // ==========================================

  const [organizationId, setOrganizationId] = useState(
    organizationFromHome.organizationId || ""
  );

  const [currentUserRole, setCurrentUserRole] = useState(
    organizationFromHome.role || ""
  );

  const [conversations, setConversations] = useState([]);
  const [availableConversations, setAvailableConversations] = useState([]);
  const [organizationMembers, setOrganizationMembers] = useState([]);

  const [sentOrganizationRequests, setSentOrganizationRequests] = useState([]);
  const [receivedOrganizationRequests, setReceivedOrganizationRequests] = useState([]);

  const [sentConversationRequests, setSentConversationRequests] = useState([]);
  const [receivedConversationRequests, setReceivedConversationRequests] = useState([]);

  const [selectedConversation, setSelectedConversation] = useState(null);

  // Discussions privées créées ou ouvertes pendant la session.
  const [privateConversations, setPrivateConversations] = useState([]);
  const [selectedPrivateConversation, setSelectedPrivateConversation] =
    useState(null);
  const [privateLoading, setPrivateLoading] = useState(false);

  const [activeSection, setActiveSection] = useState("private");

  const [loading, setLoading] = useState(false);
  const [loadingMembers, setLoadingMembers] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Présence organisée par organisation :
  // { organizationId: [userId1, userId2] }
  const [presenceByOrganization, setPresenceByOrganization] = useState({});

  // ==========================================
  // CHANGEMENT D'ORGANISATION
  // ==========================================

  const handleOrganizationChange = useCallback((organization) => {
    const nextOrganizationId = organization?.organizationId || "";

    setOrganizationId(nextOrganizationId);
    setCurrentUserRole(organization?.role || "");

    setConversations([]);
    setAvailableConversations([]);
    setOrganizationMembers([]);

    setSentOrganizationRequests([]);
    setReceivedOrganizationRequests([]);
    setSentConversationRequests([]);
    setReceivedConversationRequests([]);

    setSelectedConversation(null);
    setPrivateConversations([]);
    setSelectedPrivateConversation(null);

    setError("");
    setSuccess("");
    setActiveSection("mine");
  }, []);

  // ==========================================
  // PRÉSENCE EN TEMPS RÉEL SOCKET.IO
  // ==========================================

  useEffect(() => {
    if (!organizationId) return;

    let socket;

    const handleConnectionReady = (data) => {
      const organizations = data.onlineUsersByOrganization || [];

      setPresenceByOrganization((previous) => {
        const updated = { ...previous };

        organizations.forEach((organization) => {
          updated[organization.organizationId] = (
            organization.users || []
          ).map((user) => user.id);
        });

        return updated;
      });
    };

    const handlePresenceUpdate = (data) => {
      if (!data.organizationId) return;

      setPresenceByOrganization((previous) => ({
        ...previous,
        [data.organizationId]: (data.users || []).map(
          (user) => user.id
        ),
      }));
    };

    const handleUserOnline = (user) => {
      if (!user.organizationId || !user.id) return;

      setPresenceByOrganization((previous) => {
        const current = previous[user.organizationId] || [];

        if (current.includes(user.id)) {
          return previous;
        }

        return {
          ...previous,
          [user.organizationId]: [...current, user.id],
        };
      });
    };

    const handleUserOffline = (user) => {
      if (!user.organizationId || !user.id) return;

      setPresenceByOrganization((previous) => ({
        ...previous,
        [user.organizationId]: (
          previous[user.organizationId] || []
        ).filter((id) => id !== user.id),
      }));
    };

    const handleSocketError = (err) => {
      console.error(
        "Erreur de connexion Socket.IO :",
        err.message
      );
    };

    try {
      socket = connectSocket();

      socket.on("connection:ready", handleConnectionReady);
      socket.on("presence:update", handlePresenceUpdate);
      socket.on("user:online", handleUserOnline);
      socket.on("user:offline", handleUserOffline);
      socket.on("connect_error", handleSocketError);

      if (socket.connected) {
        socket.emit("presence:request");
      }
    } catch (err) {
      console.error(
        "Impossible de connecter Socket.IO :",
        err.message
      );
    }

    return () => {
      if (socket) {
        socket.off("connection:ready", handleConnectionReady);
        socket.off("presence:update", handlePresenceUpdate);
        socket.off("user:online", handleUserOnline);
        socket.off("user:offline", handleUserOffline);
        socket.off("connect_error", handleSocketError);
      }
    };
  }, [organizationId]);

  // ==========================================
  // CHARGEMENT DES SALONS DE L'UTILISATEUR
  // ==========================================

  const loadMyConversations = useCallback(async () => {
    if (!organizationId) return;

    const data = await getMyConversations(organizationId);
    const memberships = data.conversations || [];

    setConversations(
      memberships
        .filter((item) => item.status === "active")
        .map((item) => ({
          ...item.conversation,
          membershipRole: item.role,
          membershipStatus: item.status,
        }))
        .filter((item) => item._id)
    );

    setSentConversationRequests(
      memberships
        .filter((item) => item.status === "pending")
        .map((item) => ({
          ...item,
          conversation: item.conversation,
        }))
        .filter((item) => item.conversation?._id)
    );
  }, [organizationId]);

  // ==========================================
  // CHARGEMENT DES SALONS DISPONIBLES
  // ==========================================

  const loadAvailableConversations = useCallback(async () => {
    if (!organizationId) return;

    const data = await getAvailableConversations(organizationId);
    setAvailableConversations(data.conversations || []);
  }, [organizationId]);

  // ==========================================
  // CHARGEMENT DES MEMBRES
  // ==========================================

  const loadOrganizationMembers = useCallback(async () => {
    if (!organizationId) return;

    try {
      setLoadingMembers(true);

      const data = await getOrganizationMembers(organizationId);

      const members = (data.members || []).filter(
        (member) =>
          member.status === "active" &&
          member.userId &&
          member.userId._id
      );

      setOrganizationMembers(members);
    } finally {
      setLoadingMembers(false);
    }
  }, [organizationId]);

  // ==========================================
  // CHARGEMENT DES DEMANDES
  // ==========================================

  const loadRequests = useCallback(async () => {
    if (!organizationId) return;

    const organizationsData = await getMyOrganizations();

    const pendingOrganizations = (
      organizationsData.organizations || []
    ).filter((membership) => {
      const org = membership.organizationId;
      const id = typeof org === "object" ? org?._id : org;

      return (
        membership.status === "pending" &&
        id === organizationId
      );
    });

    setSentOrganizationRequests(pendingOrganizations);

    if (currentUserRole === "admin") {
      const orgRequests = await getOrganizationRequests(organizationId);

      setReceivedOrganizationRequests(
        orgRequests.requests || []
      );

      const roomRequests =
        await getOrganizationConversationRequests(organizationId);

      setReceivedConversationRequests(
        roomRequests.requests || []
      );
    } else {
      setReceivedOrganizationRequests([]);

      const mine = await getMyConversations(organizationId);

      const adminRooms = (mine.conversations || []).filter(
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

      const requests = results.flatMap(
        (result) => result.requests || []
      );

      setReceivedConversationRequests(requests);
    }
  }, [organizationId, currentUserRole]);

  // ==========================================
  // CHARGEMENT GÉNÉRAL
  // ==========================================

  useEffect(() => {
    if (!organizationId) return;

    let cancelled = false;

    const loadWorkspace = async () => {
      try {
        setLoading(true);
        setError("");

        await Promise.all([
          loadMyConversations(),
          loadAvailableConversations(),
          loadOrganizationMembers(),
          loadRequests(),
        ]);
      } catch (err) {
        if (!cancelled) {
          setError(
            err.message || "Erreur de chargement de l'espace."
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    loadWorkspace();

    return () => {
      cancelled = true;
    };
  }, [
    organizationId,
    currentUserRole,
    loadMyConversations,
    loadAvailableConversations,
    loadOrganizationMembers,
    loadRequests,
  ]);

  // ==========================================
  // CRÉATION D'UN SALON
  // ==========================================

  const handleCreateRoom = async (newRoom) => {
    try {
      setError("");
      setSuccess("");

      const data = await createConversation({
        ...newRoom,
        organizationId,
      });

      const createdRoom = data.conversation;

      if (!createdRoom?._id) {
        throw new Error(
          "Le serveur n'a pas retourné le salon créé."
        );
      }

      await loadMyConversations();
      await loadAvailableConversations();

      setSelectedConversation(createdRoom);
      setSuccess("Le salon a été créé avec succès.");
    } catch (err) {
      setError(err.message || "Impossible de créer le salon.");
      throw err;
    }
  };

  // ==========================================
  // OUVRIR OU CRÉER UNE DISCUSSION PRIVÉE
  // ==========================================

  const handleOpenPrivateDiscussion = async (member) => {
    const targetUserId = member?.userId?._id || member?._id;

    if (!targetUserId || !organizationId) {
      setError("Impossible d'identifier le membre sélectionné.");
      return;
    }

    if (targetUserId === currentUserId) {
      setError("Vous ne pouvez pas ouvrir une discussion avec vous-même.");
      return;
    }

    try {
      setPrivateLoading(true);
      setError("");
      setSuccess("");

      const data = await getOrCreatePrivateConversation(
        targetUserId,
        organizationId
      );

      const privateConversation = data.conversation;

      if (!privateConversation?._id) {
        throw new Error(
          "Le serveur n'a pas retourné la discussion privée."
        );
      }

      setPrivateConversations((previous) => {
        const alreadyExists = previous.some(
          (item) => item._id === privateConversation._id
        );

        return alreadyExists
          ? previous.map((item) =>
              item._id === privateConversation._id
                ? privateConversation
                : item
            )
          : [privateConversation, ...previous];
      });

      setSelectedPrivateConversation(privateConversation);
      setSelectedConversation(null);
      setActiveSection("private");

      setSuccess(
        data.created
          ? "Votre espace de discussion privée a été créé."
          : "Votre espace de discussion privée est disponible."
      );
    } catch (err) {
      setError(
        err.message || "Impossible d'ouvrir la discussion privée."
      );
    } finally {
      setPrivateLoading(false);
    }
  };

  // ==========================================
  // REJOINDRE UN SALON
  // ==========================================

  const handleJoinConversation = async (conversationId) => {
    try {
      setActionLoading(true);
      setError("");
      setSuccess("");

      const data = await joinConversation(conversationId);

      await loadMyConversations();
      await loadAvailableConversations();

      setSuccess(
        data.message || "Votre demande a été enregistrée."
      );
    } catch (err) {
      setError(
        err.message || "Impossible de rejoindre ce salon."
      );
    } finally {
      setActionLoading(false);
    }
  };

  // ==========================================
  // QUITTER UN SALON
  // ==========================================

  const handleLeaveConversation = async (conversationId) => {
    if (!window.confirm("Voulez-vous vraiment quitter ce salon ?")) {
      return;
    }

    try {
      setActionLoading(true);
      setError("");

      const data = await leaveConversation(conversationId);

      setSelectedConversation(null);

      await loadMyConversations();
      await loadAvailableConversations();

      setSuccess(data.message || "Vous avez quitté le salon.");
    } catch (err) {
      setError(
        err.message || "Impossible de quitter ce salon."
      );
    } finally {
      setActionLoading(false);
    }
  };

  // ==========================================
  // TRAITER UNE DEMANDE D'ORGANISATION
  // ==========================================

  const handleOrganizationRequest = async (userId, decision) => {
    try {
      setActionLoading(true);
      setError("");
      setSuccess("");

      const backendDecision =
        decision === "accepted" ? "active" : "rejected";

      await respondToOrganizationRequest(
        organizationId,
        userId,
        backendDecision
      );

      await loadRequests();
      await loadOrganizationMembers();

      setSuccess(
        decision === "accepted"
          ? "Demande d'adhésion acceptée."
          : "Demande d'adhésion refusée."
      );
    } catch (err) {
      setError(
        err.message || "Impossible de traiter la demande."
      );
    } finally {
      setActionLoading(false);
    }
  };

  // ==========================================
  // TRAITER UNE DEMANDE DE SALON
  // ==========================================

  const handleConversationRequest = async (
    conversationId,
    userId,
    decision
  ) => {
    try {
      setActionLoading(true);
      setError("");
      setSuccess("");

      await respondToConversationRequest(
        conversationId,
        userId,
        decision
      );

      await loadRequests();

      setSuccess(
        decision === "accepted"
          ? "Demande au salon acceptée."
          : "Demande au salon refusée."
      );
    } catch (err) {
      setError(
        err.message || "Impossible de traiter la demande."
      );
    } finally {
      setActionLoading(false);
    }
  };

  // ==========================================
  // RETOUR AUX ORGANISATIONS
  // ==========================================

  const handleBackToOrganizations = () => {
    navigate("/organizations");
  };

  // ==========================================
  // AFFICHER UNE DEMANDE DE SALON
  // ==========================================

  const renderConversationRequest = (request) => {
    const user = request.userId;
    const room = request.conversationId;

    if (!user || !room) return null;

    return (
      <Card key={request._id} className="mb-2">
        <Card.Body className="d-flex justify-content-between align-items-center flex-wrap gap-2">
          <div>
            <strong>{user.name}</strong>
            <div className="text-muted small">{user.email}</div>
            <div className="small">
              Demande pour : <strong>{room.title}</strong>
            </div>
          </div>

          <div className="d-flex gap-2">
            <Button
              size="sm"
              variant="success"
              disabled={actionLoading}
              onClick={() =>
                handleConversationRequest(
                  room._id,
                  user._id,
                  "accepted"
                )
              }
            >
              Accepter
            </Button>

            <Button
              size="sm"
              variant="outline-danger"
              disabled={actionLoading}
              onClick={() =>
                handleConversationRequest(
                  room._id,
                  user._id,
                  "rejected"
                )
              }
            >
              Refuser
            </Button>
          </div>
        </Card.Body>
      </Card>
    );
  };

  // ==========================================
  // AFFICHER UNE DEMANDE D'ORGANISATION
  // ==========================================

  const renderOrganizationRequest = (request) => {
    const user = request.userId;

    if (!user) return null;

    return (
      <Card key={request._id} className="mb-2">
        <Card.Body className="d-flex justify-content-between align-items-center flex-wrap gap-2">
          <div>
            <strong>{user.name}</strong>
            <div className="text-muted small">{user.email}</div>
            <Badge bg="info">Organisation</Badge>
          </div>

          <div className="d-flex gap-2">
            <Button
              size="sm"
              variant="success"
              disabled={actionLoading}
              onClick={() =>
                handleOrganizationRequest(user._id, "accepted")
              }
            >
              Accepter
            </Button>

            <Button
              size="sm"
              variant="outline-danger"
              disabled={actionLoading}
              onClick={() =>
                handleOrganizationRequest(user._id, "rejected")
              }
            >
              Refuser
            </Button>
          </div>
        </Card.Body>
      </Card>
    );
  };

  // ==========================================
  // RENDU
  // ==========================================

  return (
    <div className="chat-room-container">

      {/* EN-TÊTE */}
      <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-4">
        <div>
          <h3>Mon espace de travail</h3>
          <p className="text-muted mb-0">
            Gérez vos salons et vos collaborateurs.
          </p>
        </div>

        <Button
          variant="outline-secondary"
          size="sm"
          onClick={handleBackToOrganizations}
        >
          <i className="bi bi-arrow-left me-2"></i>
          Mes entreprises
        </Button>
      </div>

      {/* SÉLECTEUR D'ORGANISATION */}
      <div className="mb-4">
        <OrganizationSelector
          onOrganizationChange={handleOrganizationChange}
          initialOrganizationId={
            organizationFromHome.organizationId || ""
          }
        />
      </div>

      {!organizationId ? (
        <Alert variant="info">
          Veuillez sélectionner une entreprise.
        </Alert>
      ) : (
        <>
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

          {/* NAVIGATION */}
          <Nav
            variant="tabs"
            activeKey={activeSection}
            onSelect={(key) => {
              if (key) {
                setActiveSection(key);
                setSelectedConversation(null);
                setSelectedPrivateConversation(null);
              }
            }}
            className="mb-4"
          >
            <Nav.Item>
              <Nav.Link eventKey="private">
                💬 Discussions instantanées
                <Badge bg="primary" className="ms-2">
                  {privateConversations.length}
                </Badge>
              </Nav.Link>
            </Nav.Item>

            <Nav.Item>
              <Nav.Link eventKey="mine">
                👥 Mes salons
                <Badge bg="primary" className="ms-2">
                  {conversations.length}
                </Badge>
              </Nav.Link>
            </Nav.Item>

            <Nav.Item>
              <Nav.Link eventKey="discover">
                🔎 Découvrir
              </Nav.Link>
            </Nav.Item>

            <Nav.Item>
              <Nav.Link eventKey="requests">
                📩 Mes demandes
                <Badge bg="warning" text="dark" className="ms-2">
                  {sentOrganizationRequests.length +
                    sentConversationRequests.length +
                    receivedOrganizationRequests.length +
                    receivedConversationRequests.length}
                </Badge>
              </Nav.Link>
            </Nav.Item>

            <Nav.Item>
              <Nav.Link eventKey="members">
                🧑‍🤝‍🧑 Membres
              </Nav.Link>
            </Nav.Item>
          </Nav>

          {loading ? (
            <div className="text-center p-5">
              <Spinner animation="border" />
              <p className="text-muted mt-2">
                Chargement de l'espace...
              </p>
            </div>
          ) : (
            <>
              {/* DISCUSSIONS INSTANTANÉES */}
              {activeSection === "private" && (
                <div className="row g-4">
                  <div className="col-lg-5">
                    <Card className="p-3 h-100">
                      <h5 className="mb-3">
                        💬 Discussions instantanées
                      </h5>

                      {privateLoading ? (
                        <div className="text-center p-4">
                          <Spinner animation="border" />
                        </div>
                      ) : privateConversations.length === 0 ? (
                        <Alert variant="info">
                          Aucune discussion privée pour le moment.
                          <br />
                          Rendez-vous dans « Membres » pour démarrer
                          une discussion.
                        </Alert>
                      ) : (
                        privateConversations.map((conversation) => (
                          <Card
                            key={conversation._id}
                            className={`mb-2 ${
                              selectedPrivateConversation?._id === conversation._id
                                ? "border-primary"
                                : ""
                            }`}
                          >
                            <Card.Body
                              className="d-flex align-items-center gap-2"
                              role="button"
                              onClick={() =>
                                setSelectedPrivateConversation(conversation)
                              }
                            >
                              <div
                                className="rounded-circle bg-primary-subtle text-primary d-flex align-items-center justify-content-center"
                                style={{
                                  width: 40,
                                  height: 40,
                                  flexShrink: 0,
                                }}
                              >
                                💬
                              </div>

                              <div>
                                <strong>Discussion privée</strong>
                                <div className="text-muted small">
                                  Espace réservé à deux membres
                                </div>
                              </div>
                            </Card.Body>
                          </Card>
                        ))
                      )}
                    </Card>
                  </div>

                  <div className="col-lg-7">
                    <Card className="p-4 h-100">
                      {selectedPrivateConversation ? (
                        <>
                          <h5>🔒 Discussion privée</h5>

                          <p className="text-muted mb-3">
                            Votre espace de discussion privée est créé et
                            accessible.
                          </p>

                          <Alert variant="secondary" className="mb-0">
                            L'échange de messages sera ajouté dans une
                            prochaine étape.
                          </Alert>
                        </>
                      ) : (
                        <div className="text-center text-muted p-4">
                          <div className="fs-2 mb-2">💬</div>
                          <h5>Vos discussions instantanées</h5>
                          <p className="mb-0">
                            Sélectionnez une discussion ou rendez-vous dans
                            « Membres » pour en créer une nouvelle.
                          </p>
                        </div>
                      )}
                    </Card>
                  </div>
                </div>
              )}

              {/* MES SALONS */}
              {activeSection === "mine" && (
                <div className="row g-4">
                  <div className="col-lg-7">
                    <Card className="p-3 h-100">
                      <h5 className="mb-3">
                        👥 Mes salons ({conversations.length})
                      </h5>

                      <ChatRoomList
                        conversations={conversations}
                        onSelect={setSelectedConversation}
                      />

                      {selectedConversation && (
                        <Card className="mt-3">
                          <Card.Body>
                            <h6>{selectedConversation.title}</h6>

                            <p className="text-muted">
                              {selectedConversation.description ||
                                "Aucune description."}
                            </p>

                            <Button
                              size="sm"
                              variant="outline-danger"
                              disabled={actionLoading}
                              onClick={() =>
                                handleLeaveConversation(
                                  selectedConversation._id
                                )
                              }
                            >
                              Quitter ce salon
                            </Button>
                          </Card.Body>
                        </Card>
                      )}
                    </Card>
                  </div>

                  <div className="col-lg-5">
                    <Card className="p-3">
                      <CreateChatRoomForm
                        onCreateRoom={handleCreateRoom}
                        organizationMembers={organizationMembers}
                        currentUserId={currentUserId}
                        loadingMembers={loadingMembers}
                      />
                    </Card>
                  </div>
                </div>
              )}

              {/* DÉCOUVRIR */}
              {activeSection === "discover" && (
                <Card className="p-3">
                  <h5>🔎 Découvrir les salons</h5>

                  <p className="text-muted">
                    Rejoignez les salons ouverts aux membres de votre organisation.
                  </p>

                  {availableConversations.length === 0 ? (
                    <Alert variant="info">
                      Aucun salon disponible pour le moment.
                    </Alert>
                  ) : (
                    availableConversations.map((room) => (
                      <Card key={room._id} className="mb-2">
                        <Card.Body className="d-flex justify-content-between align-items-center flex-wrap gap-2">
                          <div>
                            <strong>{room.title}</strong>

                            <p className="text-muted small mb-1">
                              {room.description || "Aucune description."}
                            </p>

                            <Badge
                              bg={
                                room.accessMode === "open"
                                  ? "success"
                                  : "warning"
                              }
                            >
                              {room.accessMode === "open"
                                ? "Accès libre"
                                : "Après approbation"}
                            </Badge>
                          </div>

                          <Button
                            size="sm"
                            variant="primary"
                            disabled={actionLoading}
                            onClick={() =>
                              handleJoinConversation(room._id)
                            }
                          >
                            Rejoindre
                          </Button>
                        </Card.Body>
                      </Card>
                    ))
                  )}
                </Card>
              )}

              {/* MES DEMANDES */}
              {activeSection === "requests" && (
                <div className="row g-4">
                  <div className="col-lg-6">
                    <Card className="p-3 h-100">
                      <h5>📩 Demandes envoyées</h5>

                      <h6 className="mt-3">Organisations</h6>

                      {sentOrganizationRequests.map((request) => (
                        <Card key={request._id} className="mb-2">
                          <Card.Body>
                            <strong>
                              {request.organizationId?.name ||
                                "Organisation"}
                            </strong>

                            <Badge
                              bg="warning"
                              text="dark"
                              className="ms-2"
                            >
                              En attente
                            </Badge>
                          </Card.Body>
                        </Card>
                      ))}

                      <h6 className="mt-3">Salons</h6>

                      {sentConversationRequests.map((request) => (
                        <Card key={request._id} className="mb-2">
                          <Card.Body>
                            <strong>
                              {request.conversation?.title}
                            </strong>

                            <Badge
                              bg="warning"
                              text="dark"
                              className="ms-2"
                            >
                              En attente
                            </Badge>
                          </Card.Body>
                        </Card>
                      ))}

                      {sentOrganizationRequests.length === 0 &&
                        sentConversationRequests.length === 0 && (
                          <p className="text-muted">
                            Vous n'avez aucune demande en attente.
                          </p>
                        )}
                    </Card>
                  </div>

                  <div className="col-lg-6">
                    <Card className="p-3 h-100">
                      <h5>📥 Demandes reçues</h5>

                      {currentUserRole === "admin" && (
                        <>
                          <h6 className="mt-3">
                            Adhésion à l'organisation
                          </h6>

                          {receivedOrganizationRequests.map(
                            renderOrganizationRequest
                          )}
                        </>
                      )}

                      <h6 className="mt-3">Adhésion aux salons</h6>

                      {receivedConversationRequests.map(
                        renderConversationRequest
                      )}

                      {receivedOrganizationRequests.length === 0 &&
                        receivedConversationRequests.length === 0 && (
                          <p className="text-muted">
                            Aucune demande reçue.
                          </p>
                        )}
                    </Card>
                  </div>
                </div>
              )}

              {/* MEMBRES ET PRÉSENCE */}
              {activeSection === "members" && (
                <OrganizationMembers
                  organizationId={organizationId}
                  currentUserRole={currentUserRole}
                  onlineUserIds={
                    presenceByOrganization[organizationId] || []
                  }
                  onOpenPrivateDiscussion={handleOpenPrivateDiscussion}
                />
              )}
            </>
          )}
        </>
      )}
    </div>
  );
}

export default ChatRoom;