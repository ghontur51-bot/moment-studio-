import React, { useEffect, useState } from 'react';
import { RoleChooser } from './pages/Home/RoleChooser';
import { PCBoothPage } from './pages/PC/PCBoothPage';
import { PhoneRemotePage } from './pages/Phone/PhoneRemotePage';
import { ExternalDisplayPage } from './pages/Display/ExternalDisplayPage';
import { ColorBoothPage } from './pages/Color/ColorBoothPage';

type RouteKey = 'home' | 'pc' | 'phone' | 'display' | 'color';

function resolveRoute(pathname: string, hash = ''): RouteKey {
  const clean = pathname.toLowerCase().replace(/\/+$/, '') || '/';
  if (clean === '/pc') return 'pc';
  if (clean === '/phone') return 'phone';
  if (clean === '/display') return 'display';
  if (clean === '/color' || clean === '/colur') return 'color';
  if (clean === '/' && hash.startsWith('#/')) {
    const hashPath = hash.slice(1).split('?')[0].toLowerCase().replace(/\/+$/, '') || '/';
    if (hashPath === '/pc') return 'pc';
    if (hashPath === '/phone') return 'phone';
    if (hashPath === '/display') return 'display';
    if (hashPath === '/color' || hashPath === '/colur') return 'color';
  }
  return 'home';
}

export default function App() {
  const [route, setRoute] = useState<RouteKey>(() =>
    resolveRoute(
      typeof window !== 'undefined' ? window.location.pathname : '/',
      typeof window !== 'undefined' ? window.location.hash : ''
    )
  );

  useEffect(() => {
    const onLocationChange = () => {
      setRoute(resolveRoute(window.location.pathname, window.location.hash));
    };
    window.addEventListener('popstate', onLocationChange);
    window.addEventListener('hashchange', onLocationChange);
    return () => {
      window.removeEventListener('popstate', onLocationChange);
      window.removeEventListener('hashchange', onLocationChange);
    };
  }, []);

  const navigate = (next: RouteKey) => {
    const targetPath = next === 'home' ? '/' : `/${next}`;
    window.history.pushState({}, '', targetPath);
    setRoute(next);
  };

  if (route === 'pc') return <PCBoothPage />;
  if (route === 'color') return <ColorBoothPage />;
  if (route === 'phone') return <PhoneRemotePage />;
  if (route === 'display') return <ExternalDisplayPage />;
  return <RoleChooser onSelectRole={navigate} />;
}
