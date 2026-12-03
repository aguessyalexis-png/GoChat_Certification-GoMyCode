
const API_URL =
  process.env.REACT_APP_API_URL || "http://localhost:5000/api";

// ==========================================
// RÉCUPÉRATION DU TOKEN
// ==========================================

const getToken = () => {
  const token = localStorage.getItem("token");

  if (!token) {
    throw new Error("Session expirée. Veuillez vous reconnecter.");
  }

  return token;
};

// ==========================================
// FONCTION COMMUNE POUR LES REQUÊTES HTTP
// ==========================================

const apiRequest = async (endpoint, options = {}) => {
  const token = getToken();

  const response = await fetch(`${API_URL}${endpoint}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...options.headers,
    },
  });

  const rawData = await response.text();

  let data;

  try {
    data = rawData ? JSON.parse(rawData) : {};
  } catch {
    throw new Error(
      `Réponse non JSON du serveur (HTTP ${response.status}). Vérifie l'URL de l'API et les routes Express.`
    );
  }

  if (!response.ok) {
    throw new Error(
      data.message || `Erreur serveur : ${response.status}`
    );
  }

  return data;
};

// ==========================================
// ORGANISATIONS
// ==========================================

// Récupérer les organisations de l'utilisateur
export const getMyOrganizations = () => {
  return apiRequest("/organizations/mine");
};

// Récupérer les membres d'une organisation
export const getOrganizationMembers = (organizationId) => {
  return apiRequest(`/organizations/${organizationId}/members`);
};

// ==========================================
// CONVERSATIONS
// ==========================================

// Récupérer les salons auxquels l'utilisateur appartient
export const getMyConversations = (organizationId) => {
  return apiRequest(`/conversations/mine/${organizationId}`);
};

// Récupérer les salons disponibles dans une organisation
export const getAvailableConversations = (organizationId) => {
  return apiRequest(`/conversations/available/${organizationId}`);
};

// Créer un salon
export const createConversation = (conversationData) => {
  return apiRequest("/conversations", {
    method: "POST",
    body: JSON.stringify(conversationData),
  });
};

// Créer ou récupérer une discussion privée
export const getOrCreatePrivateConversation = (
  userId,
  organizationId
) => {
  return apiRequest(`/conversations/private/${userId}`, {
    method: "POST",
    body: JSON.stringify({ organizationId }),
  });
};

// Récupérer les participants d'un salon
export const getConversationMembers = (conversationId) => {
  return apiRequest(`/conversations/${conversationId}/members`);
};

// Rejoindre un salon
export const joinConversation = (conversationId) => {
  return apiRequest(`/conversations/${conversationId}/join`, {
    method: "POST",
  });
};

// Quitter un salon
export const leaveConversation = (conversationId) => {
  return apiRequest(`/conversations/${conversationId}/leave`, {
    method: "DELETE",
  });
};

// ==========================================
// DEMANDES D'ADHÉSION AUX SALONS
// ==========================================

// Récupérer les demandes reçues dans tous les salons
// de l'entreprise (administrateur de l'entreprise)
export const getOrganizationConversationRequests = (organizationId) => {
  return apiRequest(
    `/conversations/organization/${organizationId}/requests`
  );
};

// Récupérer les demandes reçues dans un salon précis
// (administrateur de l'entreprise ou du salon)
export const getConversationRequests = (conversationId) => {
  return apiRequest(`/conversations/${conversationId}/requests`);
};

// Accepter ou refuser une demande d'adhésion
export const respondToConversationRequest = (
  conversationId,
  userId,
  decision
) => {
  return apiRequest(
    `/conversations/${conversationId}/requests/${userId}`,
    {
      method: "PATCH",
      body: JSON.stringify({ decision }),
    }
  );
};

// ==========================================
// MESSAGERIES PRIVEE ET DE GROUPE
// ==========================================

// Envoyer un message
export const sendMessage = (conversationId, messageData) => {
  return apiRequest(`/messages/${conversationId}`, {
    method: "POST",
    body: JSON.stringify(messageData),
  });
};

// Récupérer l'historique
export const getConversationMessages = (conversationId) => {
  return apiRequest(`/messages/${conversationId}`);
};


// Rechercher un collaborateur
export const searchOrganizationMembers = (organizationId, query) => {
  return apiRequest(
    `/search/members/${organizationId}?q=${encodeURIComponent(query)}`
  );
};

// Rechercher un groupe
export const searchGroups = (organizationId, query) => {
  return apiRequest(
    `/search/groups/${organizationId}?q=${encodeURIComponent(query)}`
  );
};

//Chargement de l'historique des messages privés
export const getMyPrivateConversations = (organizationId) => {
  return apiRequest(`/conversations/private/${organizationId}`);
};

// ==========================================
// SUPPRESSION DES CONVERSATIONS
// ==========================================

// Masquer une discussion privée uniquement pour l'utilisateur connecté
export const deletePrivateConversation = (conversationId) => {
  return apiRequest(`/conversations/private/${conversationId}`, {
    method: "DELETE",
  });
};

// Supprimer un salon en tant que créateur
export const deleteConversation = (conversationId) => {
  return apiRequest(`/conversations/${conversationId}`, {
    method: "DELETE",
  });
};