import React, { useEffect, useState } from 'react';
import { RoleChooser } from './pages/Home/RoleChooser';
import { PCBoothPage } from './pages/PC/PCBoothPage';
import { PhoneRemotePage } from './pages/Phone/PhoneRemotePage';
import { ExternalDisplayPage } from './pages/Display/ExternalDisplayPage';

type RouteKey = 'home' | 'pc' | 'phone' | 'display';

function resolveRoute(pathname: string): RouteKey {
  const clean = pathname.toLowerCase().replace(/\/+$/, '') || '/';
  if (clean === '/pc') return 'pc';
  if (clean === '/phone') return 'phone';
  if (clean === '/display') return 'display';
  return 'home';
}

export default function App() {
  const [route, setRoute] = useState<RouteKey>(() =>
    resolveRoute(typeof window !== 'undefined' ? window.location.pathname : '/')
  );

  useEffect(() => {
    const onPopState = () => {
      setRoute(resolveRoute(window.location.pathname));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = (next: RouteKey) => {
    const targetPath = next === 'home' ? '/' : `/${next}`;
    window.history.pushState({}, '', targetPath);
    setRoute(next);
  };

  if (route === 'pc') return <PCBoothPage />;
  if (route === 'phone') return <PhoneRemotePage />;
  if (route === 'display') return <ExternalDisplayPage />;
  return <RoleChooser onSelectRole={navigate} />;
}
