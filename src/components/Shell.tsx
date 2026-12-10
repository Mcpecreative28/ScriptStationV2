import type { ReactNode } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import Navbar from './Navbar';

const footerGroups = [
  {
    title: 'Explore',
    links: [
      { label: 'Scripts', href: '/scripts' },
      { label: 'Snippets', href: '/snippets' },
      { label: 'Baileys', href: '/baileys' },
      { label: 'Marketplace', href: '/marketplace' },
    ],
  },
  {
    title: 'Tools',
    links: [
      { label: 'AMFinder', href: '/amfinder' },
      { label: 'Downloader', href: '/downloader' },
      { label: 'SSStream', href: '/anime' },
      { label: 'SSStreamV2', href: '/aniwan' },
    ],
  },
  {
    title: 'Community',
    links: [
      { label: 'Rooms', href: '/rooms' },
      { label: 'Search', href: '/search' },
      { label: 'Dashboard', href: '/dashboard' },
    ],
  },
];

export default function Shell({ children }: { children: ReactNode }) {
  return (
    <div className="ss-shell noise relative flex min-h-screen flex-col overflow-clip bg-[#080a0f] text-zinc-100">
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10">
        <div className="grid-bg absolute inset-0 opacity-[0.12]" />
        <div className="absolute inset-x-0 top-0 h-px bg-white/[0.06]" />
      </div>

      <Navbar />

      <div className="relative flex-1">{children}</div>

      <footer className="mt-16 border-t border-white/[0.07]">
        <div className="mx-auto grid max-w-7xl gap-10 px-5 py-10 sm:px-6 md:grid-cols-[1.5fr_2fr] lg:px-8">
          <div className="max-w-sm">
            <Link
              to="/"
              className="group inline-flex items-center gap-2.5 rounded-lg focus-visible:outline-none"
            >
              <img
                src="/scriptstation-v2.svg"
                alt=""
                aria-hidden="true"
                className="h-8 w-8 rounded-lg border border-white/10 object-contain transition-colors group-hover:border-white/20"
              />
              <span className="text-sm font-semibold tracking-tight text-zinc-200">
                ScriptStation<span className="ml-1 text-zinc-500">V2</span>
              </span>
            </Link>
            <p className="mt-3 text-xs leading-6 text-zinc-500">
              Ruang berbagi scripts, snippets, tools, dan resource developer.
            </p>
            <a
              href="https://github.com/Mcpecreative28/ScriptStationV2"
              target="_blank"
              rel="noreferrer"
              className="mt-5 inline-flex items-center gap-1.5 text-xs text-zinc-400 transition hover:text-white"
            >
              Source code <ArrowUpRight size={13} />
            </a>
          </div>

          <div className="grid grid-cols-2 gap-8 sm:grid-cols-3">
            {footerGroups.map((group) => (
              <div key={group.title}>
                <h2 className="text-xs font-semibold text-zinc-200">{group.title}</h2>
                <ul className="mt-4 space-y-3">
                  {group.links.map((link) => (
                    <li key={link.href}>
                      <Link
                        to={link.href}
                        className="text-xs text-zinc-500 transition hover:text-zinc-200"
                      >
                        {link.label}
                      </Link>
                    </li>
                  ))}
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
