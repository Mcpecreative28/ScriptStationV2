import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowUpRight, BookOpen, ChevronRight, Code2, Command, Download, Home,
  LogIn, LogOut, Menu, MessageCircle, PanelsTopLeft, ScanSearch, Search,
  ShieldCheck, Store, Terminal, Tv, UserRound, X,
} from 'lucide-react';
import { gsap } from 'gsap';
import type { User } from 'firebase/auth';

const allNav = [
  { label: 'Overview', href: '/', icon: Home, group: 'Workspace' },
  { label: 'Scripts', href: '/scripts', icon: Code2, group: 'Workspace' },
  { label: 'Snippets', href: '/snippets', icon: Terminal, group: 'Workspace' },
  { label: 'Baileys', href: '/baileys', icon: BookOpen, group: 'Workspace' },
  { label: 'Search', href: '/search', icon: Search, group: 'Tools' },
  { label: 'AM Finder', href: '/amfinder', icon: ScanSearch, group: 'Tools' },
  { label: 'Downloader', href: '/downloader', icon: Download, group: 'Tools' },
  { label: 'Rooms', href: '/rooms', icon: MessageCircle, group: 'Community' },
  { label: 'Marketplace', href: '/marketplace', icon: Store, group: 'Community' },
  { label: 'SSStream', href: '/anime', icon: Tv, group: 'Media' },
  { label: 'AniWan', href: '/aniwan', icon: PanelsTopLeft, group: 'Media' },
];

function isActivePath(pathname: string, href: string) {
  return href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(`${href}/`);
}

export default function Navbar() {
  const location = useLocation();
  const navigate = useNavigate();
  const [user, setUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [paletteQuery, setPaletteQuery] = useState('');
  const [loggingOut, setLoggingOut] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const paletteInputRef = useRef<HTMLInputElement>(null);
  const paletteDialogRef = useRef<HTMLDivElement>(null);
  const paletteItems = useMemo(() => allNav.filter((item) => {
    const query = paletteQuery.trim().toLowerCase();
    return !query || `${item.label} ${item.group}`.toLowerCase().includes(query);
  }), [paletteQuery]);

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
          } catch (error) { console.error('NAVBAR_CLAIM_ERROR:', error); }
        });
      } catch (error) { console.error('NAVBAR_AUTH_INIT_ERROR:', error); }
    })();
    return () => { active = false; unsubscribe(); };
  }, []);

  useEffect(() => {
    setMenuOpen(false);
    setPaletteOpen(false);
    setPaletteQuery('');
  }, [location.pathname]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setMenuOpen(false);
        setPaletteOpen((open) => !open);
      } else if (event.key === 'Escape') {
        setPaletteOpen(false);
        setMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    if (!paletteOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    paletteInputRef.current?.focus();
    return () => { document.body.style.overflow = previous; };
  }, [paletteOpen]);

  useLayoutEffect(() => {
    if (!paletteOpen || !paletteDialogRef.current) return;
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduceMotion) return;
    const context = gsap.context(() => {
      gsap.fromTo(paletteDialogRef.current, { y: 18, opacity: 0, scale: .985 }, {
        y: 0, opacity: 1, scale: 1, duration: .42, ease: 'power3.out', clearProps: 'transform',
      });
    }, paletteDialogRef);
    return () => context.revert();
  }, [paletteOpen]);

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
    } catch (error) { console.error('NAVBAR_LOGOUT_ERROR:', error); }
    finally { setLoggingOut(false); }
  }

  function openPage(href: string) {
    setPaletteOpen(false);
    setPaletteQuery('');
    navigate(href);
  }

  const displayName = user?.displayName || user?.email?.split('@')[0] || 'Account';
  const photoURL = user?.photoURL || '';

  return (
    <>
      <header className="ss-topbar">
        <div className="ss-topbar__inner">
          <Link to="/" className="ss-brand" aria-label="ScriptStation V2 home">
            <img src="/scriptstation-v2.svg" alt="" aria-hidden="true" />
            <span>
              <span className="ss-brand__name">ScriptStation<span>V2</span></span>
              <span className="ss-brand__edition">Independent developer hub</span>
            </span>
          </Link>

          <button type="button" className="ss-command-trigger" onClick={() => { setMenuOpen(false); setPaletteOpen(true); }} aria-label="Open quick navigation">
            <Search size={15} />
            <span>Search pages and tools</span>
            <kbd>Ctrl K</kbd>
          </button>

          <div className="ss-topbar__actions">
            {user ? (
              <>
                <Link to="/dashboard" className="ss-topbar__action" title="Dashboard">
                  {photoURL ? <img src={photoURL} alt="" className="h-5 w-5 rounded-full object-cover" /> : <UserRound size={15} />}
                  <span className="ss-topbar__action-label max-w-28 truncate">{displayName}</span>
                </Link>
                {isAdmin && <Link to="/admin" className="ss-topbar__action" aria-label="Admin panel" title="Admin panel"><ShieldCheck size={16} /></Link>}
                <button type="button" onClick={handleLogout} disabled={loggingOut} className="ss-topbar__action hidden sm:inline-flex">
                  <LogOut size={14} /><span className="ss-topbar__action-label">{loggingOut ? 'Keluar...' : 'Logout'}</span>
                </button>
              </>
            ) : (
              <Link to="/login" className="ss-topbar__action ss-topbar__action--primary">
                <LogIn size={14} /><span className="ss-topbar__action-label">Login</span>
              </Link>
            )}
            <div className="ss-topbar__menu">
              <button ref={menuButtonRef} type="button" onClick={() => { setPaletteOpen(false); setMenuOpen((value) => !value); }}
                aria-label={menuOpen ? 'Close navigation' : 'Open navigation'} aria-expanded={menuOpen}
                aria-haspopup="true" aria-controls="ss-navigation-panel" className="ss-topbar__action">
                {menuOpen ? <X size={17} /> : <Menu size={17} />}
                <span className="ss-topbar__action-label">Browse</span>
              </button>
              {menuOpen && (
                <div id="ss-navigation-panel" className="ss-menu-panel" role="region" aria-label="All ScriptStation pages">
                  <div className="mb-4 flex items-start justify-between gap-3">
                    <div><p className="text-[10px] font-semibold uppercase tracking-[.18em] text-[#c9e18a]">Directory</p><h2 className="mt-1 text-lg font-semibold tracking-tight text-white">Explore the station</h2></div>
                    <span className="font-mono text-[10px] text-zinc-500">11 DESTINATIONS</span>
                  </div>
                  {['Workspace', 'Tools', 'Community', 'Media'].map((group) => (
                    <section className="mb-4 last:mb-0" key={group}>
                      <h3 className="mb-2 text-[9px] font-semibold uppercase tracking-[.16em] text-zinc-600">{group}</h3>
                      <nav className="ss-menu-grid" aria-label={group}>
                        {allNav.filter((item) => item.group === group).map(({ label, href, icon: Icon }) => {
                          const active = isActivePath(location.pathname, href);
                          return <Link key={href} to={href} aria-current={active ? 'page' : undefined} className="ss-menu-link"><Icon size={15} /><span>{label}</span><ChevronRight size={13} className="ml-auto opacity-35" /></Link>;
                        })}
                      </nav>
                    </section>
                  ))}
                  {user && <div className="mt-4 flex items-center justify-between gap-3 border-t border-white/[.08] pt-4">
                    <div className="flex min-w-0 items-center gap-2.5">{photoURL ? <img src={photoURL} alt="" className="h-8 w-8 rounded-full object-cover" /> : <UserRound size={17} />}<span className="truncate text-xs text-zinc-300">{displayName}</span></div>
                    <button type="button" onClick={handleLogout} disabled={loggingOut} className="ss-topbar__action"><LogOut size={14} /><span>{loggingOut ? 'Keluar...' : 'Logout'}</span></button>
                  </div>}
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {paletteOpen && (
        <div className="ss-command-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget) setPaletteOpen(false); }}>
          <div ref={paletteDialogRef} className="ss-command-dialog" role="dialog" aria-modal="true" aria-label="Quick navigation">
            <div className="flex items-center gap-3 px-5">
              <Command size={18} className="shrink-0 text-[#c9e18a]" />
              <input ref={paletteInputRef} className="ss-command-input" value={paletteQuery} onChange={(event) => setPaletteQuery(event.target.value)} placeholder="Cari halaman, tools, atau komunitas..." />
              <button type="button" onClick={() => setPaletteOpen(false)} aria-label="Close quick navigation" className="rounded-lg p-2 text-zinc-500 hover:bg-white/[.05] hover:text-white"><X size={16} /></button>
            </div>
            <div className="ss-command-list">
              <p className="px-3 pb-2 pt-1 text-[9px] font-semibold uppercase tracking-[.16em] text-zinc-600">Quick destinations</p>
              {paletteItems.length ? paletteItems.map(({ label, href, icon: Icon, group }) => (
                <button key={href} type="button" className="ss-command-item" onClick={() => openPage(href)}>
                  <Icon size={16} /><span>{label}</span><small>{group}</small><ArrowUpRight size={13} className="opacity-50" />
                </button>
              )) : <p className="px-3 py-8 text-center text-xs text-zinc-500">Tidak ada halaman yang cocok.</p>}
            </div>
            <div className="flex items-center justify-between border-t border-white/[.07] px-5 py-3 text-[10px] text-zinc-600"><span>Navigate without losing your place</span><span>ESC to close</span></div>
          </div>
        </div>
      )}
    </>
  );
}
