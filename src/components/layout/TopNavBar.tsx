import { Search, Settings, X } from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { BrandFMark } from '@/components/ui/BrandFMark';
import { APP_INFO } from '@/lib/information';
import { useAuthStore } from '@/store/authStore';
import { useSettingsStore, useT } from '@/store/settingsStore';

export function TopNavBar() {
  const location = useLocation();
  const navigate = useNavigate();
  const t = useT();
  const theme = useSettingsStore((s) => s.theme);
  const userName = useAuthStore((s) => s.user.name);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const [scrolled, setScrolled] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [quickQuery, setQuickQuery] = useState('');

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Sinkronkan search bar header: aktif saat di /search, otomatis tutup & reset saat pindah halaman!
  useEffect(() => {
    if (location.pathname.startsWith('/search')) {
      setSearchOpen(true);
      const q = new URLSearchParams(location.search).get('q') ?? '';
      setQuickQuery(q);
    } else {
      setSearchOpen(false);
      setQuickQuery('');
    }
  }, [location.pathname, location.search]);

  useEffect(() => {
    if (searchOpen) {
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [searchOpen]);

  const isLight = theme === 'light';
  const currentParams = new URLSearchParams(location.search);
  const activeTabParam = currentParams.get('tab') ?? 'all';

  const navItems = [
    {
      label: t.tabs.home,
      to: '/',
      active: location.pathname === '/' && activeTabParam === 'all',
    },
    {
      label: t.filters.tv,
      to: '/?tab=tv',
      active: location.pathname === '/' && activeTabParam === 'tv',
    },
    {
      label: t.filters.movie,
      to: '/?tab=movie',
      active: location.pathname === '/' && activeTabParam === 'movie',
    },
    {
      label: t.filters.anime,
      to: '/?tab=anime',
      active: location.pathname === '/' && activeTabParam === 'anime',
    },
    {
      label: t.profile.myList,
      to: '/profile',
      active: location.pathname.startsWith('/profile'),
    },
    ...(window.fxDesktop?.isElectron
      ? [
          {
            label: 'Unduhan',
            to: '/downloads',
            active: location.pathname.startsWith('/downloads'),
          },
        ]
      : []),
  ];

  const handleQueryChange = (val: string) => {
    setQuickQuery(val);
    const trimmed = val.trim();
    if (trimmed.length >= 1) {
      // Begitu ada 1 huruf diketik, langsung pindah ke halaman /search!
      navigate(`/search?q=${encodeURIComponent(val)}`, {
        replace: location.pathname.startsWith('/search'),
      });
    } else if (location.pathname.startsWith('/search')) {
      navigate('/search', { replace: true });
    }
  };

  return (
    <header
      className={`fixed top-0 left-0 right-0 z-50 h-16 transition-colors duration-300 ${
        scrolled || location.pathname.startsWith('/search')
          ? isLight
            ? 'bg-white/95 border-b border-zinc-200 shadow-sm backdrop-blur-md'
            : 'bg-[#0b0b0b]/95 border-b border-white/10 backdrop-blur-md'
          : isLight
            ? 'bg-gradient-to-b from-white/95 to-transparent'
            : 'bg-gradient-to-b from-[#0b0b0b] via-[#0b0b0b]/85 to-transparent'
      }`}
    >
      <div className="mx-auto flex h-full max-w-[1720px] items-center justify-between gap-4 px-5 lg:px-8">
        {/* Left: Brand Wordmark + Netflix pill links */}
        <div className="flex min-w-0 items-center gap-6 lg:gap-8">
          <Link to="/" className="flex shrink-0 items-center gap-2">
            <BrandFMark size={24} />
            <span className="text-lg font-black tracking-tight text-[#E50914] uppercase">
              {APP_INFO.appName}
            </span>
          </Link>

          <nav className="hidden items-center gap-1 md:flex">
            {navItems.map((item) => (
              <Link
                key={item.label}
                to={item.to}
                className={`rounded-full px-3.5 py-1.5 text-[13px] transition-colors whitespace-nowrap ${
                  item.active
                    ? isLight
                      ? 'fx-glass-pill bg-zinc-200 font-bold text-zinc-950'
                      : 'fx-glass-pill bg-white/15 font-semibold text-white'
                    : isLight
                      ? 'text-zinc-600 hover:text-zinc-950'
                      : 'text-zinc-300 hover:text-white'
                }`}
              >
                {item.label}
              </Link>
            ))}
          </nav>
        </div>

        {/* Right: Single Netflix Header Search Pill + Settings + Avatar */}
        <div className="flex shrink-0 items-center gap-3">
          {searchOpen ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                navigate(
                  quickQuery.trim()
                    ? `/search?q=${encodeURIComponent(quickQuery)}`
                    : '/search',
                );
              }}
              className={`fx-glass-surface flex h-9 w-56 items-center gap-2.5 rounded-full border px-3.5 transition-all sm:w-72 ${
                isLight
                  ? 'border-zinc-300 bg-white'
                  : 'border-white/35 bg-black/90'
              }`}
            >
              <Search className="h-4 w-4 shrink-0 text-zinc-400" />
              <input
                ref={inputRef}
                type="text"
                value={quickQuery}
                onChange={(e) => handleQueryChange(e.target.value)}
                placeholder="Judul, genre, aktor..."
                className={`w-full bg-transparent text-xs focus:outline-none ${
                  isLight ? 'text-zinc-900 placeholder:text-zinc-400' : 'text-white placeholder:text-zinc-400'
                }`}
              />
              <button
                type="button"
                onClick={() => {
                  setQuickQuery('');
                  setSearchOpen(false);
                  if (location.pathname.startsWith('/search')) {
                    navigate('/');
                  }
                }}
                className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-zinc-700 text-white hover:bg-zinc-600 cursor-pointer"
              >
                <X className="h-3 w-3" />
              </button>
            </form>
          ) : (
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              title={t.tabs.search}
              className={`flex h-9 w-9 items-center justify-center rounded-full transition cursor-pointer ${
                isLight
                  ? 'text-zinc-700 hover:bg-zinc-200'
                  : 'text-white hover:bg-white/10'
              }`}
            >
              <Search className="h-4.5 w-4.5" />
            </button>
          )}

          <button
            type="button"
            onClick={() => navigate('/settings')}
            title={t.settings.title}
            className={`flex h-9 w-9 items-center justify-center rounded-full transition cursor-pointer ${
              location.pathname.startsWith('/settings')
                ? 'bg-[#E50914] text-white'
                : isLight
                  ? 'text-zinc-700 hover:bg-zinc-200'
                  : 'text-white hover:bg-white/10'
            }`}
          >
            <Settings className="h-4.5 w-4.5" />
          </button>

          <button
            type="button"
            onClick={() => navigate('/profile')}
            title={userName}
            className="flex h-8 w-8 items-center justify-center rounded-md bg-[#E50914] text-[11px] font-extrabold text-white shadow hover:brightness-110 cursor-pointer"
          >
            {(userName || 'FX').slice(0, 2).toUpperCase()}
          </button>
        </div>
      </div>
    </header>
  );
}
