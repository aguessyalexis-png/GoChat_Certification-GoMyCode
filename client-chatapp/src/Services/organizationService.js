
const API_URL =
  process.env.REACT_APP_API_URL || "http://localhost:5000/api";

// ==========================================
// FONCTION COMMUNE POUR LES REQUÊTES
// ==========================================

const organizationRequest = async (endpoint, options = {}) => {
  const token = localStorage.getItem("token");

  if (!token) {
    throw new Error("Veuillez vous reconnecter.");
  }

  const response = await fetch(`${API_URL}${endpoint}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...options.headers,
    },
  });

  const raw = await response.text();

  let data;

  try {
    data = raw ? JSON.parse(raw) : {};
  } catch {
    throw new Error("Réponse invalide du serveur.");
  }

  if (!response.ok) {
    throw new Error(data.message || "Une erreur est survenue.");
  }

  return data;
};

// ==========================================
// GESTION DES ORGANISATIONS
// ==========================================

// Créer une organisation
export const createOrganization = (organizationData) => {
  return organizationRequest("/organizations", {
    method: "POST",
    body: JSON.stringify(organizationData),
  });
};

// Récupérer les organisations de l'utilisateur
export const getMyOrganizations = () => {
  return organizationRequest("/organizations/mine");
};

// Rechercher une organisation par son nom ou son code
export const searchOrganizations = (query) => {
  return organizationRequest(
    `/organizations/search?query=${encodeURIComponent(query)}`
  );
};

// Demander à rejoindre une organisation
export const requestToJoinOrganization = (organizationId) => {
  return organizationRequest(
    `/organizations/${organizationId}/request`,
    {
      method: "POST",
    }
  );
};

// ==========================================
// GESTION DES MEMBRES
// ==========================================

// Rechercher les utilisateurs disponibles
export const searchOrganizationUsers = (organizationId, search) => {
  return organizationRequest(
    `/organizations/${organizationId}/search-users?search=${encodeURIComponent(search)}`
  );
};

// Ajouter un utilisateur à l'entreprise
export const addOrganizationMember = (organizationId, userId) => {
  return organizationRequest(`/organizations/${organizationId}/members`, {
    method: "POST",
    body: JSON.stringify({ userId }),
  });
};

// Récupérer les membres de l'entreprise
export const getOrganizationMembers = (organizationId) => {
  return organizationRequest(`/organizations/${organizationId}/members`);
};

// ==========================================
// GESTION DES DEMANDES D'ADHÉSION REÇUES
// ==========================================

// Récupérer les demandes reçues par une entreprise
export const getOrganizationRequests = (organizationId) => {
  return organizationRequest(
    `/organizations/${organizationId}/requests`
  );
};

// Accepter ou refuser une demande
export const respondToOrganizationRequest = (
  organizationId,
  userId,
  decision
) => {
  return organizationRequest(
    `/organizations/${organizationId}/requests/${userId}`,
    {
      method: "PATCH",
      body: JSON.stringify({ decision }),
    }
  );
};
