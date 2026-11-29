/*
//Serveur de base avec express sans sécurité
require("dotenv").config({ path: "./config/.env" });

const mongoose = require("mongoose");
const express = require("express");

const app = express();
const PORT = process.env.PORT || 5000;

// Middlewares
app.use(express.urlencoded({ extended: true })); // express.urlencoded récupère les données des formulaires HTML
app.use(express.json()); //app.use enrégistre les routes tandisque express.json récupère les données JSON
const cors = require("cors");

// Autoriser React à communiquer avec Express
app.use(
  cors({
    origin: "http://localhost:3000",
  }),
);

// Routes d'authentification
app.use("/api/auth", require("./routes/auth"));

// Routes des entreprises
app.use("/api/organizations", require("./routes/organizationRoutes"));

// Routes des conversations et des salons
app.use("/api/conversations", require("./routes/conversationRoutes"));

//Route du salon de conversation
app.use("/api/conversations", require("./routes/chatRooms"));

// Connexion à la base de données
mongoose
  .connect(process.env.MONGODB_URI)
  .then(() => {
    console.log("Base de données connectée avec succès");

    // Lancement du serveur
    app.listen(PORT, () => {
      console.log(`Serveur lancé sur http://localhost:${PORT}`);
    });
  })
  .catch((err) => {
    console.error("Erreur lors de la connexion à la base :", err);
    process.exit(1);
  });
*/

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
