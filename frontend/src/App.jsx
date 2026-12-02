import React, { useState, useEffect } from 'react';
import AntigravityCanvas from './components/AntigravityCanvas';
import AdminVaultView from './components/AdminVaultView';
import SentinelWarningsView from './components/SentinelWarningsView';
import CorneliusPageView from './components/CorneliusPageView';
import HomePage from './pages/HomePage';
import { DEFAULT_BOOTSTRAP } from './constants/defaultBootstrap';

export default function App() {
  const [route, setRoute] = useState(() => window.location.pathname || '/');
  const [routeFadeState, setRouteFadeState] = useState('in'); // 'in' | 'out'
  const [bootstrap, setBootstrap] = useState(DEFAULT_BOOTSTRAP);

  const navigate = (newPath) => {
    if (newPath === route) return;
    setRouteFadeState('out');
    setTimeout(() => {
      window.history.pushState({}, '', newPath);
      setRoute(newPath);
      window.scrollTo({ top: 0, behavior: 'instant' });
      requestAnimationFrame(() => {
        setRouteFadeState('in');
      });
    }, 220);
  };

  useEffect(() => {
    const onPopState = () => setRoute(window.location.pathname || '/');
    window.addEventListener('popstate', onPopState);

    fetch('/api/v1/public/bootstrap')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data && data.projects) {
          setBootstrap(data);
        }
      })
      .catch(() => {});

    // CyberSafety Heuristic: Silent warning signal if DevTools shortcut is pressed
    const onKeyDown = (e) => {
      if (
        e.key === 'F12' ||
        (e.ctrlKey && e.shiftKey && (e.key === 'I' || e.key === 'J' || e.key === 'C')) ||
        (e.ctrlKey && e.key === 'U')
      ) {
        fetch('/api/v1/telemetry/signal', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            type: 'DEVTOOLS_INSPECT_ATTEMPT',
            path: window.location.pathname,
            detail: `Atalho de inspeção detectado (${e.key}) — Código fonte protegido no backend Java`
          })
        }).catch(() => {});
      }
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      window.removeEventListener('popstate', onPopState);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  const renderActivePage = () => {
    if (route === '/cornelius') {
      return (
        <CorneliusPageView
          corneliusInitial={bootstrap.cornelius || DEFAULT_BOOTSTRAP.cornelius}
          initialTab="CHAT"
          onNavigate={navigate}
        />
      );
    }

    if (route === '/errorcause') {
      return (
        <CorneliusPageView
          corneliusInitial={bootstrap.cornelius || DEFAULT_BOOTSTRAP.cornelius}
          initialTab="ERRORCAUSE"
          onNavigate={navigate}
        />
      );
    }

    if (route === '/hb-admin' || route === '/admin') {
      return <AdminVaultView onNavigate={navigate} />;
    }

    if (route === '/sentinel-warnings' || route === '/warnings') {
      return <SentinelWarningsView onNavigate={navigate} />;
    }

    return <HomePage bootstrap={bootstrap} onNavigate={navigate} />;
  };

  return (
    <>
      <AntigravityCanvas />
      <div
        className={`page-wrapper route-fade-stage ${
          routeFadeState === 'out' ? 'route-fade-out' : 'route-fade-in'
        }`}
      >
        {renderActivePage()}
      </div>
    </>
  );
}
