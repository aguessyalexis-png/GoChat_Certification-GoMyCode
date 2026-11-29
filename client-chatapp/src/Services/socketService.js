
import { io } from "socket.io-client";

// Adresse du serveur backend
const SOCKET_URL =
  process.env.REACT_APP_API_URL?.replace(/\/api\/?$/, "") ||
  "http://localhost:5000";

// Instance unique de Socket.IO
let socket = null;

// ==========================================
// CONNEXION SOCKET.IO
// ==========================================

export const connectSocket = () => {
  const token = localStorage.getItem("token");

  if (!token) {
    throw new Error("Session expirée. Veuillez vous reconnecter.");
  }

  // Éviter de créer plusieurs connexions
  if (socket?.connected) {
    return socket;
  }

  // Réutiliser une instance existante si possible
  if (socket) {
    socket.auth = { token };
    socket.connect();
    return socket;
  }

  socket = io(SOCKET_URL, {
    autoConnect: false,
    auth: {
      token,
    },
    reconnection: true,
    reconnectionAttempts: 5,
    reconnectionDelay: 1000,
  });

  socket.connect();

  return socket;
};

// ==========================================
// RÉCUPÉRER L'INSTANCE SOCKET
// ==========================================

export const getSocket = () => socket;

// ==========================================
// DÉCONNEXION SOCKET.IO
// ==========================================

export const disconnectSocket = () => {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
};
