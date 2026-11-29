
import { useEffect, useState } from "react";
import { Form, Spinner, Alert } from "react-bootstrap";

import { getMyOrganizations } from "../../../Services/organizationService";

function OrganizationSelector({
  onOrganizationChange,
  initialOrganizationId = "",
}) {
  const [organizations, setOrganizations] = useState([]);
  const [selectedOrganizationId, setSelectedOrganizationId] = useState(
    initialOrganizationId
  );

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Charger les organisations de l'utilisateur
  useEffect(() => {
    let cancelled = false;

    const fetchOrganizations = async () => {
      try {
        setLoading(true);
        setError("");

        const data = await getMyOrganizations();

        if (cancelled) return;

        const memberships = (data.organizations || []).filter(
          (membership) =>
            membership.status === "active" &&
            membership.organizationId?._id
        );

        setOrganizations(memberships);

        // Retrouver l'organisation transmise depuis l'accueil
        const initialMembership = memberships.find(
          (membership) =>
            membership.organizationId._id === initialOrganizationId
        );

        if (initialMembership) {
          setSelectedOrganizationId(initialOrganizationId);

          onOrganizationChange?.({
            organizationId: initialOrganizationId,
            role: initialMembership.role,
            organization: initialMembership.organizationId,
          });
        } else {
          setSelectedOrganizationId("");
          onOrganizationChange?.(null);
        }

      } catch (err) {
        if (!cancelled) {
          setError(
            err.message || "Impossible de charger les organisations."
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
  }, [initialOrganizationId, onOrganizationChange]);

  // Changer d'organisation
  const handleChange = (event) => {
    const organizationId = event.target.value;

    setSelectedOrganizationId(organizationId);

    const membership = organizations.find(
      (item) => item.organizationId._id === organizationId
    );

    onOrganizationChange?.(
      membership
        ? {
            organizationId,
            role: membership.role,
            organization: membership.organizationId,
          }
        : null
    );
  };

  if (loading) {
    return (
      <div className="d-flex align-items-center gap-2">
        <Spinner animation="border" size="sm" />
        <span>Chargement des organisations...</span>
      </div>
    );
  }

  if (error) {
    return <Alert variant="danger">{error}</Alert>;
  }

  if (organizations.length === 0) {
    return (
      <Alert variant="info">
        Vous n'appartenez actuellement à aucune organisation.
      </Alert>
    );
  }

  return (
    <Form.Group>
      <Form.Label>Mon espace de travail</Form.Label>

      <Form.Select
        value={selectedOrganizationId}
        onChange={handleChange}
      >
        <option value="">
          Sélectionner une entreprise
        </option>

        {organizations.map((membership) => (
          <option
            key={membership.organizationId._id}
            value={membership.organizationId._id}
          >
            {membership.organizationId.name} — {membership.role}
          </option>
        ))}
      </Form.Select>
    </Form.Group>
  );
}

export default OrganizationSelector;
