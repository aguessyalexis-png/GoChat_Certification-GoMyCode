
import React, { useState } from "react";
import {
  Button,
  Form,
  Badge,
  Spinner,
  Alert,
} from "react-bootstrap";

function ParticipantSelector({
  organizationMembers = [],
  currentUserId,
  selectedParticipants = [],
  onChange,
  loading = false,
}) {
  const [showParticipants, setShowParticipants] = useState(false);

  // Exclure l'utilisateur connecté et conserver uniquement
  // les membres actifs ayant un identifiant valide.
  const availableMembers = organizationMembers.filter((member) => {
    const user = member.userId || member;
    const userId = user?._id || user?.id;

    return (
      userId &&
      String(userId) !== String(currentUserId) &&
      member.status !== "removed"
    );
  });

  // Sélectionner ou désélectionner un participant
  const handleChange = (userId) => {
    const updatedSelection = selectedParticipants.includes(userId)
      ? selectedParticipants.filter((id) => id !== userId)
      : [...selectedParticipants, userId];

    onChange(updatedSelection);
  };

  // Sélectionner ou désélectionner tous les membres disponibles
  const handleSelectAll = () => {
    const allIds = availableMembers.map((member) => {
      const user = member.userId || member;
      return String(user._id || user.id);
    });

    const allSelected = allIds.every((id) =>
      selectedParticipants.includes(id)
    );

    onChange(
      allSelected
        ? selectedParticipants.filter((id) => !allIds.includes(id))
        : [...new Set([...selectedParticipants, ...allIds])]
    );
  };

  return (
    <div className="participant-selector mb-3">

      {/* Bouton d'ouverture de la liste */}
      <Button
        type="button"
        variant="outline-primary"
        className="w-100 d-flex justify-content-between align-items-center"
        onClick={() => setShowParticipants(!showParticipants)}
      >
        <span>
          <i className="bi bi-people me-2"></i>
          Participants
        </span>

        <span>
          <Badge bg="primary" className="me-2">
            {selectedParticipants.length}
          </Badge>

          <i
            className={`bi ${
              showParticipants
                ? "bi-chevron-up"
                : "bi-chevron-down"
            }`}
          ></i>
        </span>
      </Button>

      {/* Liste des participants */}
      {showParticipants && (
        <div className="border rounded mt-2 p-3">

          {loading ? (
            <div className="text-center p-3">
              <Spinner animation="border" size="sm" />
              <span className="ms-2">
                Chargement des membres...
              </span>
            </div>
          ) : availableMembers.length === 0 ? (
            <Alert variant="light" className="mb-0">
              Aucun autre membre disponible dans cette organisation.
            </Alert>
          ) : (
            <>
              <div className="d-flex justify-content-between align-items-center mb-3">
                <small className="text-muted">
                  {availableMembers.length} collaborateur(s) disponible(s)
                </small>

                <Button
                  type="button"
                  variant="link"
                  size="sm"
                  className="p-0 text-decoration-none"
                  onClick={handleSelectAll}
                >
                  {availableMembers.every((member) => {
                    const user = member.userId || member;
                    const id = String(user._id || user.id);
                    return selectedParticipants.includes(id);
                  })
                    ? "Tout désélectionner"
                    : "Tout sélectionner"}
                </Button>
              </div>

              <div style={{ maxHeight: "250px", overflowY: "auto" }}>
                {availableMembers.map((member) => {
                  const user = member.userId || member;
                  const userId = String(user._id || user.id);

                  return (
                    <Form.Check
                      key={userId}
                      type="checkbox"
                      id={`participant-${userId}`}
                      className="mb-3"
                      checked={selectedParticipants.includes(userId)}
                      onChange={() => handleChange(userId)}
                      label={
                        <div>
                          <div className="fw-semibold">
                            {user.name || "Utilisateur"}
                          </div>

                          <small className="text-muted">
                            {user.email || ""}
                          </small>
                        </div>
                      }
                    />
                  );
                })}
              </div>
            </>
          )}
        </div>
      )}

      <Form.Text className="text-muted">
        Le créateur du salon est automatiquement ajouté comme administrateur.
      </Form.Text>
    </div>
  );
}

export default ParticipantSelector;
