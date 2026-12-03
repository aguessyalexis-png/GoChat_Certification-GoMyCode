
import React from "react";
import Card from "react-bootstrap/Card";
import Badge from "react-bootstrap/Badge";

function ChatRoomList({ conversations, onSelect }) {
  return (
    <div className="chat-room-list">

      {conversations.map((conversation) => (
        <Card
          key={conversation._id}
          className="chat-room-card mb-2"
          onClick={() => onSelect(conversation)}
          style={{ cursor: "pointer" }}
        >
          <Card.Body className="d-flex align-items-center gap-3">

            <div className="chat-room-icon">
              {conversation.type === "direct" ? "👤" : "👥"}
            </div>

            <div className="flex-grow-1">
              <h6 className="mb-1">
                {conversation.title ||
                  conversation.groupId?.name ||
                  conversation.participants
                    ?.map((user) => user.name)
                    .join(", ")}
              </h6>

              <small className="text-muted">
                {conversation.type === "direct"
                  ? "Conversation privée"
                  : "Salon de groupe"}
              </small>
            </div>

            {/* Type de conversation */}
            <Badge
              bg={
                conversation.type === "direct"
                  ? "success"
                  : "primary"
              }
            >
              {conversation.type === "direct" ? "Direct" : "Groupe"}
            </Badge>

            {/* Nombre de messages non lus */}
            {conversation.unreadCount > 0 && (
              <Badge bg="danger" pill>
                {conversation.unreadCount}
              </Badge>
            )}

          </Card.Body>
        </Card>
      ))}

      {conversations.length === 0 && (
        <p className="text-muted text-center">
          Aucune conversation disponible.
        </p>
      )}

    </div>
  );
}

export default ChatRoomList;
