import { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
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

function RouteFallback() {
  return (
    <main
      className="grid min-h-[65vh] place-items-center px-4 pb-12 pt-28"
      aria-live="polite"
      aria-busy="true"
    >
      <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.035] px-5 py-4 text-sm text-zinc-400">
        <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/20 border-t-indigo-300" />
        Menyiapkan halaman...
      </div>
    </main>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <Suspense fallback={<RouteFallback />}>
        <Routes>
          <Route path="/" element={<Home />} />

          <Route path="/scripts" element={<Listing kind="Script" />} />
          <Route path="/snippets" element={<Listing kind="Snippet" />} />
          <Route path="/baileys" element={<Listing kind="Baileys" />} />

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
