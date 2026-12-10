import { lazy, Suspense, useLayoutEffect, useRef } from 'react';
import { gsap } from 'gsap';
import { BrowserRouter, Routes, Route, useLocation, useNavigationType } from 'react-router-dom';
import { PageSkeleton } from './components/Skeleton';
import './index.css';

const Home = lazy(() => import('./pages/Home'));
const Listing = lazy(() => import('./pages/Listing'));
const ResourceDetail = lazy(() => import('./pages/ResourceDetail'));
const Upload = lazy(() => import('./pages/Upload'));
const Login = lazy(() => import('./pages/Login'));
const Dashboard = lazy(() => import('./pages/Dashboard'));
const Admin = lazy(() => import('./pages/Admin'));
const Search = lazy(() => import('./pages/Search'));
const Rooms = lazy(() => import('./pages/Rooms'));
const Marketplace = lazy(() => import('./pages/Marketplace'));
const AMFinder = lazy(() => import('./pages/AMFinder'));
const Downloader = lazy(() => import('./pages/Downloader'));
const Placeholder = lazy(() => import('./pages/Placeholder'));
const AnimeHome = lazy(() => import('./pages/anime/AnimeHome'));
const AnimeSearch = lazy(() => import('./pages/anime/AnimeSearch'));
const AnimeDetail = lazy(() => import('./pages/anime/AnimeDetail'));
const AnimeWatch = lazy(() => import('./pages/anime/AnimeWatch'));
const AniWan = lazy(() => import('./pages/AniWan'));

function RouteFallback() { return <PageSkeleton />; }

function RouteMotion() {
  const location = useLocation();
  const previousPath = useRef(location.pathname);
  useLayoutEffect(() => {
    if (previousPath.current === location.pathname) return;
    previousPath.current = location.pathname;
    const stage = document.querySelector('.ss-page-stage > *');
    if (!stage || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const tween = gsap.fromTo(stage, { opacity: 0, y: 10, filter: 'blur(3px)' }, {
      opacity: 1, y: 0, filter: 'blur(0px)', duration: .36, ease: 'power2.out', clearProps: 'opacity,transform,filter',
    });
    return () => { tween.kill(); };
  }, [location.pathname]);
  return null;
}

function RouteMemory() {
  const location = useLocation();
  const navigationType = useNavigationType();

  useLayoutEffect(() => {
    const key = `ss:v2:scroll:${location.key}`;
    if (navigationType === 'POP') {
      let saved = 0;
      try { saved = Number(sessionStorage.getItem(key)) || 0; } catch {}
      window.scrollTo(0, saved);
    } else {
      window.scrollTo(0, 0);
    }
    const save = () => { try { sessionStorage.setItem(key, String(window.scrollY)); } catch {} };
    window.addEventListener('scroll', save, { passive: true });
    window.addEventListener('pagehide', save);
    return () => {
      save();
      window.removeEventListener('scroll', save);
      window.removeEventListener('pagehide', save);
    };
  }, [location.key, navigationType]);
  return null;
}

export default function App() {
  return (
    <BrowserRouter>
      <RouteMemory />
      <RouteMotion />
      <Suspense fallback={<RouteFallback />}>
        <Routes>
          <Route path="/" element={<Home />} />

          <Route path="/scripts" element={<Listing key="scripts" kind="Script" />} />
          <Route path="/snippets" element={<Listing key="snippets" kind="Snippet" />} />
          <Route path="/baileys" element={<Listing key="baileys" kind="Baileys" />} />

          <Route path="/snippets/:id" element={<ResourceDetail />} />
          <Route path="/baileys/:id" element={<ResourceDetail />} />
          <Route path="/scripts/:id" element={<ResourceDetail />} />

          <Route path="/scripts/upload" element={<Upload />} />
          <Route path="/snippets/upload" element={<Upload />} />
          <Route path="/baileys/upload" element={<Upload />} />
          <Route path="/amfinder" element={<AMFinder />} />
          <Route path="/downloader" element={<Downloader />} />

          <Route path="/login" element={<Login />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/search" element={<Search />} />
          <Route path="/rooms" element={<Rooms />} />
          <Route path="/marketplace" element={<Marketplace />} />
          <Route path="/admin" element={<Admin />} />

          <Route path="/anime" element={<AnimeHome />} />
          <Route path="/anime/search" element={<AnimeSearch />} />
          <Route path="/anime/:slug" element={<AnimeDetail />} />
          <Route path="/anime/watch/:slug/:episode" element={<AnimeWatch />} />

          <Route path="/aniwan" element={<AniWan />} />

          <Route
            path="*"
            element={<Placeholder title="404 — Page not found" />}
          />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}
