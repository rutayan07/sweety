import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './AuthContext.jsx';
import ProtectedRoute from './ProtectedRoute.jsx';
import AppShell from './components/AppShell.jsx';
import Login from './pages/Login.jsx';
import Signup from './pages/Signup.jsx';

function Placeholder({ title, description }) {
  return (
    <section className="page">
      <header className="page-head">
        <div>
          <p className="eyebrow">Sweety</p>
          <h1>{title}</h1>
          <p className="page-intro">{description}</p>
        </div>
      </header>
      <div className="placeholder-panel">
        <p>This screen is on its way.</p>
      </div>
    </section>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<Signup />} />

          <Route element={<ProtectedRoute />}>
            <Route element={<AppShell />}>
              <Route path="/" element={<Navigate to="/readings" replace />} />
              <Route
                path="/readings"
                element={
                  <Placeholder
                    title="Readings"
                    description="Your daily blood glucose check-ins will live here."
                  />
                }
              />
              <Route
                path="/reports"
                element={
                  <Placeholder
                    title="Reports"
                    description="Simple summaries of your readings will live here."
                  />
                }
              />
            </Route>
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
