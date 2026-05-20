import { Toaster } from "@/components/ui/toaster"
import { QueryClientProvider } from '@tanstack/react-query'
import { queryClientInstance } from '@/lib/query-client'
import { BrowserRouter as Router, Route, Routes, useLocation, useParams, Navigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import PageNotFound from './lib/PageNotFound';
import { AuthProvider, useAuth } from '@/lib/AuthContext';
import UserNotRegisteredError from '@/components/UserNotRegisteredError';

import AppShell from './components/AppShell';
import Dashboard from './pages/Dashboard';
import Projets from './pages/Projets';
import ProjetDetail from './pages/ProjetDetail';
import TableauKanban from './pages/TableauKanban';
import ProjetParametres from './pages/parametres/ProjetParametres.jsx';
import ODCP from './pages/ODCP';
import BonsTravail from './pages/BonsTravail';
import Reunions from './pages/Reunions';
import Livrables from './pages/Livrables';
import Approbations from './pages/Approbations';
import StockChantier from './pages/StockChantier';
import Inspections from './pages/Inspections';
import Observations from './pages/Observations';
import Incidents from './pages/Incidents';
import SSTEDashboard from './pages/SSTEDashboard';
import SSTECalendrier from './pages/SSTECalendrier';
import FinanceAnalyticsDashboard from './pages/FinanceAnalyticsDashboard';
import RolesUsers from './pages/admin/RolesUsers';
import AdminUsers from './pages/admin/AdminUsers';
import AdminGroups from './pages/admin/AdminGroups';
import Administration from './pages/admin/Administration';
import Documents from './pages/Documents';
import FinanceDashboard from './pages/finance/FinanceDashboard';
import FinanceDossierDetail from './pages/finance/FinanceDossierDetail';
import DailyReportDetail from './pages/finance/DailyReportDetail';
import DailyReportNew from './pages/finance/DailyReportNew';
import MainOeuvreNew from './pages/finance/MainOeuvreNew';
import ImportAzureUsers from './pages/admin/ImportAzureUsers';
import ProjetPhotos from './pages/ProjetPhotos';
import ProjetAnalytics from './pages/ProjetAnalytics';
import ProjetCalendrier from './pages/ProjetCalendrier';
import Logistique from './pages/Logistique';

function ProjetRedirect() {
  const { id } = useParams();
  return <Navigate to={`/projets/${id}/detail`} replace />;
}

const pageVariants = {
  initial: { opacity: 0, y: 8 },
  in:      { opacity: 1, y: 0 },
  out:     { opacity: 0, y: -8 },
};
const pageTransition = { duration: 0.18, ease: 'easeInOut' };

function AnimatedRoutes({ user }) {
  const location = useLocation();
  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={location.pathname}
        initial="initial"
        animate="in"
        exit="out"
        variants={pageVariants}
        transition={pageTransition}
        style={{ flex: 1, minHeight: 0 }}
      >
        <Routes location={location}>
          <Route element={<AppShell user={user} />}>
            <Route path="/" element={<Dashboard />} />
            <Route path="/projets" element={<Projets />} />
            <Route path="/projets/:id" element={<ProjetRedirect />} />
            <Route path="/projets/:id/detail" element={<ProjetDetail />} />
            <Route path="/projets/:id/kanban" element={<TableauKanban />} />
            <Route path="/projets/:id/parametres" element={<ProjetParametres />} />
            <Route path="/projets/:id/odcp" element={<ODCP />} />
            <Route path="/projets/:id/bt" element={<BonsTravail />} />
            <Route path="/projets/:id/reunions" element={<Reunions />} />
            <Route path="/projets/:id/livrables" element={<Livrables />} />
            <Route path="/odcp" element={<ODCP />} />
            <Route path="/bt" element={<BonsTravail />} />
            <Route path="/reunions" element={<Reunions />} />
            <Route path="/livrables" element={<Livrables />} />
            <Route path="/documents" element={<Documents />} />
            <Route path="/settings" element={<ProjetParametres />} />
            <Route path="/approbations" element={<Approbations />} />
            <Route path="/projets/:id/stock" element={<StockChantier />} />
            <Route path="/projets/:id/photos" element={<ProjetPhotos />} />
            <Route path="/projets/:id/analytics" element={<ProjetAnalytics />} />
            <Route path="/projets/:id/calendrier" element={<ProjetCalendrier />} />
            <Route path="/projets/:id/logistique" element={<Logistique />} />
            <Route path="/stock" element={<StockChantier />} />
            <Route path="/inspections" element={<Inspections />} />
            <Route path="/observations" element={<Observations />} />
            <Route path="/incidents" element={<Incidents />} />
            <Route path="/projets/:id/inspections" element={<Inspections />} />
            <Route path="/projets/:id/observations" element={<Observations />} />
            <Route path="/projets/:id/incidents" element={<Incidents />} />
            <Route path="/sste" element={<SSTEDashboard />} />
            <Route path="/sste/calendrier" element={<SSTECalendrier />} />
            <Route path="/finance" element={<FinanceDashboard />} />
            <Route path="/finance/rapport/new" element={<DailyReportNew />} />
            <Route path="/finance/main-oeuvre/new" element={<MainOeuvreNew />} />
            <Route path="/finance-analytics" element={<FinanceAnalyticsDashboard />} />
            <Route path="/finance/:dossierId" element={<FinanceDossierDetail />} />
             <Route path="/finance/:dossierId/rapport/:reportId" element={<DailyReportDetail />} />
            <Route path="/admin" element={<Administration />} />
            <Route path="/admin/roles-users" element={<RolesUsers />} />
            <Route path="/admin/users" element={<AdminUsers />} />
            <Route path="/admin/groups" element={<AdminGroups />} />
            <Route path="/admin/import-azure" element={<ImportAzureUsers />} />
          </Route>
          <Route path="*" element={<PageNotFound />} />
        </Routes>
      </motion.div>
    </AnimatePresence>
  );
}

const AuthenticatedApp = () => {
  const { isLoadingAuth, isLoadingPublicSettings, authError, navigateToLogin, user } = useAuth();

  if (isLoadingPublicSettings || isLoadingAuth) {
    return (
      <div className="fixed inset-0 flex items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-4">
          <div className="w-10 h-10 border-4 border-primary/30 border-t-primary rounded-full animate-spin" />
          <p className="text-sm text-muted-foreground">Chargement…</p>
        </div>
      </div>
    );
  }

  if (authError) {
    if (authError.type === 'user_not_registered') {
      return <UserNotRegisteredError />;
    } else if (authError.type === 'auth_required') {
      navigateToLogin();
      return null;
    }
  }

  return <AnimatedRoutes user={user} />;
};

function App() {
  return (
    <AuthProvider>
      <QueryClientProvider client={queryClientInstance}>
        <Router>
          <AuthenticatedApp />
        </Router>
        <Toaster />
      </QueryClientProvider>
    </AuthProvider>
  );
}

export default App;