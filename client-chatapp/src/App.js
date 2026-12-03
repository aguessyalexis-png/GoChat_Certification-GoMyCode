
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";

import LoginForm from "./components/pages/LoginForm";
import ForgotPassword from "./components/pages/ForgotPassword";
import ResetPassword from "./components/pages/ResetPassword";
import RegisterForm from "./components/pages/RegisterForm";

import OrganizationHome from "./components/pages/organization/OrganizationHome";
import CreateOrganization from "./components/pages/organization/CreateOrganization";
import JoinOrganization from "./components/pages/organization/JoinOrganization";
import MyOrganizations from "./components/pages/organization/MyOrganizations";

import ChatRoom from "./components/pages/chatRoom/chatRoom";

import "./App.css";

function App() {
  return (
    <BrowserRouter>
      <Routes>

        {/* AUTHENTIFICATION */}
        <Route
          path="/"
          element={<LoginForm />}
        />

        {/* MOT DE PASSE OUBLIE */}
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password" element={<ResetPassword />} />

        <Route
          path="/register"
          element={<RegisterForm />}
        />

        {/* GESTION DES ORGANISATIONS */}
        <Route
          path="/organizations"
          element={<OrganizationHome />}
        />

        <Route
          path="/organizations/create"
          element={<CreateOrganization />}
        />

        <Route
          path="/organizations/join"
          element={<JoinOrganization />}
        />

        <Route
          path="/organizations/mine"
          element={<MyOrganizations />}
        />

        {/* ESPACE DE TRAVAIL */}
        <Route
          path="/chatrooms"
          element={<ChatRoom />}
        />

        {/* ROUTE INCONNUE */}
        <Route
          path="*"
          element={<Navigate to="/" replace />}
        />

      </Routes>
    </BrowserRouter>
  );
}

export default App;
