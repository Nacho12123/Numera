import { HashRouter, Link, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { ProgressProvider } from './engine/ProgressContext';
import { I18nProvider, useI18n } from './i18n';
import { AuthProvider, useAuth } from './lib/auth';
import { AuthPage, NewPassword } from './pages/app/AuthPage';
import { RequireRole } from './pages/app/common';
import { Enter } from './pages/app/Enter';
import { Privacy, Terms } from './pages/app/Legal';
import { ParentHome } from './pages/app/ParentApp';
import { StudentLogin, StudentShell } from './pages/app/Student';
import { ClassPage, PrintCards, PrintLetters, TeacherHome } from './pages/app/TeacherApp';
import { Engine } from './pages/Engine';
import { Landing } from './pages/Landing';
import { Practice } from './pages/Practice';
import { Session } from './pages/Session';
import { Teacher } from './pages/Teacher';

function NotFound() {
  const { t } = useI18n();
  return (
    <section className="container page">
      <h1>{t('notFound.title')}</h1>
      <p style={{ marginTop: '1.5rem' }}>
        <Link className="btn btn-primary" to="/">
          {t('notFound.back')}
        </Link>
      </p>
    </section>
  );
}

function AppRoutes() {
  const { recovery } = useAuth();
  // Al volver desde el correo de recuperación se pide la contraseña nueva antes que nada
  if (recovery) return <NewPassword />;
  return (
    <Routes>
      <Route element={<Layout />}>
        {/* Sitio público y demo (progreso en el navegador) */}
        <Route index element={<Landing />} />
        <Route path="practicar" element={<Practice />} />
        <Route path="practicar/:grade" element={<Session />} />
        <Route path="docente" element={<Teacher />} />
        <Route path="motor" element={<Engine />} />
        <Route path="privacidad" element={<Privacy />} />
        <Route path="terminos" element={<Terms />} />

        {/* Producción (Supabase) */}
        <Route path="entrar" element={<Enter />} />
        <Route path="acceso/:role" element={<AuthPage />} />
        <Route path="estudiante" element={<StudentLogin />} />
        <Route path="app/estudiante" element={<StudentShell />}>
          <Route index element={<Practice />} />
          <Route path=":grade" element={<Session />} />
        </Route>
        <Route path="app/docente" element={<RequireRole role="teacher"><TeacherHome /></RequireRole>} />
        <Route path="app/docente/curso/:id" element={<RequireRole role="teacher"><ClassPage /></RequireRole>} />
        <Route path="app/docente/curso/:id/tarjetas" element={<RequireRole role="teacher"><PrintCards /></RequireRole>} />
        <Route path="app/docente/curso/:id/cartas" element={<RequireRole role="teacher"><PrintLetters /></RequireRole>} />
        <Route path="app/apoderado" element={<RequireRole role="parent"><ParentHome /></RequireRole>} />

        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}

// HashRouter: GitHub Pages no reescribe rutas, así que las URL usan #/ruta
export function App() {
  return (
    <I18nProvider>
      <AuthProvider>
        <ProgressProvider>
          <HashRouter>
            <AppRoutes />
          </HashRouter>
        </ProgressProvider>
      </AuthProvider>
    </I18nProvider>
  );
}
