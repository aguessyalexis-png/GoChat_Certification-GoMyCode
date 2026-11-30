
import React, { useEffect, useState } from "react";
import { Alert, Button, Card, Spinner } from "react-bootstrap";


import {
  connectSocket,
  disconnectSocket,
} from "../Services/socketService";

function SocketTest() {
  const [status, setStatus] = useState("disconnected");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let socket;

    try {
      socket = connectSocket();

      const handleConnect = () => {
        setStatus("connected");
        setError("");
      };

      const handleReady = (data) => {
        setMessage(data.message);
      };

      const handleConnectError = (err) => {
        setStatus("error");
        setError(err.message);
      };

      const handleDisconnect = () => {
        setStatus("disconnected");
      };

      socket.on("connect", handleConnect);
      socket.on("connection:ready", handleReady);
      socket.on("connect_error", handleConnectError);
      socket.on("disconnect", handleDisconnect);

      return () => {
        socket.off("connect", handleConnect);
        socket.off("connection:ready", handleReady);
        socket.off("connect_error", handleConnectError);
        socket.off("disconnect", handleDisconnect);

        // Déconnexion uniquement pour ce test
        disconnectSocket();
      };

    } catch (err) {
      setStatus("error");
      setError(err.message);
    }
  }, []);

  return (
    <Card className="p-3">
      <h5>Test de connexion Socket.IO</h5>

      {status === "connected" && (
        <Alert variant="success">
          Connexion Socket.IO réussie !
          <br />
          {message}
        </Alert>
      )}

      {status === "disconnected" && (
        <Alert variant="secondary">
          En attente de connexion...
        </Alert>
      )}

      {status === "error" && (
        <Alert variant="danger">
          Erreur : {error}
        </Alert>
      )}

      {status === "connected" && (
        <Button
          variant="outline-danger"
          onClick={disconnectSocket}
        >
          Déconnecter
        </Button>
      )}
    </Card>
  );
}

export default SocketTest;
