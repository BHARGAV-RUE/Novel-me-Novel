import React from 'react';
import { ArrowLeft, BookOpen, Calendar, Eye, Feather, Star } from 'lucide-react';
import type { AuthorProfileData, UserProfile } from '../types/webnovel';
import {
  formatCompactNumber,
  formatRelativeDate,
  getPublishedChapters,
} from '../utils/storyLogic';
import { CoverArt } from './CoverArt';

interface AuthorProfileProps {
  profile: AuthorProfileData | null;
  loading: boolean;
  error: string;
  currentUser: UserProfile | null;
  onBack: () => void;
  onSelectStory: (storyId: string) => void;
  onOpenStudio: () => void;
}

export const AuthorProfile: React.FC<AuthorProfileProps> = ({
  profile,
  loading,
  error,
  currentUser,
  onBack,
  onSelectStory,
  onOpenStudio,
}) => {
  const isOwnProfile =
    Boolean(currentUser && profile) &&
    currentUser!.username.toLowerCase() === profile!.username.toLowerCase();

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 text-xs font-semibold text-stone-600 transition-colors hover:text-stone-900"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        <span>Back to Library</span>
      </button>

      {loading ? (
        <div className="mt-8 rounded-xl border border-stone-200 bg-white px-6 py-16 text-center text-sm text-stone-500">
          Loading author profile...
        </div>
      ) : error || !profile ? (
        <div className="mt-8 rounded-xl border border-stone-200 bg-white px-6 py-14 text-center">
          <p className="font-display text-lg font-semibold text-stone-900">
            Author profile unavailable
          </p>
          <p className="mt-1.5 text-sm text-stone-500">
            {error || 'Could not locate this author.'}
          </p>
        </div>
      ) : (
        <>
          <section className="mt-6 rounded-2xl border border-stone-200 bg-white p-6 sm:p-8">
            <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
              <div>
                <p className="text-xs font-semibold uppercase tracking-widest text-[#1E3A8A]">
                  Author Shelf
                </p>
                <h1 className="mt-1.5 font-display text-3xl font-semibold tracking-tight text-stone-900">
                  {profile.username}
                </h1>
                <p className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-stone-500">
                  <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Joined {formatRelativeDate(profile.createdAt) || 'Recently'}</span>
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-6">
                <div className="flex items-center gap-6 text-center sm:text-left">
                  <div>
                    <p className="text-xl font-semibold text-stone-900 tabular-nums">
                      {profile.totalStories}
                    </p>
                    <p className="text-xs text-stone-500">
                      {profile.totalStories === 1 ? 'Story' : 'Stories'}
                    </p>
                  </div>
                  <div className="h-8 w-px bg-stone-200" aria-hidden="true" />
                  <div>
                    <p className="text-xl font-semibold text-stone-900 tabular-nums">
                      {profile.totalPublishedChapters}
                    </p>
                    <p className="text-xs text-stone-500">
                      Published {profile.totalPublishedChapters === 1 ? 'Chapter' : 'Chapters'}
                    </p>
                  </div>
                  <div className="h-8 w-px bg-stone-200" aria-hidden="true" />
                  <div>
                    <p className="text-xl font-semibold text-stone-900 tabular-nums">
                      {formatCompactNumber(profile.totalViews)}
                    </p>
                    <p className="text-xs text-stone-500">Total Views</p>
                  </div>
                </div>

                {isOwnProfile && (
                  <button
                    type="button"
                    onClick={onOpenStudio}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E3A8A] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#172554]"
                  >
                    <Feather className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Manage in Studio</span>
                  </button>
                )}
              </div>
            </div>
          </section>

          <section className="mt-8" aria-label={`Stories by ${profile.username}`}>
            <h2 className="font-display text-xl font-semibold text-stone-900">
              Published Works ({profile.stories.length})
            </h2>

            {profile.stories.length === 0 ? (
              <div className="mt-4 rounded-xl border border-stone-200 bg-white px-6 py-12 text-center text-sm text-stone-500">
                {profile.username} has not published any stories yet.
              </div>
            ) : (
              <div className="mt-4 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
                {profile.stories.map((story) => {
                  const publishedCount = getPublishedChapters(story).length;
                  return (
                    <article
                      key={story.id}
                      className="flex flex-col rounded-xl border border-stone-200 bg-white p-5 transition-shadow hover:shadow-md"
                    >
                      <div className="flex gap-4">
                        <button
                          type="button"
                          onClick={() => onSelectStory(story.id)}
                          aria-label={`Open ${story.title}`}
                          className="w-24 shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3A8A]"
                        >
                          <CoverArt
                            title={story.title}
                            author={story.author}
                            coverImage={story.coverImage}
                            coverGradient={story.coverGradient}
                            className="aspect-[3/4] w-full"
                          />
                        </button>

                        <div className="flex min-w-0 flex-1 flex-col justify-between">
                          <div>
                            <div className="flex items-center justify-between gap-2 text-xs text-stone-500">
                              <span className="truncate font-medium text-[#1E3A8A]">
                                {story.genres.join(' · ')}
                              </span>
                              <span
                                className={`shrink-0 font-semibold ${
                                  story.status === 'Completed'
                                    ? 'text-emerald-700'
                                    : 'text-amber-700'
                                }`}
                              >
                                {story.status}
                              </span>
                            </div>

                            <h3 className="mt-1.5 font-display text-lg font-semibold leading-snug text-stone-900">
                              <button
                                type="button"
                                onClick={() => onSelectStory(story.id)}
                                className="text-left hover:text-[#1E3A8A]"
                              >
                                {story.title}
                              </button>
                            </h3>
                          </div>

                          <div className="mt-3 flex items-center gap-1.5 text-[11px] text-stone-600 tabular-nums whitespace-nowrap">
                            <span className="inline-flex items-center gap-1 font-semibold text-stone-800">
                              <Star
                                className="h-3.5 w-3.5 fill-amber-500 text-amber-500"
                                aria-hidden="true"
                              />
                              {story.ratingCount > 0 ? story.averageRating.toFixed(1) : 'New'}
                            </span>
                            <span aria-hidden="true" className="text-stone-300">
                              ·
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <Eye className="h-3 w-3 text-stone-400" aria-hidden="true" />
                              {formatCompactNumber(story.views)}
                            </span>
                            <span aria-hidden="true" className="text-stone-300">
                              ·
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <BookOpen className="h-3 w-3 text-stone-400" aria-hidden="true" />
                              {publishedCount} ch.
                            </span>
                          </div>
                        </div>
                      </div>

                      <p className="mt-4 mb-4 line-clamp-3 text-sm leading-relaxed text-stone-600">
                        {story.synopsis}
                      </p>

                      <div className="mt-auto flex items-center justify-between border-t border-stone-100 pt-4 text-xs text-stone-500">
                        <span className="tabular-nums">
                          Updated {formatRelativeDate(story.updatedAt)}
                        </span>
                        <button
                          type="button"
                          onClick={() => onSelectStory(story.id)}
                          className="font-semibold text-[#1E3A8A] hover:underline whitespace-nowrap shrink-0"
                        >
                          Read Story →
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        </>
      )}
    </main>
  );
};
