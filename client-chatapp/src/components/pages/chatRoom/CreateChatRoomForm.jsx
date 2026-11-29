
import React, { useState } from "react";
import {
  Form,
  Button,
  Alert,
  Spinner,
} from "react-bootstrap";

import ParticipantSelector from "../../common/participantSelector";


function CreateChatRoomForm({
  onCreateRoom,
  organizationMembers = [],
  currentUserId,
  loadingMembers = false,
}) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [accessMode, setAccessMode] = useState("open");

  const [selectedParticipants, setSelectedParticipants] = useState([]);

  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!title.trim()) {
      setError("Veuillez renseigner le nom du salon.");
      return;
    }

    try {
      setSubmitting(true);

      await onCreateRoom({
        title: title.trim(),
        description: description.trim(),
        accessMode,
        participantIds: selectedParticipants,
      });

      // Réinitialiser le formulaire après création réussie
      setTitle("");
      setDescription("");
      setAccessMode("open");
      setSelectedParticipants([]);

    } catch (err) {
      setError(err.message || "Impossible de créer le salon.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Form onSubmit={handleSubmit} className="create-room-form">

      <h5 className="mb-3">Créer un salon</h5>

      {error && (
        <Alert variant="danger">
          {error}
        </Alert>
      )}

      {/* Nom du salon */}
      <Form.Group className="mb-3">
        <Form.Label>Nom du salon</Form.Label>

        <Form.Control
          type="text"
          placeholder="Ex : Livraison Abidjan-Bamako"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          required
          maxLength={100}
        />
      </Form.Group>

      {/* Description */}
      <Form.Group className="mb-3">
        <Form.Label>Description</Form.Label>

        <Form.Control
          as="textarea"
          rows={3}
          placeholder="Présentez l'objectif de ce salon..."
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
      </Form.Group>

      {/* Mode d'accès */}
      <Form.Group className="mb-3">
        <Form.Label>Mode d'accès</Form.Label>

        <Form.Select
          value={accessMode}
          onChange={(e) => setAccessMode(e.target.value)}
        >
          <option value="open">
            Accès libre aux membres de l'organisation
          </option>

          <option value="approval">
            Accès après approbation
          </option>
        </Form.Select>
      </Form.Group>

      {/* Sélecteur commun des participants */}
      <ParticipantSelector
        organizationMembers={organizationMembers}
        currentUserId={currentUserId}
        selectedParticipants={selectedParticipants}
        onChange={setSelectedParticipants}
        loading={loadingMembers}
      />

      {/* Bouton de création */}
      <Button
        type="submit"
        className="w-100"
        disabled={submitting || loadingMembers}
      >
        {submitting ? (
          <>
            <Spinner
              size="sm"
              animation="border"
              className="me-2"
            />
            Création...
          </>
        ) : (
          "Créer le salon"
        )}
      </Button>

    </Form>
  );
}

export default CreateChatRoomForm;
