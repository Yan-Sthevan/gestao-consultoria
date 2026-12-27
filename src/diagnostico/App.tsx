import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { Loading } from './components/ui';
import { useSessionStatus } from './lib/session';
import { SignIn } from './pages/Access';
import { ActionPlan } from './pages/ActionPlan';
import { Analysis } from './pages/Analysis';
import { AreaPage } from './pages/AreaPage';
import { ClientDataPage } from './pages/ClientDataPage';
import { Backups } from './pages/Backups';
import { CompanyList } from './pages/CompanyList';
import { CompanyPage } from './pages/CompanyPage';
import { DiagnosticLayout } from './pages/DiagnosticLayout';
import { FindingPage } from './pages/FindingPage';
import { Findings } from './pages/Findings';
import { NewDiagnostic } from './pages/NewDiagnostic';
import { NewFinding } from './pages/NewFinding';
import { Observations } from './pages/Observations';
import { Overview } from './pages/Overview';
import { Radar } from './pages/Radar';

export function App() {
  const status = useSessionStatus();
  if (status === 'loading') return <Loading />;
  if (status === 'signedOut') return <SignIn />;
  return (
    <HashRouter>
      <Routes>
        <Route path="diagnosticos/:id" element={<DiagnosticLayout />}>
          <Route index element={<Overview />} />
          <Route path="radar" element={<Radar />} />
          <Route path="observacoes" element={<Observations />} />
          <Route path="achados" element={<Findings />} />
          <Route path="achados/novo" element={<NewFinding />} />
          <Route path="achados/:achado" element={<FindingPage />} />
          <Route path="plano" element={<ActionPlan />} />
          <Route path="analises" element={<Analysis />} />
          <Route path="areas/:area" element={<AreaPage />} />
        </Route>
        <Route element={<Layout />}>
          <Route index element={<CompanyList />} />
          <Route path="diagnosticos/novo" element={<NewDiagnostic />} />
          <Route path="copias" element={<Backups />} />
          <Route path="empresas/:cliente" element={<CompanyPage />} />
          <Route path="empresas/:cliente/dados" element={<ClientDataPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </HashRouter>
  );
}
