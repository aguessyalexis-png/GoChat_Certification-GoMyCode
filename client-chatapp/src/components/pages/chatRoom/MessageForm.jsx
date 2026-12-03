//toute la logique de messagerie sera isolée dans MessageForm. ChatRoom.jsx est le composant parent

import React, { useEffect, useRef, useState } from "react";
import {
  Alert,
  Button,
  Form,
  Spinner,
} from "react-bootstrap";

import {
  connectSocket,
} from "../../../Services/socketService";

import {
  getConversationMessages,
  sendMessage,
} from "../../../Services/conversationService";

// ==========================================
// COMPOSANT MESSAGE FORM
// ==========================================

const MessageForm = ({ conversation, currentUserId }) => {
  const [messages, setMessages] = useState([]);
  const [content, setContent] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  const messagesEndRef = useRef(null);

  const conversationId = conversation?._id;
  console.log("CONVERSATION :", conversation);

  // ==========================================
  // OUTILS
  // ==========================================

  const getSenderId = (message) => {
    const sender = message.senderId;
    console.log("EXPÉDITEUR :", message.senderId);

    return typeof sender === "object"
      ? sender?._id?.toString()
      : sender?.toString();
  };

  const mergeMessages = (currentMessages, newMessages) => {
    const messageMap = new Map();

    [...currentMessages, ...newMessages].forEach((message) => {
      messageMap.set(message._id.toString(), message);
    });

    return Array.from(messageMap.values()).sort(
      (a, b) =>
        new Date(a.createdAt) - new Date(b.createdAt)
    );
  };

  // ==========================================
  // CHARGER L'HISTORIQUE ET SOCKET.IO
  // ==========================================

  useEffect(() => {
    if (!conversationId) return;

    let isMounted = true;

    setMessages([]);
    setError("");
    setLoading(true);

    let socket;

    const handleNewMessage = (message) => {
      if (
        message.conversationId?.toString() !==
        conversationId.toString()
      ) {
        return;
      }

      if (!isMounted) return;

      setMessages((previousMessages) =>
        mergeMessages(previousMessages, [message])
      );
    };

    const initializeMessages = async () => {
      try {
        // Écouter les nouveaux messages
        socket = connectSocket();

        socket.on("message:new", handleNewMessage);

        // Charger l'historique
        const response =
          await getConversationMessages(conversationId);

        if (isMounted) {
          setMessages((previousMessages) =>
            mergeMessages(previousMessages, response.data || [])
          );
        }

      } catch (err) {
        if (isMounted) {
          setError(
            err.message || "Impossible de charger les messages."
          );
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    initializeMessages();

    // Nettoyage de l'écouteur
    return () => {
      isMounted = false;

      if (socket) {
        socket.off("message:new", handleNewMessage);
      }
    };
  }, [conversationId]);

  // ==========================================
  // DÉFILEMENT AUTOMATIQUE
  // ==========================================

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({
      behavior: "smooth",
    });
  }, [messages]);

  // ==========================================
  // ENVOYER UN MESSAGE
  // ==========================================

  const handleSendMessage = async (e) => {
    e.preventDefault();

    const trimmedContent = content.trim();

    if (!trimmedContent || sending || !conversationId) {
      return;
    }

    setSending(true);
    setError("");

    try {
      const response = await sendMessage(conversationId, {
        content: trimmedContent,
        type: "text",
      });

      // Ajouter le message sans créer de doublon
      if (response.data) {
        setMessages((previousMessages) =>
          mergeMessages(previousMessages, [response.data])
        );
      }

      setContent("");

    } catch (err) {
      setError(
        err.message || "Impossible d'envoyer le message."
      );
    } finally {
      setSending(false);
    }
  };

  // ==========================================
  // AFFICHAGE
  // ==========================================

  return (
    <div className="message-form mt-3">

      {/* HISTORIQUE DES MESSAGES */}

      <div
        className="border rounded p-3 mb-3 bg-light"
        style={{
          height: "350px",
          overflowY: "auto",
        }}
      >
        {loading ? (
          <div className="text-center mt-5">
            <Spinner animation="border" size="sm" />
            <p className="text-muted mt-2">
              Chargement des messages...
            </p>
          </div>
        ) : messages.length === 0 ? (
          <div className="text-center text-muted mt-5">
            Aucun message pour le moment.
            <p>Commencez la discussion !</p>
          </div>
        ) : (
          messages.map((message) => {
            const isOwnMessage =
              getSenderId(message) ===
              currentUserId?.toString();

            const sender =
              typeof message.senderId === "object"
                ? message.senderId
                : null;
                    
            return (
              <div
                key={message._id}
                className={`d-flex mb-3 ${
                  isOwnMessage ? "justify-content-end" : "justify-content-start"
                }`}
              >
                <div
                  style={{
                    maxWidth: "75%",
                    backgroundColor: isOwnMessage ? "#d1e7dd" : "#ffffff",
                    padding: "10px 14px",
                    borderRadius: "12px",
                    overflowWrap: "anywhere",
                  }}
                >
                  
                  {!isOwnMessage && conversation?.scope === "organization" && (
                    <div className="fw-bold small text-primary mb-1">
                        {sender?.name || "Utilisateur"}
                    </div>
                    )}

                  {message.deletedAt ? (
                    <p className="mb-1 text-muted fst-italic">
                      Message supprimé.
                    </p>
                  ) : (
                    <p className="mb-1">{message.content}</p>
                  )}

                  <div className="text-end text-muted">
                    <small>
                      {new Date(message.createdAt).toLocaleTimeString("fr-FR", {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                      {message.editedAt && " · Modifié"}
                    </small>
                  </div>
                </div>
              </div>
            );
          })
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* ERREUR */}

      {error && (
        <Alert
          variant="danger"
          dismissible
          onClose={() => setError("")}
        >
          {error}
        </Alert>
      )}

      {/* FORMULAIRE D'ENVOI */}

      <Form onSubmit={handleSendMessage}>
        <div className="d-flex gap-2">

          <Form.Control
            as="textarea"
            rows={1}
            placeholder="Écrire un message..."
            value={content}
            onChange={(e) => setContent(e.target.value)}
            disabled={sending || loading}
            style={{
              resize: "none",
            }}
          />

          <Button
            type="submit"
            variant="primary"
            disabled={
              !content.trim() || sending || loading
            }
          >
            {sending ? (
              <Spinner animation="border" size="sm" />
            ) : (
              "Envoyer"
            )}
          </Button>

        </div>
      </Form>

    </div>
  );
};

export default MessageForm;
