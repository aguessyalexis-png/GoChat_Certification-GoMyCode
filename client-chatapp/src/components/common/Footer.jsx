
import React from "react";
import { Container, Row, Col } from "react-bootstrap";
import { Link } from "react-router-dom";

function Footer() {
  return (
    <footer className="gochat-footer">
      <Container>

        <Row className="gy-4">

          {/* IDENTITÉ GOCHAT */}
          <Col md={5}>
            <div className="footer-brand">
              <div className="footer-brand-icon">G</div>
              <h5>GoChat</h5>
            </div>

            <p className="footer-description">
              La plateforme collaborative dédiée aux professionnels.
              Communiquez, organisez vos missions et facilitez
              la coordination de vos équipes.
            </p>
          </Col>

          {/* NAVIGATION */}
          <Col md={3}>
            <h6 className="footer-title">Navigation</h6>

            <ul className="footer-links">
              <li>
                <Link to="/organizations">
                  Mes entreprises
                </Link>
              </li>

              <li>
                <Link to="/chatrooms">
                  Espace de travail
                </Link>
              </li>

              <li>
                <Link to="/organizations/create">
                  Créer une entreprise
                </Link>
              </li>
            </ul>
          </Col>

          {/* FONCTIONNALITÉS */}
          <Col md={4}>
            <h6 className="footer-title">Nos fonctionnalités</h6>

            <ul className="footer-links">
              <li>
                <span>Discussions instantanées</span>
              </li>

              <li>
                <span>Gestion des salons</span>
              </li>

              <li>
                <span>Gestion des missions</span>
              </li>

              <li>
                <span>Collaboration professionnelle</span>
              </li>
            </ul>
          </Col>

        </Row>

        <hr className="footer-divider" />

        {/* COPYRIGHT */}
        <Row className="align-items-center">
          <Col md={6}>
            <p className="footer-copyright mb-md-0">
              © {new Date().getFullYear()} GoChat.
              Tous droits réservés.
            </p>
          </Col>

          <Col md={6} className="text-md-end">
            <span className="footer-signature">
              Propulsé par <strong>AGUESSY ALEXIS</strong>
            </span>
          </Col>
        </Row>

      </Container>
    </footer>
  );
}

export default Footer;
