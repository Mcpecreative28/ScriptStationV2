import type { ReactNode } from 'react';
import { ArrowUpRight, BookOpen, Code2, Download, Home, MessageCircle, PanelsTopLeft, ScanSearch, Search, Store, Terminal, Tv } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import Navbar from './Navbar';

const navigation = [
  { label: 'Workspace', links: [
    { label: 'Overview', href: '/', icon: Home },
    { label: 'Scripts', href: '/scripts', icon: Code2 },
    { label: 'Snippets', href: '/snippets', icon: Terminal },
    { label: 'Baileys', href: '/baileys', icon: BookOpen },
  ]},
  { label: 'Tools', links: [
    { label: 'Search', href: '/search', icon: Search },
    { label: 'AM Finder', href: '/amfinder', icon: ScanSearch },
    { label: 'Downloader', href: '/downloader', icon: Download },
  ]},
  { label: 'Community', links: [
    { label: 'Rooms', href: '/rooms', icon: MessageCircle },
    { label: 'Marketplace', href: '/marketplace', icon: Store },
  ]},
  { label: 'Media', links: [
    { label: 'SSStream', href: '/anime', icon: Tv },
    { label: 'AniWan', href: '/aniwan', icon: PanelsTopLeft },
  ]},
];

const mobileLinks = [
  { label: 'Home', href: '/', icon: Home },
  { label: 'Scripts', href: '/scripts', icon: Code2 },
  { label: 'AM Finder', href: '/amfinder', icon: ScanSearch },
  { label: 'Search', href: '/search', icon: Search },
  { label: 'Rooms', href: '/rooms', icon: MessageCircle },
];

const footerGroups = [
  { title: 'Explore', links: [{ label: 'Scripts', href: '/scripts' }, { label: 'Snippets', href: '/snippets' }, { label: 'Baileys', href: '/baileys' }] },
  { title: 'Tools', links: [{ label: 'AM Finder', href: '/amfinder' }, { label: 'Downloader', href: '/downloader' }, { label: 'Search', href: '/search' }] },
  { title: 'Community', links: [{ label: 'Rooms', href: '/rooms' }, { label: 'Marketplace', href: '/marketplace' }, { label: 'Dashboard', href: '/dashboard' }] },
];

function activePath(pathname: string, href: string) {
  return href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(`${href}/`);
}

export default function Shell({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();

  return (
    <div className="ss-shell noise">
      <Navbar />
      <aside className="ss-sidebar" aria-label="Workspace navigation">
        <div className="px-2 pt-1">
          <p className="ss-sidebar__label">Your workspace</p>
          <p className="px-2 text-[11px] leading-5 text-zinc-500">A quiet place to build, find and share useful things.</p>
        </div>
        {navigation.map((group) => (
          <div className="ss-sidebar__group" key={group.label}>
            <p className="ss-sidebar__label">{group.label}</p>
            {group.links.map(({ label, href, icon: Icon }, index) => {
              const active = activePath(pathname, href);
              return (
                <Link className="ss-sidebar__link" key={href} to={href} aria-current={active ? 'page' : undefined}>
                  <Icon size={16} strokeWidth={active ? 2.1 : 1.7} />
                  <span>{label}</span>
                  {active && <span className="ss-sidebar__index">OPEN</span>}
                </Link>
              );
            })}
          </div>
        ))}
        <div className="ss-sidebar__bottom">
          <div className="mb-2 flex items-center gap-2 text-[10px] font-semibold tracking-[.12em] text-[#c9e18a]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#c9e18a]" /> SYSTEM READY
          </div>
          SCRIPTSTATION / V2<br />INDEPENDENT DEVELOPER SPACE
        </div>
      </aside>

      <div className="ss-page-stage">{children}</div>

      <nav className="ss-mobile-nav" aria-label="Quick navigation">
        {mobileLinks.map(({ label, href, icon: Icon }) => {
          const active = activePath(pathname, href);
          return (
            <Link key={href} to={href} aria-current={active ? 'page' : undefined} aria-label={label}>
              <Icon size={18} strokeWidth={active ? 2.2 : 1.7} />
              <span>{label}</span>
            </Link>
          );
        })}
      </nav>

      <footer className="border-t border-white/[0.07]">
        <div className="mx-auto grid max-w-7xl gap-9 px-5 py-10 sm:px-6 md:grid-cols-[1.2fr_2fr] lg:px-8">
          <div className="max-w-sm">
            <Link to="/" className="inline-flex items-center gap-2.5">
              <img src="/scriptstation-v2.svg" alt="" aria-hidden="true" className="h-8 w-8 rounded-lg object-contain" />
              <span className="text-sm font-semibold tracking-tight text-zinc-200">ScriptStation<span className="ml-1 text-[#c9e18a]">V2</span></span>
            </Link>
            <p className="mt-3 max-w-xs text-xs leading-6 text-zinc-500">Ruang untuk menemukan, membangun, dan berbagi resource developer.</p>
            <a href="https://github.com/Mcpecreative28/ScriptStationV2" target="_blank" rel="noreferrer" className="mt-4 inline-flex items-center gap-1.5 text-xs text-zinc-400 transition hover:text-white">
              Source code <ArrowUpRight size={13} />
            </a>
          </div>
          <div className="grid grid-cols-2 gap-7 sm:grid-cols-3">
            {footerGroups.map((group) => (
              <div key={group.title}>
                <h2 className="text-xs font-semibold text-zinc-200">{group.title}</h2>
                <ul className="mt-4 space-y-3">
                  {group.links.map((link) => <li key={link.href}><Link to={link.href} className="text-xs text-zinc-500 transition hover:text-zinc-200">{link.label}</Link></li>)}
                </ul>
              </div>
            ))}
          </div>
          <div className="flex flex-col gap-2 border-t border-white/[0.06] pt-5 text-[11px] text-zinc-600 sm:flex-row sm:items-center sm:justify-between md:col-span-2">
            <span>© {new Date().getFullYear()} ScriptStationV2</span>
            <span>Built for the developer community.</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
