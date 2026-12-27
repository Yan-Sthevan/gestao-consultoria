import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { Loading } from './components/ui';
import { useSessionStatus } from './lib/session';
import { SignIn } from './pages/Access';
import { AreaPage } from './pages/AreaPage';
import { DiagnosticLayout } from './pages/DiagnosticLayout';
import { DiagnosticList } from './pages/DiagnosticList';
import { Measurements } from './pages/Measurements';
import { NewDiagnostic } from './pages/NewDiagnostic';
import { Observations } from './pages/Observations';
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
            <Route index element={<Radar />} />
            <Route path="observacoes" element={<Observations />} />
            <Route path="medicoes" element={<Measurements />} />
            <Route path="areas/:area" element={<AreaPage />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </HashRouter>
  );
}
