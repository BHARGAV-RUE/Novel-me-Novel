import React from 'react';
import { BookOpen, Feather, LogOut, UserCheck } from 'lucide-react';
import type { UserProfile } from '../types/webnovel';

interface NavbarProps {
  currentUser: UserProfile | null;
  activeView: 'library' | 'overview' | 'reader' | 'studio';
  onGoHome: () => void;
  onOpenStudio: () => void;
  onOpenAuth: (tab: 'login' | 'register', contextMessage?: string) => void;
  onLogout: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentUser,
  activeView,
  onGoHome,
  onOpenStudio,
  onOpenAuth,
  onLogout,
}) => {
  return (
    <header className="sticky top-0 z-30 border-b border-stone-200/90 bg-[#FBF9F5]/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-3 py-3 sm:gap-4 sm:px-6">
        {/* Zone 1: Brand Wordmark */}
        <button
          type="button"
          onClick={onGoHome}
          className="flex items-center gap-2 text-left text-stone-900 transition-colors hover:text-[#1E3A8A] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1E3A8A] whitespace-nowrap shrink-0"
        >
          <BookOpen className="h-5 w-5 text-[#1E3A8A]" aria-hidden="true" />
          <span className="font-display text-lg font-semibold tracking-tight sm:text-xl">
            Novel-me-Novel
          </span>
        </button>

        {/* Zone 2: Navigation */}
        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-stone-600">
          <button
            type="button"
            onClick={onGoHome}
            className={`whitespace-nowrap shrink-0 pb-0.5 transition-colors ${
              activeView === 'library'
                ? 'border-b-2 border-[#1E3A8A] text-stone-900 font-semibold'
                : 'hover:text-stone-900'
            }`}
          >
            Library
          </button>
        </nav>

        {/* Zone 3: Auth & Action Controls */}
        <div className="flex min-w-0 items-center gap-1.5 sm:gap-3 shrink-0">
          {currentUser ? (
            <>
              <div
                className="hidden sm:flex items-center gap-2 rounded-md border border-stone-200 bg-white px-2.5 py-1.5 text-xs font-medium text-stone-700 whitespace-nowrap shrink-0"
                data-testid="user-completed-badge"
              >
                <UserCheck className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                <span className="font-semibold text-stone-900">{currentUser.username}</span>
                <span aria-hidden="true" className="text-stone-300">|</span>
                <span className="tabular-nums text-stone-600">
                  Chapters Completed: {currentUser.chaptersCompleted}
                </span>
              </div>
              <span className="sm:hidden max-w-[105px] truncate text-[11px] font-medium text-stone-700 tabular-nums">
                {currentUser.username} · {currentUser.chaptersCompleted}
              </span>
              <button
                type="button"
                onClick={onOpenStudio}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E3A8A] px-2.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#172554] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3A8A] whitespace-nowrap shrink-0 sm:px-3"
              >
                <Feather className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="sm:hidden">Studio</span>
                <span className="hidden sm:inline">Author Studio</span>
              </button>
              <button
                type="button"
                onClick={onLogout}
                aria-label="Logout"
                className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-2.5 py-2 text-xs font-medium text-stone-700 transition-colors hover:bg-stone-100 hover:text-stone-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-900 whitespace-nowrap shrink-0 sm:px-3"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Logout</span>
              </button>
            </>
          ) : (
            <>
              <span
                className="hidden sm:inline-flex items-center rounded-md border border-stone-200 bg-stone-100/80 px-2.5 py-1.5 text-xs font-medium text-stone-600 whitespace-nowrap shrink-0"
                data-testid="guest-badge"
              >
                Guest Reader
              </span>
              <button
                type="button"
                onClick={() => onOpenAuth('login')}
                className="rounded-lg border border-stone-300 bg-white px-2.5 py-2 text-xs font-semibold text-stone-800 transition-colors hover:bg-stone-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-900 whitespace-nowrap shrink-0 sm:px-3"
              >
                Login / Register
              </button>
              <button
                type="button"
                onClick={() =>
                  onOpenAuth(
                    'register',
                    'Register a unique username to write and publish stories.'
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E3A8A] px-2.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#172554] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3A8A] whitespace-nowrap shrink-0 sm:px-3"
              >
                <Feather className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="sm:hidden">Write</span>
                <span className="hidden sm:inline">Write Story</span>
              </button>
            </>
          )}
        </div>
      </div>
    </header>
  );
};
