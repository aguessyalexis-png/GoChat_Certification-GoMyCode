import React, { useEffect, useState, useCallback } from "react";
import { useLocation, useNavigate } from "react-router-dom";

import {
  Card,
  Alert,
  Spinner,
  Button,
  Badge,
  Nav,
  Form,
  Modal,
  ListGroup,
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
  getMyPrivateConversations,
  getConversationMessages,
  getConversationMembers,
  deletePrivateConversation,
  deleteConversation,
} from "../../../Services/conversationService";

import {
  getMyOrganizations,
  getOrganizationMembers,
  getOrganizationRequests,
  respondToOrganizationRequest,
} from "../../../Services/organizationService";

import {
  unlockNotificationSound,
  playMessageSound,
  //playRequestSound,
} from "../../../Services/notificationSoundService";

import ChatRoomList from "./ChatRoomList";
import CreateChatRoomForm from "../../common/CreateChatRoomForm";
import OrganizationSelector from "./OrganizationSelector";
import OrganizationMembers from "../organization/OrganizationMembers";
import MessageForm from "./MessageForm";
import Footer from "../../common/Footer";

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
    organizationFromHome.organizationId || "",
  );

  const [currentUserRole, setCurrentUserRole] = useState(
    organizationFromHome.role || "",
  );

  const [conversations, setConversations] = useState([]);
  const [availableConversations, setAvailableConversations] = useState([]);
  const [organizationMembers, setOrganizationMembers] = useState([]);

  const [sentOrganizationRequests, setSentOrganizationRequests] = useState([]);
  const [receivedOrganizationRequests, setReceivedOrganizationRequests] =
    useState([]);

  const [sentConversationRequests, setSentConversationRequests] = useState([]);
  const [receivedConversationRequests, setReceivedConversationRequests] =
    useState([]);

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

  // Gestion des membres d'un salon
  const [showRoomMembers, setShowRoomMembers] = useState(false);
  const [roomMembers, setRoomMembers] = useState([]);
  const [roomMembersLoading, setRoomMembersLoading] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [showCreateRoomForm, setShowCreateRoomForm] = useState(false);

  const [privateSearch, setPrivateSearch] = useState("");
  const [groupSearch, setGroupSearch] = useState("");

  // Présence organisée par organisation :
  // { organizationId: [userId1, userId2] }
  const [presenceByOrganization, setPresenceByOrganization] = useState({});

  useEffect(() => {
    const unlockAudio = () => {
      unlockNotificationSound();
    };

    window.addEventListener("pointerdown", unlockAudio, {
      once: true,
    });

    window.addEventListener("keydown", unlockAudio, {
      once: true,
    });

    return () => {
      window.removeEventListener("pointerdown", unlockAudio);
      window.removeEventListener("keydown", unlockAudio);
    };
  }, []);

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
          updated[organization.organizationId] = (organization.users || []).map(
            (user) => user.id,
          );
        });

        return updated;
      });
    };

    const handlePresenceUpdate = (data) => {
      if (!data.organizationId) return;

      setPresenceByOrganization((previous) => ({
        ...previous,
        [data.organizationId]: (data.users || []).map((user) => user.id),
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
        [user.organizationId]: (previous[user.organizationId] || []).filter(
          (id) => id !== user.id,
        ),
      }));
    };

    const handleSocketError = (err) => {
      console.error("Erreur de connexion Socket.IO :", err.message);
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
      console.error("Impossible de connecter Socket.IO :", err.message);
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
  // NOTIFICATIONS DES NOUVEAUX MESSAGES
  // ==========================================

  useEffect(() => {
    if (!organizationId) return;

    let socket;

    const handleNewMessage = async (message) => {
      const conversationId =
        message?.conversationId?._id || message?.conversationId;

      const senderId = message?.senderId?._id || message?.senderId;

      if (!conversationId || !senderId) return;

      // Ne pas compter les messages envoyés par l'utilisateur connecté
      if (String(senderId) === String(currentUserId)) return;

      const isPrivateSelected =
        activeSection === "private" &&
        String(selectedPrivateConversation?._id) === String(conversationId);

      const isGroupSelected =
        activeSection === "mine" &&
        String(selectedConversation?._id) === String(conversationId);

      // Si la discussion est ouverte, remettre le compteur à zéro
      if (isPrivateSelected || isGroupSelected) {
        try {
          await getConversationMessages(conversationId);

          setPrivateConversations((previous) =>
            previous.map((conversation) =>
              String(conversation._id) === String(conversationId)
                ? { ...conversation, unreadCount: 0 }
                : conversation,
            ),
          );

          setConversations((previous) =>
            previous.map((conversation) =>
              String(conversation._id) === String(conversationId)
                ? { ...conversation, unreadCount: 0 }
                : conversation,
            ),
          );
        } catch (error) {
          console.error(
            "Erreur lors de la mise à jour des messages lus :",
            error,
          );
        }

        return;
      }

      //Jouer le son si le message concerne une autre discussion
      playMessageSound();

      // Sinon, augmenter le compteur de la discussion privée
      setPrivateConversations((previous) =>
        previous.map((conversation) =>
          String(conversation._id) === String(conversationId)
            ? {
                ...conversation,
                unreadCount: (conversation.unreadCount || 0) + 1,
              }
            : conversation,
        ),
      );

      // Ou augmenter le compteur du salon de groupe
      setConversations((previous) =>
        previous.map((conversation) =>
          String(conversation._id) === String(conversationId)
            ? {
                ...conversation,
                unreadCount: (conversation.unreadCount || 0) + 1,
              }
            : conversation,
        ),
      );
    };

    try {
      socket = connectSocket();
      socket.on("message:new", handleNewMessage);
    } catch (error) {
      console.error("Erreur écoute des nouveaux messages :", error);
    }

    return () => {
      if (socket) {
        socket.off("message:new", handleNewMessage);
      }
    };
  }, [
    organizationId,
    currentUserId,
    activeSection,
    selectedPrivateConversation?._id,
    selectedConversation?._id,
  ]);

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
          unreadCount: item.unreadCount || 0,
        }))
        .filter((item) => item._id),
    );

    setSentConversationRequests(
      memberships
        .filter((item) => item.status === "pending")
        .map((item) => ({
          ...item,
          conversation: item.conversation,
        }))
        .filter((item) => item.conversation?._id),
    );
  }, [organizationId]);

  const loadMyPrivateConversations = useCallback(async () => {
    if (!organizationId) return;

    try {
      const data = await getMyPrivateConversations(organizationId);
      setPrivateConversations(data.conversations || []);
    } catch (error) {
      console.error(
        "Erreur lors du chargement des discussions privées :",
        error,
      );
    }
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
          member.status === "active" && member.userId && member.userId._id,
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

    const pendingOrganizations = (organizationsData.organizations || []).filter(
      (membership) => {
        const org = membership.organizationId;
        const id = typeof org === "object" ? org?._id : org;

        return membership.status === "pending" && id === organizationId;
      },
    );

    setSentOrganizationRequests(pendingOrganizations);

    if (currentUserRole === "admin") {
      const orgRequests = await getOrganizationRequests(organizationId);

      setReceivedOrganizationRequests(orgRequests.requests || []);

      const roomRequests =
        await getOrganizationConversationRequests(organizationId);

      setReceivedConversationRequests(roomRequests.requests || []);
    } else {
      setReceivedOrganizationRequests([]);

      const mine = await getMyConversations(organizationId);

      const adminRooms = (mine.conversations || []).filter(
        (item) =>
          item.status === "active" &&
          item.role === "admin" &&
          item.conversation?._id,
      );

      const results = await Promise.all(
        adminRooms.map((item) =>
          getConversationRequests(item.conversation._id),
        ),
      );

      const requests = results.flatMap((result) => result.requests || []);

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
          loadMyPrivateConversations(),
          loadAvailableConversations(),
          loadOrganizationMembers(),
          loadRequests(),
        ]);
      } catch (err) {
        if (!cancelled) {
          setError(err.message || "Erreur de chargement de l'espace.");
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
    loadMyPrivateConversations,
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
        throw new Error("Le serveur n'a pas retourné le salon créé.");
      }

      await loadMyConversations();
      await loadAvailableConversations();

      setSelectedConversation(createdRoom);
      setShowCreateRoomForm(false);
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
        organizationId,
      );

      const privateConversation = data.conversation;

      if (!privateConversation?._id) {
        throw new Error("Le serveur n'a pas retourné la discussion privée.");
      }

      // Récupérer directement les informations du membre sélectionné
      const participant = member?.userId || member;

      // Enrichir la conversation avec les informations du correspondant
      const enrichedConversation = {
        ...privateConversation,
        otherParticipant: privateConversation.otherParticipant || {
          _id: participant?._id,
          name: participant?.name,
          email: participant?.email,
          avatar: participant?.avatar,
        },
      };

      // Mettre à jour la liste des discussions
      setPrivateConversations((previous) => {
        const alreadyExists = previous.some(
          (item) => item._id === enrichedConversation._id,
        );

        return alreadyExists
          ? previous.map((item) =>
              item._id === enrichedConversation._id
                ? enrichedConversation
                : item,
            )
          : [enrichedConversation, ...previous];
      });

      // Afficher immédiatement la discussion enrichie
      setSelectedPrivateConversation(enrichedConversation);

      setSelectedConversation(null);
      setActiveSection("private");

      setSuccess(
        data.created
          ? "Votre espace de discussion privée a été créé."
          : "Votre espace de discussion privée est disponible.",
      );
    } catch (err) {
      setError(err.message || "Impossible d'ouvrir la discussion privée.");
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

      setSuccess(data.message || "Votre demande a été enregistrée.");
    } catch (err) {
      setError(err.message || "Impossible de rejoindre ce salon.");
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
      setError(err.message || "Impossible de quitter ce salon.");
    } finally {
      setActionLoading(false);
    }
  };

  // ==========================================
  // AFFICHER LES MEMBRES D'UN SALON
  // ==========================================

  const handleShowRoomMembers = async (conversationId) => {
    try {
      setRoomMembersLoading(true);
      setError("");

      const data = await getConversationMembers(conversationId);

      setRoomMembers(data.participants || []);
      setShowRoomMembers(true);
    } catch (err) {
      setError(err.message || "Impossible de récupérer les membres du salon.");
    } finally {
      setRoomMembersLoading(false);
    }
  };

  // ==========================================
  // SUPPRIMER UN SALON
  // ==========================================

  const handleDeleteConversation = async (conversationId) => {
    const confirmed = window.confirm(
      "Voulez-vous vraiment supprimer ce salon ? Cette action le rendra inaccessible à tous ses membres.",
    );

    if (!confirmed) return;

    try {
      setActionLoading(true);
      setError("");
      setSuccess("");

      const data = await deleteConversation(conversationId);

      setSelectedConversation(null);

      await loadMyConversations();
      await loadAvailableConversations();

      setSuccess(data.message || "Salon supprimé avec succès.");
    } catch (err) {
      setError(err.message || "Impossible de supprimer ce salon.");
    } finally {
      setActionLoading(false);
    }
  };

  // ==========================================
  // MASQUER UNE DISCUSSION PRIVÉE
  // ==========================================

  const handleDeletePrivateConversation = async (conversationId) => {
    const confirmed = window.confirm(
      "Voulez-vous retirer cette discussion de votre liste ? L'autre participant conservera son historique.",
    );

    if (!confirmed) return;

    try {
      setActionLoading(true);
      setError("");
      setSuccess("");

      const data = await deletePrivateConversation(conversationId);

      setPrivateConversations((previous) =>
        previous.filter(
          (conversation) => String(conversation._id) !== String(conversationId),
        ),
      );

      if (String(selectedPrivateConversation?._id) === String(conversationId)) {
        setSelectedPrivateConversation(null);
      }

      setSuccess(data.message || "Discussion retirée de votre liste.");
    } catch (err) {
      setError(err.message || "Impossible de retirer cette discussion.");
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

      const backendDecision = decision === "accepted" ? "active" : "rejected";

      await respondToOrganizationRequest(
        organizationId,
        userId,
        backendDecision,
      );

      await loadRequests();
      await loadOrganizationMembers();

      setSuccess(
        decision === "accepted"
          ? "Demande d'adhésion acceptée."
          : "Demande d'adhésion refusée.",
      );
    } catch (err) {
      setError(err.message || "Impossible de traiter la demande.");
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
    decision,
  ) => {
    try {
      setActionLoading(true);
      setError("");
      setSuccess("");

      await respondToConversationRequest(conversationId, userId, decision);

      await loadRequests();

      setSuccess(
        decision === "accepted"
          ? "Demande au salon acceptée."
          : "Demande au salon refusée.",
      );
    } catch (err) {
      setError(err.message || "Impossible de traiter la demande.");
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
                handleConversationRequest(room._id, user._id, "accepted")
              }
            >
              Accepter
            </Button>

            <Button
              size="sm"
              variant="outline-danger"
              disabled={actionLoading}
              onClick={() =>
                handleConversationRequest(room._id, user._id, "rejected")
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
              onClick={() => handleOrganizationRequest(user._id, "accepted")}
            >
              Accepter
            </Button>

            <Button
              size="sm"
              variant="outline-danger"
              disabled={actionLoading}
              onClick={() => handleOrganizationRequest(user._id, "rejected")}
            >
              Refuser
            </Button>
          </div>
        </Card.Body>
      </Card>
    );
  };

  // =======================================================
  // GESTION DES BARRES DE RECHERCHE DE DISCUSSION ET SALON
  // =======================================================

  const filteredPrivateConversations = privateConversations.filter(
    (conversation) =>
      (conversation.otherParticipant?.name || "")
        .toLowerCase()
        .includes(privateSearch.toLowerCase()),
  );

  const filteredConversations = conversations.filter((conversation) => {
    const title = conversation.title || conversation.groupId?.name || "";

    const description = conversation.description || "";

    return (
      title.toLowerCase().includes(groupSearch.toLowerCase()) ||
      description.toLowerCase().includes(groupSearch.toLowerCase())
    );
  });

  // ==========================================
  // RENDU
  // ==========================================

  
return (
  <div className="chatroom-page">
    <div className="chat-room-container">

      {/* BLOC SUPÉRIEUR FIXE */}
      <div className="chatroom-sticky-header">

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
            initialOrganizationId={organizationFromHome.organizationId || ""}
          />
        </div>

        {/* NAVIGATION */}
        {organizationId && (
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
        )}

      </div>

      {/* CONTENU DES SECTIONS */}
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

            {loading ? (
              <div className="text-center p-5">
                <Spinner animation="border" />
                <p className="text-muted mt-2">Chargement de l'espace...</p>
              </div>
            ) : (
              <>
                {/* DISCUSSIONS INSTANTANÉES */}
                {activeSection === "private" && (
                  <div className="row g-4">
                    <div className="col-lg-5">
                      <Card className="p-3 h-100">
                        <h5 className="mb-3">💬 Discussions instantanées</h5>

                        <Form.Control
                          type="search"
                          placeholder="Rechercher une discussion..."
                          className="mb-3"
                          value={privateSearch}
                          onChange={(e) => setPrivateSearch(e.target.value)}
                        />

                        {privateLoading ? (
                          <div className="text-center p-4">
                            <Spinner animation="border" />
                          </div>
                        ) : filteredPrivateConversations.length === 0 ? (
                          <Alert variant="info">
                            Aucune discussion privée pour le moment.
                            <br />
                            Rendez-vous dans « Membres » pour démarrer une
                            discussion.
                          </Alert>
                        ) : (
                          filteredPrivateConversations.map((conversation) => (
                            <Card
                              key={conversation._id}
                              className={`mb-2 ${
                                selectedPrivateConversation?._id ===
                                conversation._id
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
                                {/* AVATAR DU CORRESPONDANT */}
                                <div
                                  className="rounded-circle bg-primary-subtle text-primary d-flex align-items-center justify-content-center overflow-hidden"
                                  style={{
                                    width: 40,
                                    height: 40,
                                    flexShrink: 0,
                                  }}
                                >
                                  {conversation.otherParticipant?.avatar ? (
                                    <img
                                      src={conversation.otherParticipant.avatar}
                                      alt={
                                        conversation.otherParticipant.name ||
                                        "Avatar"
                                      }
                                      style={{
                                        width: "100%",
                                        height: "100%",
                                        objectFit: "cover",
                                      }}
                                    />
                                  ) : (
                                    <strong>
                                      {conversation.otherParticipant?.name
                                        ?.charAt(0)
                                        ?.toUpperCase() || "?"}
                                    </strong>
                                  )}
                                </div>

                                {/* NOM ET BOUTON SUPPRIMER */}
                                <div className="flex-grow-1">
                                  <div className="d-flex justify-content-between align-items-center">
                                    <strong>
                                      {conversation.otherParticipant?.name ||
                                        "Utilisateur"}
                                    </strong>
                                  </div>

                                  <div className="text-muted small">
                                    Discussion privée
                                  </div>
                                </div>

                                {/* COMPTEUR DES MESSAGES NON LUS : INCHANGÉ */}
                                {conversation.unreadCount > 0 && (
                                  <Badge bg="success">
                                    {conversation.unreadCount}
                                  </Badge>
                                )}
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
                            <div className="d-flex justify-content-between align-items-center gap-3 mb-3">
                              {/* PHOTO ET IDENTITÉ DU CORRESPONDANT */}
                              <div className="d-flex align-items-center gap-3">
                                <div
                                  className="rounded-circle bg-primary-subtle text-primary d-flex align-items-center justify-content-center overflow-hidden"
                                  style={{
                                    width: 45,
                                    height: 45,
                                    flexShrink: 0,
                                  }}
                                >
                                  {selectedPrivateConversation.otherParticipant
                                    ?.avatar ? (
                                    <img
                                      src={
                                        selectedPrivateConversation
                                          .otherParticipant.avatar
                                      }
                                      alt={
                                        selectedPrivateConversation
                                          .otherParticipant.name || "Avatar"
                                      }
                                      style={{
                                        width: "100%",
                                        height: "100%",
                                        objectFit: "cover",
                                      }}
                                    />
                                  ) : (
                                    <strong>
                                      {selectedPrivateConversation.otherParticipant?.name
                                        ?.charAt(0)
                                        ?.toUpperCase() || "?"}
                                    </strong>
                                  )}
                                </div>

                                <div>
                                  <h5 className="mb-0">
                                    {selectedPrivateConversation
                                      .otherParticipant?.name || "Utilisateur"}
                                  </h5>
                                  <small className="text-muted">
                                    Discussion privée
                                  </small>
                                </div>
                              </div>

                              {/* BOUTON DE SUPPRESSION */}
                              <Button
                                size="sm"
                                variant="outline-danger"
                                disabled={actionLoading}
                                onClick={() =>
                                  handleDeletePrivateConversation(
                                    selectedPrivateConversation._id,
                                  )
                                }
                              >
                                <i className="bi bi-trash me-1"></i>
                                Supprimer
                              </Button>
                            </div>

                            <MessageForm
                              conversation={selectedPrivateConversation}
                              currentUserId={currentUserId}
                            />
                          </>
                        ) : (
                          <div className="text-center text-muted p-4">
                            <div className="fs-2 mb-2">💬</div>
                            <h5>Vos discussions instantanées</h5>
                            <p className="mb-0">
                              Sélectionnez une discussion ou rendez-vous dans «
                              Membres » pour en créer une nouvelle.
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
                    {/* COLONNE GAUCHE : LISTE DES SALONS ET CRÉATION */}
                    <div className="col-lg-5">
                      <Card className="p-3 h-100">
                        {/* Titre et compteur */}
                        <div className="mb-3">
                          <div className="d-flex justify-content-between align-items-center mb-3">
                            <h5 className="mb-0">👥 Mes salons</h5>
                            <Badge bg="primary" pill>
                              {conversations.length}
                            </Badge>
                          </div>

                          {/* Barre de recherche */}
                          <Form.Control
                            type="search"
                            placeholder="Rechercher un salon..."
                            className="mt-3 mb-3"
                            value={groupSearch}
                            onChange={(e) => setGroupSearch(e.target.value)}
                          />
                        </div>

                        {/* LISTE DES SALONS */}
                        <ChatRoomList
                          conversations={filteredConversations}
                          onSelect={(conversation) => {
                            setSelectedConversation(conversation);
                            setShowCreateRoomForm(false);
                          }}
                        />

                        {/* BOUTON CRÉER UN GROUPE */}
                        <Button
                          variant="outline-primary"
                          className="w-100 mt-3"
                          onClick={() =>
                            setShowCreateRoomForm((previous) => !previous)
                          }
                        >
                          {showCreateRoomForm ? (
                            <>✕ Fermer</>
                          ) : (
                            <>＋ Créer un groupe</>
                          )}
                        </Button>

                        {/* FORMULAIRE DÉPLIANT */}
                        {showCreateRoomForm && (
                          <Card className="mt-3 border-primary">
                            <Card.Body>
                              <CreateChatRoomForm
                                onCreateRoom={handleCreateRoom}
                                organizationMembers={organizationMembers}
                                currentUserId={currentUserId}
                                loadingMembers={loadingMembers}
                              />
                            </Card.Body>
                          </Card>
                        )}
                      </Card>
                    </div>

                    {/* COLONNE DROITE : ESPACE DE DISCUSSION */}
                    <div className="col-lg-7">
                      <Card className="p-4 h-100">
                        {selectedConversation ? (
                          <>
                            {/* EN-TÊTE DU SALON */}
                            <div className="d-flex justify-content-between align-items-start gap-2 mb-3 flex-wrap">
                              <div>
                                <h5 className="mb-1">
                                  {selectedConversation.title}
                                </h5>

                                <p className="text-muted small mb-0">
                                  {selectedConversation.description ||
                                    "Aucune description."}
                                </p>
                              </div>

                              <div className="d-flex gap-2 flex-wrap">
                                {/* AFFICHER LES MEMBRES */}
                                <Button
                                  size="sm"
                                  variant="outline-primary"
                                  disabled={actionLoading}
                                  onClick={() =>
                                    handleShowRoomMembers(
                                      selectedConversation._id,
                                    )
                                  }
                                >
                                  <i className="bi bi-people me-1"></i>
                                  Membres
                                </Button>

                                {/* SUPPRIMER : CRÉATEUR UNIQUEMENT */}
                                {String(
                                  selectedConversation.createdBy?._id ||
                                    selectedConversation.createdBy,
                                ) === String(currentUserId) && (
                                  <Button
                                    size="sm"
                                    variant="outline-danger"
                                    disabled={actionLoading}
                                    onClick={() =>
                                      handleDeleteConversation(
                                        selectedConversation._id,
                                      )
                                    }
                                  >
                                    <i className="bi bi-trash me-1"></i>
                                    Supprimer
                                  </Button>
                                )}

                                {/* QUITTER */}
                                <Button
                                  size="sm"
                                  variant="outline-secondary"
                                  disabled={actionLoading}
                                  onClick={() =>
                                    handleLeaveConversation(
                                      selectedConversation._id,
                                    )
                                  }
                                >
                                  Quitter
                                </Button>
                              </div>
                            </div>

                            <hr />

                            {/* MESSAGERIE */}
                            <MessageForm
                              conversation={selectedConversation}
                              currentUserId={currentUserId}
                            />
                          </>
                        ) : (
                          <div className="text-center text-muted p-5">
                            <div className="fs-1 mb-3">👥</div>
                            <h5>Vos salons de discussion</h5>
                            <p className="mb-0">
                              Sélectionnez un salon dans la liste pour consulter
                              les messages et participer aux échanges.
                            </p>
                          </div>
                        )}
                      </Card>
                    </div>
                  </div>
                )}

                {/* DÉCOUVRIR */}
                {activeSection === "discover" && (
                  <Card className="p-3">
                    <h5>🔎 Découvrir les salons</h5>

                    <p className="text-muted">
                      Rejoignez les salons ouverts aux membres de votre
                      organisation.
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
                              onClick={() => handleJoinConversation(room._id)}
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
                                {request.organizationId?.name || "Organisation"}
                              </strong>

                              <Badge bg="warning" text="dark" className="ms-2">
                                En attente
                              </Badge>
                            </Card.Body>
                          </Card>
                        ))}

                        <h6 className="mt-3">Salons</h6>

                        {sentConversationRequests.map((request) => (
                          <Card key={request._id} className="mb-2">
                            <Card.Body>
                              <strong>{request.conversation?.title}</strong>

                              <Badge bg="warning" text="dark" className="ms-2">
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
                            <h6 className="mt-3">Adhésion à l'organisation</h6>

                            {receivedOrganizationRequests.map(
                              renderOrganizationRequest,
                            )}
                          </>
                        )}

                        <h6 className="mt-3">Adhésion aux salons</h6>

                        {receivedConversationRequests.map(
                          renderConversationRequest,
                        )}

                        {receivedOrganizationRequests.length === 0 &&
                          receivedConversationRequests.length === 0 && (
                            <p className="text-muted">Aucune demande reçue.</p>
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
                    onlineUserIds={presenceByOrganization[organizationId] || []}
                    onOpenPrivateDiscussion={handleOpenPrivateDiscussion}
                  />
                )}
                {/* FENÊTRE DES MEMBRES DU SALON */}
                <Modal
                  show={showRoomMembers}
                  onHide={() => setShowRoomMembers(false)}
                  centered
                >
                  <Modal.Header closeButton>
                    <Modal.Title>Membres du salon</Modal.Title>
                  </Modal.Header>

                  <Modal.Body>
                    {roomMembersLoading ? (
                      <div className="text-center p-3">
                        <Spinner animation="border" />
                        <p className="text-muted mt-2">
                          Chargement des membres...
                        </p>
                      </div>
                    ) : roomMembers.length === 0 ? (
                      <Alert variant="info">
                        Aucun membre trouvé dans ce salon.
                      </Alert>
                    ) : (
                      <ListGroup variant="flush">
                        {roomMembers.map((member) => (
                          <ListGroup.Item
                            key={member.membershipId}
                            className="d-flex justify-content-between align-items-center"
                          >
                            <div>
                              <strong>{member.name}</strong>
                              <div className="text-muted small">
                                {member.email}
                              </div>
                            </div>

                            <Badge
                              bg={
                                member.role === "admin"
                                  ? "primary"
                                  : "secondary"
                              }
                            >
                              {member.role === "admin"
                                ? "Administrateur"
                                : "Membre"}
                            </Badge>
                          </ListGroup.Item>
                        ))}
                      </ListGroup>
                    )}
                  </Modal.Body>

                  <Modal.Footer>
                    <Button
                      variant="secondary"
                      onClick={() => setShowRoomMembers(false)}
                    >
                      Fermer
                    </Button>
                  </Modal.Footer>
                </Modal>
              </>
            )}
          </>
        )}
      </div>{" "}
      {/* Fin de chat-room-container */}
      {/* FOOTER */}
      <div className="chatroom-footer-wrapper">
        <Footer />
      </div>
    </div>
  );
}

export default ChatRoom;
