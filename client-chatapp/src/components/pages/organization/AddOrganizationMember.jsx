
import React, { useEffect, useState } from "react";
import {
  Modal,
  Form,
  Button,
  InputGroup,
  Alert,
  Spinner,
  Image,
} from "react-bootstrap";

import {
  searchOrganizationUsers,
  addOrganizationMember,
} from "../../../Services/organizationService";

function AddOrganizationMember({
  show,
  onHide,
  organizationId,
  onMemberAdded,
}) {
  const [search, setSearch] = useState("");
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [addingUserId, setAddingUserId] = useState(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Réinitialiser la fenêtre à chaque ouverture
  useEffect(() => {
    if (show) {
      setSearch("");
      setUsers([]);
      setError("");
      setSuccess("");
    }
  }, [show]);

  // Recherche des utilisateurs
  const handleSearch = async (e) => {
    e.preventDefault();

    if (search.trim().length < 2) {
      setError("Saisissez au moins deux caractères.");
      setUsers([]);
      return;
    }

    try {
      setLoading(true);
      setError("");
      setSuccess("");

      const data = await searchOrganizationUsers(
        organizationId,
        search.trim()
      );

      setUsers(data.users || []);

      if (!data.users || data.users.length === 0) {
        setSuccess("Aucun utilisateur disponible trouvé.");
      }
    } catch (err) {
      setError(err.message || "Erreur pendant la recherche.");
    } finally {
      setLoading(false);
    }
  };

  // Ajout d'un collaborateur
  const handleAddMember = async (userId) => {
    try {
      setAddingUserId(userId);
      setError("");
      setSuccess("");

      const data = await addOrganizationMember(
        organizationId,
        userId
      );

      setUsers((previousUsers) =>
        previousUsers.filter((user) => user._id !== userId)
      );

      setSuccess(
        data.message || "Collaborateur ajouté avec succès."
      );

      if (onMemberAdded) {
        await onMemberAdded();
      }
    } catch (err) {
      setError(
        err.message || "Impossible d'ajouter ce collaborateur."
      );
    } finally {
      setAddingUserId(null);
    }
  };

  const handleClose = () => {
    if (addingUserId || loading) return;
    onHide();
  };

  return (
    <Modal
      show={show}
      onHide={handleClose}
      centered
      size="lg"
      backdrop="static"
    >
      <Modal.Header closeButton>
        <Modal.Title>
          <i className="bi bi-person-plus me-2"></i>
          Ajouter un collaborateur
        </Modal.Title>
      </Modal.Header>

      <Modal.Body>
        <p className="text-muted">
          Recherchez un utilisateur déjà inscrit sur GoChat
          pour l'ajouter à votre entreprise.
        </p>

        {error && (
          <Alert variant="danger">
            {error}
          </Alert>
        )}

        {success && (
          <Alert variant="info">
            {success}
          </Alert>
        )}

        <Form onSubmit={handleSearch}>
          <Form.Group className="mb-3">
            <Form.Label>
              Nom ou adresse e-mail
            </Form.Label>

            <InputGroup>
              <Form.Control
                type="search"
                placeholder="Ex : Venance ou email@gmail.com"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />

              <Button
                type="submit"
                variant="primary"
                disabled={loading || !organizationId}
              >
                {loading ? (
                  <Spinner
                    size="sm"
                    animation="border"
                  />
                ) : (
                  <>
                    <i className="bi bi-search me-1"></i>
                    Rechercher
                  </>
                )}
              </Button>
            </InputGroup>
          </Form.Group>
        </Form>

        {users.length > 0 && (
          <div className="mt-4">
            <h6 className="mb-3">
              Utilisateurs disponibles ({users.length})
            </h6>

            {users.map((user) => (
              <div
                key={user._id}
                className="d-flex align-items-center justify-content-between border rounded p-3 mb-2"
              >
                <div className="d-flex align-items-center gap-3">
                  {user.avatar ? (
                    <Image
                      src={user.avatar}
                      roundedCircle
                      width={45}
                      height={45}
                      alt={user.name}
                    />
                  ) : (
                    <div
                      className="rounded-circle bg-secondary text-white d-flex align-items-center justify-content-center"
                      style={{
                        width: 45,
                        height: 45,
                        fontWeight: "bold",
                      }}
                    >
                      {user.name?.charAt(0).toUpperCase() || "U"}
                    </div>
                  )}

                  <div>
                    <strong>{user.name}</strong>
                    <div className="text-muted small">
                      {user.email}
                    </div>
                  </div>
                </div>

                <Button
                  variant="outline-primary"
                  size="sm"
                  disabled={addingUserId !== null}
                  onClick={() => handleAddMember(user._id)}
                >
                  {addingUserId === user._id ? (
                    <Spinner
                      size="sm"
                      animation="border"
                    />
                  ) : (
                    <>
                      <i className="bi bi-person-plus me-1"></i>
                      Ajouter
                    </>
                  )}
                </Button>
              </div>
            ))}
          </div>
        )}
      </Modal.Body>

      <Modal.Footer>
        <Button
          variant="secondary"
          onClick={handleClose}
          disabled={loading || addingUserId !== null}
        >
          Fermer
        </Button>
      </Modal.Footer>
    </Modal>
  );
}

export default AddOrganizationMember;
