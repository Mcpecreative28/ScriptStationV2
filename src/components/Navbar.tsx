import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  BookOpen, ChevronRight, Code2, Download, Home, LogIn, LogOut, Menu,
  MessageCircle, PanelsTopLeft, ScanSearch, Search, ShieldCheck, Store,
  Terminal, Tv, UserRound, X,
} from 'lucide-react';
import type { User } from 'firebase/auth';

const allNav = [
  { label: 'Overview', href: '/', icon: Home, group: 'Workspace' },
  { label: 'Scripts', href: '/scripts', icon: Code2, group: 'Workspace' },
  { label: 'Snippets', href: '/snippets', icon: Terminal, group: 'Workspace' },
  { label: 'Baileys', href: '/baileys', icon: BookOpen, group: 'Workspace' },
  { label: 'Search', href: '/search', icon: Search, group: 'Tools' },
  { label: 'AMFinder', href: '/amfinder', icon: ScanSearch, group: 'Tools' },
  { label: 'Downloader', href: '/downloader', icon: Download, group: 'Tools' },
  { label: 'Rooms', href: '/rooms', icon: MessageCircle, group: 'Community' },
  { label: 'Marketplace', href: '/marketplace', icon: Store, group: 'Community' },
  { label: 'SSStream', href: '/anime', icon: Tv, group: 'Media' },
  { label: 'AniWan', href: '/aniwan', icon: PanelsTopLeft, group: 'Media' },
];

function isActivePath(pathname: string, href: string) {
  if (href === '/') return pathname === '/';
  return pathname === href || pathname.startsWith(`${href}/`);
}

export default function Navbar() {
  const location = useLocation();
  const navigate = useNavigate();
  const [user, setUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    let active = true;
    let unsubscribe: () => void = () => {};

    void (async () => {
      try {
        const [{ auth }, { getIdTokenResult, onAuthStateChanged }] = await Promise.all([
          import('../lib/firebase-auth'),
          import('firebase/auth'),
        ]);
        if (!active || !auth) return;
        unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
          if (!active) return;
          setUser(currentUser);
          setIsAdmin(false);
          if (!currentUser) return;
          try {
            const token = await getIdTokenResult(currentUser, true);
            if (active && auth.currentUser === currentUser) setIsAdmin(token.claims.admin === true);
          } catch (error) {
            console.error('NAVBAR_CLAIM_ERROR:', error);
          }
        });
      } catch (error) {
        console.error('NAVBAR_AUTH_INIT_ERROR:', error);
      }
    })();

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  useEffect(() => setMenuOpen(false), [location.pathname]);

  useEffect(() => {
    if (!menuOpen) return;
    const previous = document.body.style.overflow;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMenuOpen(false);
        menuButtonRef.current?.focus();
      }
    };
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target;
      if (target instanceof Node && !menuButtonRef.current?.parentElement?.contains(target)) setMenuOpen(false);
    };
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('pointerdown', onPointerDown);
    return () => {
      document.body.style.overflow = previous;
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('pointerdown', onPointerDown);
    };
  }, [menuOpen]);

  async function handleLogout() {
    try {
      setLoggingOut(true);
      const [{ auth }, { signOut }] = await Promise.all([
        import('../lib/firebase-auth'),
        import('firebase/auth'),
      ]);
      if (!auth) return;
      await signOut(auth);
      setMenuOpen(false);
      navigate('/', { replace: true });
    } catch (error) {
      console.error('NAVBAR_LOGOUT_ERROR:', error);
    } finally {
      setLoggingOut(false);
    }
  }

  const displayName = user?.displayName || user?.email?.split('@')[0] || 'Account';
  const photoURL = user?.photoURL || '';

  return (
    <header className="ss-topbar">
      <div className="ss-topbar__inner">
        <Link to="/" className="ss-brand" aria-label="ScriptStation V2 home">
          <img src="/scriptstation-v2.svg" alt="" aria-hidden="true" />
          <span>
            <span className="ss-brand__name">ScriptStation<span>V2</span></span>
            <span className="ss-brand__edition">Independent developer hub</span>
          </span>
        </Link>

        <div className="ss-topbar__actions">
          <Link to="/search" className="ss-topbar__action" aria-label="Search all resources">
            <Search size={15} />
            <span className="ss-topbar__action-label">Search</span>
          </Link>

          {user ? (
            <>
              <Link to="/dashboard" className="ss-topbar__action" title="Dashboard">
                {photoURL ? <img src={photoURL} alt="" className="h-5 w-5 rounded-full object-cover" /> : <UserRound size={15} />}
                <span className="ss-topbar__action-label max-w-28 truncate">{displayName}</span>
              </Link>
              {isAdmin && <Link to="/admin" className="ss-topbar__action" aria-label="Admin panel" title="Admin panel"><ShieldCheck size={16} /></Link>}
              <button type="button" onClick={handleLogout} disabled={loggingOut} className="ss-topbar__action hidden sm:inline-flex">
                <LogOut size={14} />
                <span className="ss-topbar__action-label">{loggingOut ? 'Keluar...' : 'Logout'}</span>
              </button>
            </>
          ) : (
            <Link to="/login" className="ss-topbar__action ss-topbar__action--primary">
              <LogIn size={14} />
              <span className="ss-topbar__action-label">Login</span>
            </Link>
          )}

          <div className="ss-topbar__menu">
            <button
              ref={menuButtonRef}
              type="button"
              onClick={() => setMenuOpen((value) => !value)}
              aria-label={menuOpen ? 'Close navigation' : 'Open navigation'}
              aria-expanded={menuOpen}
              aria-haspopup="true"
              aria-controls="ss-navigation-panel"
              className="ss-topbar__action"
            >
              {menuOpen ? <X size={17} /> : <Menu size={17} />}
              <span className="ss-topbar__action-label">Browse</span>
            </button>

            {menuOpen && (
              <div id="ss-navigation-panel" className="ss-menu-panel" role="region" aria-label="All ScriptStation pages">
                <div className="mb-4 flex items-start justify-between gap-3">
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-[.18em] text-[#c6df75]">Directory</p>
                    <h2 className="mt-1 text-lg font-semibold tracking-tight text-white">Explore the station</h2>
                  </div>
                  <span className="font-mono text-[10px] text-zinc-500">11 DESTINATIONS</span>
                </div>

                {['Workspace', 'Tools', 'Community', 'Media'].map((group) => (
                  <section className="mb-4 last:mb-0" key={group}>
                    <h3 className="mb-2 text-[9px] font-semibold uppercase tracking-[.16em] text-zinc-600">{group}</h3>
                    <nav className="ss-menu-grid" aria-label={group}>
                      {allNav.filter((item) => item.group === group).map(({ label, href, icon: Icon }) => {
                        const active = isActivePath(location.pathname, href);
                        return (
                          <Link key={href} to={href} aria-current={active ? 'page' : undefined} className="ss-menu-link">
                            <Icon size={15} />
                            <span>{label}</span>
                            <ChevronRight size={13} className="ml-auto opacity-35" />
                          </Link>
                        );
                      })}
                    </nav>
                  </section>
                ))}

                {user && (
                  <div className="mt-4 flex items-center justify-between gap-3 border-t border-white/[.08] pt-4">
                    <div className="flex min-w-0 items-center gap-2.5">
                      {photoURL ? <img src={photoURL} alt="" className="h-8 w-8 rounded-full object-cover" /> : <UserRound size={17} />}
                      <span className="truncate text-xs text-zinc-300">{displayName}</span>
                    </div>
                    <button type="button" onClick={handleLogout} disabled={loggingOut} className="ss-topbar__action">
                      <LogOut size={14} />
                      <span>{loggingOut ? 'Keluar...' : 'Logout'}</span>
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
