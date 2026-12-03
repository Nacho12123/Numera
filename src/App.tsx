import { HashRouter, Link, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { ProgressProvider } from './engine/ProgressContext';
import { I18nProvider, useI18n } from './i18n';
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

// HashRouter: GitHub Pages no reescribe rutas, así que las URL usan #/ruta
export function App() {
  return (
    <I18nProvider>
      <ProgressProvider>
        <HashRouter>
          <Routes>
            <Route element={<Layout />}>
              <Route index element={<Landing />} />
              <Route path="practicar" element={<Practice />} />
              <Route path="practicar/:grade" element={<Session />} />
              <Route path="docente" element={<Teacher />} />
              <Route path="motor" element={<Engine />} />
              <Route path="*" element={<NotFound />} />
            </Route>
          </Routes>
        </HashRouter>
      </ProgressProvider>
    </I18nProvider>
  );
}
