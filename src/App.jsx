// src/App.jsx
import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useParams } from 'react-router-dom';

import { routes } from './routes';

import { AuthProvider } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';

import Header from './components/common/Header';
import ScrollToHash from './components/common/ScrollToHash';
import Footer from './components/common/Footer';

import HomepageStatic from './pages/HomepageStatic';
// Struttura del sito (FE 2.1): pagine per ruolo e pagine comuni
import Associations from './pages/site/Associations';
import Business from './pages/site/Business';
import Participate from './pages/site/Participate';
import HowItWorks from './pages/site/HowItWorks';
import Login from './pages/Login';
import Register from './pages/Register';
import ForgotPassword from './pages/ForgotPassword';
import ChoosePassword from './pages/ChoosePassword';
import NotFound from './pages/NotFound';
import WelcomeInfo from './pages/WelcomeInfo';

import Challenges from './pages/Challenges';
import ChallengeSubmitPage from './pages/challenges/ChallengeSubmitPage';
import ChallengeLiveDashboard from './pages/challenges/ChallengeLiveDashboard';
import CreateChallenge from './pages/challenges/CreateChallenge';

import MyContributions from "@/pages/me/MyContributions";
import UserProfile from './pages/UserProfile';
import LearningPaths from './pages/LearningPaths';
import AdminLearningPaths from './pages/admin/AdminLearningPaths';
import Leaderboard from './pages/Leaderboard';
import Roadmap from './pages/Roadmap';

import { AdminProposals } from './pages/admin/AdminProposals';
import AdminCoverage from './pages/admin/AdminCoverage';
import AdminAudit from './pages/admin/AdminAudit';
import AdminPointsCorrection from './pages/admin/AdminPointsCorrection';
import AdminEvents from './pages/admin/AdminEvents';

import JudgeDashboard from './pages/judge/JudgeDashboard';
import JudgeMarketplace from './pages/judge/JudgeMarketplace';
import JudgeChallengeOverview from './pages/judge/JudgeChallengeOverview';

import SponsorPublicProfile from './pages/sponsors/SponsorPublicProfile';
import SponsorsList from "./pages/sponsors/SponsorsList";
import SponsorProfileEditor from "./pages/sponsors/SponsorProfileEditor";
import SponsorGuide from "./pages/sponsors/SponsorGuide";
import SponsorshipRequestForm from "./pages/sponsors/SponsorshipRequestForm";
import MySponsorships from "./pages/sponsors/MySponsorships";
import AdminSponsorships from "./pages/admin/AdminSponsorships";
import AdminOrganizations from "./pages/admin/AdminOrganizations";
import AdminConsents from "./pages/admin/AdminConsents";
import AdminAccountDeletion from "./pages/admin/AdminAccountDeletion";
import OrganizerRequest from "./pages/organizations/OrganizerRequest";
import OrganizationPage from "./pages/organizations/OrganizationPage";
import OperatorWorkPage from "./pages/organizations/OperatorWorkPage";
import ChallengeContributions from "./pages/organizations/ChallengeContributions";
import EditOrganizationChallenge from "./pages/organizations/EditOrganizationChallenge";

// ──  EVENTI (sprint events v1.1) ──────────────────────────────────────────
import EventsList from './pages/events/EventsList';
import EventDetail from './pages/events/EventDetail';
import EventLiveDashboard from './pages/events/EventLiveDashboard';
import CreateEvent from './pages/events/CreateEvent';
import EventContacts from './pages/events/EventContacts';
import PrivacyContactConfirm from './pages/PrivacyContactConfirm';
import EditEvent from './pages/events/EditEvent';
import MyEvents from './pages/events/MyEvents';

// ──  PRIVACY ──────────────────────────────────────────
import Privacy from './pages/Privacy';

// ── REPORT ──────────────────────────────────────────
import EventReport from "./pages/admin/EventReport";
import EventPublicReport from "./pages/events/EventPublicReport";
import EventClosure from "./pages/events/EventClosure";
import PublicReportPage from "./pages/reports/PublicReportPage";

// L'indirizzo vecchio del report (solo admin) rimanda a quello comune (8a, passo 6).
function RedirectReport() {
  const { id } = useParams();
  return <Navigate to={routes.events.report(id)} replace />;
}

// ── PAGINE CALCOLO IMPATTO E ADOZIONE ALBERI───────────────────────────────────
import ImpactPage    from './pages/ImpactPage';
import AdoptTreePage from './pages/AdoptTreePage';

// ── STYLES ──────────────────────────────────────────
import '@/styles/styles.css';


export default function App() {
  return (
    <AuthProvider>
      <Router>
        <div className="App">
          <ScrollToHash />
          <Header />

          <main>
            <Routes>

              {/* ===== PUBBLICHE ===== */}
              <Route path={routes.home}          element={<HomepageStatic />} />
              <Route path={routes.auth.login}    element={<Login />} />
              <Route path={routes.auth.register} element={<Register />} />
              {/* 8b, passo 1: recupero della password, anche dal link dell'email */}
              <Route path={routes.auth.forgotPassword} element={<ForgotPassword />} />
              <Route path={routes.auth.choosePassword} element={<ChoosePassword />} />
              {/* Struttura del sito (FE 2.1, 23/12/2026) */}
              <Route path={routes.site.associations} element={<Associations />} />
              <Route path={routes.site.business}     element={<Business />} />
              <Route path={routes.site.participate}  element={<Participate />} />
              <Route path={routes.site.howItWorks}   element={<HowItWorks />} />
              {/* Indirizzi vecchi: rimandano alle pagine nuove (link già in giro, email, QR) */}
              <Route path={routes.joinHelpLab}       element={<Navigate to={routes.site.participate} replace />} />
              <Route path={routes.info}          element={<WelcomeInfo />} />
              <Route path={routes.leaderboard}   element={<Leaderboard />} />
              <Route path={routes.business.packages}      element={<Navigate to={routes.site.business} replace />} />
              <Route path={routes.roadmap}                element={<Roadmap />} />
              <Route path={routes.privacy} element={<Privacy />} />
              {/* 8a, passo 9: dal link dell'email, anche senza account */}
              <Route path={routes.privacyContactConfirm} element={<PrivacyContactConfirm />} />
              <Route path={routes.dashboard.learningPaths} element={<LearningPaths />} />

              {/* ===== COMMUNITY / SPONSORS ===== */}
              <Route path={routes.community.sponsors}          element={<SponsorsList />} />
              <Route path={routes.community.sponsorProfile()}  element={<SponsorPublicProfile />} />
              {/* Guida sponsorizzazioni — pubblica, accessibile senza login */}
              <Route path={routes.community.sponsorGuide}        element={<SponsorGuide />} />
              
              {/* ===== IMPATTI / ADOTTA ===== */}              
              <Route path={routes.impact.page}      element={<ImpactPage />} />
              <Route path={routes.impact.adoptTree} element={<AdoptTreePage />} />

              {/* redirect legacy */}
              <Route
                path="/learningpaths"
                element={<Navigate to={routes.dashboard.learningPaths} replace />}
              />

              {/* ===== EVENTI (pubblici — nessun token richiesto) ===== */}
              <Route path={routes.events.list}     element={<EventsList />} />
              <Route path={routes.events.detail()} element={<EventDetail />} />
              <Route path={routes.publicReport()} element={<PublicReportPage />} />
              <Route path={routes.events.live()}   element={<EventLiveDashboard />} />

              {/* ===== EVENTI — AREA PERSONALE ===== */}
              {/* I miei eventi — tutti i ruoli autenticati */}
              <Route
                path={routes.events.mine}
                element={
                  <ProtectedRoute allowedRoles={['user', 'judge', 'admin', 'sponsor']}>
                    <MyEvents />
                  </ProtectedRoute>
                }
              />
              {/* Crea evento — tutti i ruoli autenticati (BE crea in draft, admin approva) */}
              <Route
                path={routes.events.create}
                element={
                  <ProtectedRoute allowedRoles={['user', 'judge', 'admin', 'sponsor']} closedToManaged>
                    <CreateEvent />
                  </ProtectedRoute>
                }
              />
              {/* Modifica evento — creatore o admin (guard ruolo nel componente) */}
              <Route
                path={routes.events.edit()}
                element={
                  <ProtectedRoute allowedRoles={['user', 'judge', 'admin', 'sponsor']}>
                    <EditEvent />
                  </ProtectedRoute>
                }
              />

              {/* ===== CHALLENGES (pubbliche + user) ===== */}
              <Route path={routes.dashboard.challenges} element={<Challenges />} />
              <Route path={routes.dashboard.challengeLive()} element={<ChallengeLiveDashboard />} />

              <Route
                path={routes.dashboard.challengeSubmit}
                element={
                  /* Allineato al BE (§7.1): non è il RUOLO a decidere chi può
                     contribuire, ma l'idoneità sulla singola sfida — un giudice
                     non idoneo a questa sfida può parteciparvi, e l'admin è
                     esente per contratto. Restava `['user']` da quando la prop
                     non veniva letta da nessuno; con il controllo ruoli attivo
                     (1.15.14) avrebbe chiuso fuori giudici e admin. Stessa terna
                     della rotta sorella `me.contributions`. */
                  <ProtectedRoute allowedRoles={['user', 'judge', 'admin']}>
                    <ChallengeSubmitPage />
                  </ProtectedRoute>
                }
              />

              {/* ===== ME / USER AREA ===== */}
              <Route
                path={routes.me.contributions}
                element={
                  /* Anche 'sponsor' (PM, 17/12/2026): il profilo manda qui con «Vedi
                     tutti i contributi», e un account diventato sponsor ha il suo
                     storico da volontario. Leggerlo non è partecipare: il modulo di
                     partecipazione resta chiuso agli sponsor. Il BE
                     (/user/submissions) chiede solo l'autenticazione. */
                  <ProtectedRoute allowedRoles={['user', 'judge', 'admin', 'sponsor']}>
                    <MyContributions />
                  </ProtectedRoute>
                }
              />

              {/* ===== USER ===== */}
              <Route
                path={routes.dashboard.userProfile}
                element={
                  <ProtectedRoute allowedRoles={['user', 'judge', 'admin', 'sponsor']}>
                    <UserProfile />
                  </ProtectedRoute>
                }
              />

              {/* ===== ENTI ORGANIZZATORI (8a) ===== */}
              {/* Tutti i ruoli: i permessi sull'ente li decide l'appartenenza, lato BE */}
              <Route
                path={routes.organizations.request}
                element={
                  <ProtectedRoute allowedRoles={['user', 'judge', 'sponsor']} closedToManaged>
                    <OrganizerRequest />
                  </ProtectedRoute>
                }
              />
              <Route
                path={routes.organizations.detail()}
                element={
                  <ProtectedRoute allowedRoles={['user', 'judge', 'admin', 'sponsor']}>
                    <OrganizationPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path={routes.organizations.work()}
                element={
                  <ProtectedRoute allowedRoles={['user', 'judge', 'sponsor']}>
                    <OperatorWorkPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path={routes.organizations.challengeContributions()}
                element={
                  <ProtectedRoute allowedRoles={['user', 'judge', 'admin', 'sponsor']}>
                    <ChallengeContributions />
                  </ProtectedRoute>
                }
              />
              <Route
                path={routes.organizations.challengeEdit()}
                element={
                  <ProtectedRoute allowedRoles={['user', 'judge', 'admin', 'sponsor']}>
                    <EditOrganizationChallenge />
                  </ProtectedRoute>
                }
              />

              {/* ===== SPONSOR ===== */}
              <Route
                path={routes.community.sponsorEdit}
                element={
                  <ProtectedRoute allowedRoles={['sponsor']}>
                    <SponsorProfileEditor />
                  </ProtectedRoute>
                }
              />
              {/* Form candidatura sponsorizzazione — riceve ?challenge=ID opzionale */}
              <Route
                path={routes.community.sponsorshipRequest()}
                element={
                  <ProtectedRoute allowedRoles={['sponsor']}>
                    <SponsorshipRequestForm />
                  </ProtectedRoute>
                }
              />
              {/* Dashboard candidature sponsor — lista + stati pagamento */}
              <Route
                path={routes.community.mySponsorships}
                element={
                  <ProtectedRoute allowedRoles={['sponsor']}>
                    <MySponsorships />
                  </ProtectedRoute>
                }
              />

              {/* ===== CHALLENGES — CREAZIONE ===== */}
              <Route
                path={routes.dashboard.challengeCreate}
                element={
                  /* Aperta a TUTTI i profili autenticati (decisione PM 5/8/2026):
                      chiunque deve poter avviare una sfida. Era `['admin','sponsor']`
                      da quando la prop non veniva letta da nessuno, quindi il limite
                      non era mai stato applicato né verificato — e il menu la offre
                      anche ai giudici.
                      Un giudice non giudica una sfida creata da lui, né una in cui
                      è volontario o di cui il suo ente è parte: lo decide il BE
                      (`conflitti.ts`, 8a passo 4, BE 1.0.0-alpha.4). */
                  <ProtectedRoute allowedRoles={['user', 'judge', 'admin', 'sponsor']} closedToManaged>
                    <CreateChallenge />
                  </ProtectedRoute>
                }
              />
              

              {/* ===== EVENTI — CREAZIONE (admin) ===== */}
              {/* ⚠️  ATTENZIONE: routes.events.create è già definito sopra per tutti i ruoli.
                  Questa route non viene mai raggiunta dal router (vince sempre la prima).
                  Da risolvere in uno sprint dedicato alla gestione permessi eventi. */}
              <Route
                path={routes.events.create}
                element={
                  <ProtectedRoute allowedRoles={['admin']}>
                    <CreateEvent />
                  </ProtectedRoute>
                }
              />

              {/* ===== GIUDICI ===== */}
              <Route
                path={routes.judge.dashboard}
                element={
                  <ProtectedRoute allowedRoles={['judge', 'admin']}>
                    <JudgeDashboard />
                  </ProtectedRoute>
                }
              />
              <Route
                path={routes.judge.marketplace}
                element={
                  <ProtectedRoute allowedRoles={['judge', 'admin']}>
                    <JudgeMarketplace />
                  </ProtectedRoute>
                }
              />
              <Route
                path={routes.judge.challengeOverview()}
                element={
                  <ProtectedRoute allowedRoles={['judge', 'admin']}>
                    <JudgeChallengeOverview />
                  </ProtectedRoute>
                }
              />

              {/* ===== ADMIN ===== */}
              <Route
                path={routes.admin.proposals}
                element={
                  <ProtectedRoute allowedRoles={['admin']}>
                    <AdminProposals />
                  </ProtectedRoute>
                }
              />
              <Route
                path={routes.admin.coverage}
                element={
                  <ProtectedRoute allowedRoles={['admin']}>
                    <AdminCoverage />
                  </ProtectedRoute>
                }
              />
              <Route
                path={routes.admin.audit}
                element={
                  <ProtectedRoute allowedRoles={['admin']}>
                    <AdminAudit />
                  </ProtectedRoute>
                }
              />
              <Route
                path={routes.admin.pointsCorrection}
                element={
                  <ProtectedRoute allowedRoles={['admin']}>
                    <AdminPointsCorrection />
                  </ProtectedRoute>
                }
              />
              <Route
                path={routes.admin.events}
                element={
                  <ProtectedRoute allowedRoles={['admin']}>
                    <AdminEvents />
                  </ProtectedRoute>
                }
              />
              {/* Pannello admin: candidature sponsorizzazione + role requests */}
              <Route
                path={routes.admin.sponsorships}
                element={
                  <ProtectedRoute allowedRoles={['admin']}>
                    <AdminSponsorships />
                  </ProtectedRoute>
                }
              />
              <Route
                path={routes.admin.organizations}
                element={
                  <ProtectedRoute allowedRoles={['admin']}>
                    <AdminOrganizations />
                  </ProtectedRoute>
                }
              />
              <Route
                path={routes.admin.consents}
                element={
                  <ProtectedRoute allowedRoles={['admin']}>
                    <AdminConsents />
                  </ProtectedRoute>
                }
              />
              <Route
                path={routes.admin.accountDeletion}
                element={
                  <ProtectedRoute allowedRoles={['admin']}>
                    <AdminAccountDeletion />
                  </ProtectedRoute>
                }
              />
              <Route
                path={routes.admin.learningPaths}
                element={
                 <ProtectedRoute allowedRoles={['admin']}>
                   <AdminLearningPaths />
                 </ProtectedRoute>
                 }
               />
              {/* Report di evento (8a, passo 6): chi lo legge lo decide il BE
                  (admin, e i membri dell'ente proprietario). Qui basta il login. */}
              <Route
                path={routes.events.report()}
                element={
                  <ProtectedRoute allowedRoles={['user', 'judge', 'admin', 'sponsor']}>
                    <EventReport />
                  </ProtectedRoute>
                }
              />
              <Route path={routes.admin.eventReport()} element={<RedirectReport />} />
              {/* Report pubblico (8b, passo 7b): chi lo gestisce lo decide il BE */}
              <Route
                path={routes.events.publicReport()}
                element={
                  <ProtectedRoute allowedRoles={['user', 'judge', 'admin', 'sponsor']}>
                    <EventPublicReport />
                  </ProtectedRoute>
                }
              />
              {/* Chiusura del progetto (8b, passo 8b): chi la conferma lo decide il BE */}
              <Route
                path={routes.events.closure()}
                element={
                  <ProtectedRoute allowedRoles={['user', 'judge', 'admin', 'sponsor']}>
                    <EventClosure />
                  </ProtectedRoute>
                }
              />
              {/* Contatti dell'evento (8a, passo 9): regole d'uso, contatto privacy e
                  scaricamento. Chi la apre lo decide il BE (referenti e admin). */}
              <Route
                path={routes.events.contacts()}
                element={
                  <ProtectedRoute allowedRoles={['user', 'judge', 'admin', 'sponsor']}>
                    <EventContacts />
                  </ProtectedRoute>
                }
              />

              {/* ===== 404 ===== */}
              <Route path="*" element={<NotFound />} />

            </Routes>
          </main>

          <Footer />
        </div>
      </Router>
    </AuthProvider>
  );
}
