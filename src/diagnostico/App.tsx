import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { Loading } from './components/ui';
import { useSessionStatus } from './lib/session';
import { SignIn } from './pages/Access';
import { ActionPlan } from './pages/ActionPlan';
import { AreaPage } from './pages/AreaPage';
import { ClientDataPage } from './pages/ClientDataPage';
import { DiagnosticLayout } from './pages/DiagnosticLayout';
import { DiagnosticList } from './pages/DiagnosticList';
import { FindingPage } from './pages/FindingPage';
import { Findings } from './pages/Findings';
import { Measurements } from './pages/Measurements';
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
        <Route element={<Layout />}>
          <Route index element={<DiagnosticList />} />
          <Route path="diagnosticos/novo" element={<NewDiagnostic />} />
          <Route path="diagnosticos/:id" element={<DiagnosticLayout />}>
            <Route index element={<Overview />} />
            <Route path="radar" element={<Radar />} />
            <Route path="observacoes" element={<Observations />} />
            <Route path="achados" element={<Findings />} />
            <Route path="achados/novo" element={<NewFinding />} />
            <Route path="achados/:achado" element={<FindingPage />} />
            <Route path="plano" element={<ActionPlan />} />
            <Route path="medicoes" element={<Measurements />} />
            <Route path="areas/:area" element={<AreaPage />} />
          </Route>
          <Route path="clientes/:cliente" element={<ClientDataPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </HashRouter>
  );
}
