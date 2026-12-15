import React from 'react';
import { BookOpen, Feather, LogOut, UserCheck } from 'lucide-react';
import type { UserProfile } from '../types/webnovel';

interface NavbarProps {
  currentUser: UserProfile | null;
  activeView: 'library' | 'overview' | 'reader' | 'studio' | 'author';
  onGoHome: () => void;
  onOpenStudio: () => void;
  onOpenAuthorProfile: (username: string) => void;
  onOpenAuth: (
    tab: 'login' | 'register',
    contextMessage?: string,
    redirectAfterAuth?: 'studio'
  ) => void;
  onLogout: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentUser,
  activeView,
  onGoHome,
  onOpenStudio,
  onOpenAuthorProfile,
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
          className="flex items-center gap-1.5 text-left text-stone-900 transition-colors hover:text-[#1E3A8A] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1E3A8A] whitespace-nowrap shrink-0 sm:gap-2"
        >
          <BookOpen className="h-4 w-4 text-[#1E3A8A] sm:h-5 sm:w-5" aria-hidden="true" />
          <span className="font-display text-base font-semibold tracking-tight sm:text-xl">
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
        <div className="flex min-w-0 items-center gap-1 sm:gap-2.5 shrink-0">
          {currentUser ? (
            <>
              <button
                type="button"
                onClick={() => onOpenAuthorProfile(currentUser.username)}
                title={`View ${currentUser.username}'s Author Profile`}
                className="inline-flex items-center gap-1 rounded-md border border-stone-200 bg-white px-2 py-1.5 text-[11px] font-semibold text-stone-900 transition-colors hover:border-[#1E3A8A]/40 hover:text-[#1E3A8A] whitespace-nowrap shrink-0 max-w-[88px] sm:max-w-none sm:gap-1.5 sm:px-2.5 sm:text-xs"
                data-testid="navbar-username-btn"
              >
                <UserCheck className="h-3.5 w-3.5 text-emerald-700 shrink-0" aria-hidden="true" />
                <span className="truncate">{currentUser.username}</span>
              </button>
              <span
                className="hidden sm:inline-flex items-center rounded-md border border-stone-200 bg-stone-100/80 px-2.5 py-1.5 text-xs font-medium text-stone-700 tabular-nums whitespace-nowrap shrink-0"
                data-testid="user-completed-badge"
              >
                Chapters Completed: {currentUser.chaptersCompleted}
              </span>
              <button
                type="button"
                onClick={onOpenStudio}
                className="inline-flex items-center gap-1 rounded-lg bg-[#1E3A8A] px-2 py-1.5 text-[11px] font-semibold text-white transition-colors hover:bg-[#172554] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3A8A] whitespace-nowrap shrink-0 sm:gap-1.5 sm:px-3 sm:py-2 sm:text-xs"
              >
                <Feather className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="sm:hidden">Studio</span>
                <span className="hidden sm:inline">Author Studio</span>
              </button>
              <button
                type="button"
                onClick={onLogout}
                aria-label="Logout"
                className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-2 py-1.5 text-xs font-medium text-stone-700 transition-colors hover:bg-stone-100 hover:text-stone-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-900 whitespace-nowrap shrink-0 sm:px-3 sm:py-2"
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
                    'Register a unique username to write and publish stories.',
                    'studio'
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
