
//Serveur sécurisé HTTPS

require("dotenv").config({ path: "./config/.env" });

const mongoose = require("mongoose");
const express = require("express");
const cors = require("cors");
const http = require("http");

const { Server } = require("socket.io");

const initializeSocket = require("./socket/socket");

const app = express();
const PORT = process.env.PORT || 5000;

// ==========================================
// MIDDLEWARES
// ==========================================

app.use(express.urlencoded({ extended: true }));
app.use(express.json());

// Configuration CORS
const corsOptions = {
  origin: "http://localhost:3000",
  methods: ["GET", "POST", "PATCH", "DELETE"],
};

app.use(cors(corsOptions));

// ==========================================
// ROUTES API
// ==========================================
app.use("/api/auth", require("./routes/auth"));
app.use("/api/organizations", require("./routes/organizationRoutes"));
app.use("/api/conversations", require("./routes/conversationRoutes"));
app.use("/api/conversations", require("./routes/chatRooms"));
app.use("/api/messages", require("./routes/messageRoute"));
app.use("/api/search", require("./routes/rechercheRoutes"));

// ==========================================
// CRÉATION DU SERVEUR HTTP
// ==========================================

const httpServer = http.createServer(app);

// ==========================================
// INITIALISATION SOCKET.IO
// ==========================================

const io = new Server(httpServer, {
  cors: corsOptions,
});

// Initialiser les événements Socket.IO
initializeSocket(io);

// Rendre Socket.IO accessible à l'application
app.set("io", io);

// ==========================================
// CONNEXION À MONGODB
// ==========================================

mongoose
  .connect(process.env.MONGODB_URI)
  .then(() => {

    console.log("Base de données connectée avec succès");

    // Lancement du serveur HTTP
    httpServer.listen(PORT, () => {
      console.log(`Serveur lancé sur http://localhost:${PORT}`);
      console.log("Socket.IO est prêt.");
    });

  })
  .catch((err) => {

    console.error("Erreur lors de la connexion à la base :", err);

    process.exit(1);

  });
 
