import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Bookmark,
  Feather,
  History,
  Search,
  SlidersHorizontal,
  Star,
  X,
} from 'lucide-react';
import type {
  Chapter,
  Genre,
  SortOption,
  StatusFilter,
  Story,
  UserProfile,
} from '../types/webnovel';
import {
  filterAndSortStories,
  formatCompactNumber,
  formatRelativeDate,
  getPublishedChapters,
} from '../utils/storyLogic';
import { CoverArt } from './CoverArt';

interface LibraryHomeProps {
  stories: Story[];
  currentUser: UserProfile | null;
  onSelectStory: (storyId: string) => void;
  onOpenChapter: (storyId: string, chapterId: string) => void;
  onOpenAuthor: (username: string) => void;
  onStartWriting: () => void;
}

const GENRES: Array<Genre | 'All'> = [
  'All',
  'Fantasy',
  'Sci-Fi',
  'Romance',
  'Action',
  'Mystery',
];

const STATUS_FILTERS: StatusFilter[] = ['All', 'Ongoing', 'Completed'];

export const LibraryHome: React.FC<LibraryHomeProps> = ({
  stories,
  currentUser,
  onSelectStory,
  onOpenChapter,
  onOpenAuthor,
  onStartWriting,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedGenre, setSelectedGenre] = useState<Genre | 'All'>('All');
  const [selectedStatus, setSelectedStatus] = useState<StatusFilter>('All');
  const [sortBy, setSortBy] = useState<SortOption>('latest');
  const [onlyBookmarked, setOnlyBookmarked] = useState(false);

  const continueReadingItems = useMemo(() => {
    if (!currentUser || !currentUser.lastReadByStory) return [];
    const items: Array<{ story: Story; chapter: Chapter }> = [];
    for (const [storyId, chapterId] of Object.entries(currentUser.lastReadByStory)) {
      const story = stories.find((s) => s.id === storyId);
      if (!story) continue;
      const published = getPublishedChapters(story);
      const chapter = published.find((ch) => ch.id === chapterId) || published[0];
      if (chapter) {
        items.push({ story, chapter });
      }
    }
    return items.slice(0, 3);
  }, [currentUser, stories]);

  const visibleStories = useMemo(() => {
    const base = filterAndSortStories(
      stories,
      searchQuery,
      selectedGenre,
      sortBy,
      selectedStatus
    );
    if (onlyBookmarked && currentUser) {
      const bookmarked = new Set(currentUser.bookmarkedStoryIds);
      return base.filter((s) => bookmarked.has(s.id));
    }
    return base;
  }, [stories, searchQuery, selectedGenre, selectedStatus, sortBy, onlyBookmarked, currentUser]);

  const totalPublishedChapters = useMemo(
    () => stories.reduce((sum, s) => sum + getPublishedChapters(s).length, 0),
    [stories]
  );

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
      {/* Continue Reading Banner for logged-in users with history */}
      {currentUser && continueReadingItems.length > 0 && (
        <section
          aria-label="Continue reading"
          data-testid="continue-reading-banner"
          className="mb-8 rounded-2xl border border-[#1E3A8A]/20 bg-white p-5 shadow-xs"
        >
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-[#1E3A8A]">
            <History className="h-4 w-4" aria-hidden="true" />
            <span>Continue Reading</span>
          </div>
          <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-3">
            {continueReadingItems.map(({ story, chapter }) => (
              <button
                key={story.id}
                type="button"
                onClick={() => onOpenChapter(story.id, chapter.id)}
                className="flex items-center justify-between gap-3 rounded-xl border border-stone-200 bg-[#FBF9F5] px-4 py-3 text-left transition-colors hover:border-[#1E3A8A]/40 hover:bg-stone-50"
              >
                <div className="min-w-0">
                  <p className="truncate font-display text-sm font-semibold text-stone-900">
                    {story.title}
                  </p>
                  <p className="mt-0.5 truncate text-xs text-stone-600">
                    Ch. {chapter.chapterNumber}: {chapter.title}
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 rounded-md bg-[#1E3A8A] px-2.5 py-1.5 text-[11px] font-semibold text-white shrink-0">
                  <BookOpen className="h-3 w-3" aria-hidden="true" />
                  <span>Resume</span>
                </span>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Editorial Header */}
      <section className="border-b border-stone-200 pb-8">
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-widest text-[#1E3A8A]">
              Serialized Fiction Library
            </p>
            <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight text-stone-900 sm:text-4xl [text-wrap:balance]">
              Stories unfolding chapter by chapter
            </h1>
            <p className="mt-2.5 text-sm leading-relaxed text-stone-600 sm:text-base">
              Browse and read every published chapter freely as a guest, or sign in with a
              username to track your progress and publish your own webnovels.
            </p>
          </div>
          <div className="flex items-center gap-3 text-xs font-medium text-stone-500 tabular-nums shrink-0">
            <span>
              {stories.length} {stories.length === 1 ? 'Story' : 'Stories'}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {totalPublishedChapters}{' '}
              {totalPublishedChapters === 1 ? 'Published Chapter' : 'Published Chapters'}
            </span>
          </div>
        </div>

        {/* Search, Genre Filter, Status Filter & Sort Controls */}
        <div className="mt-7 flex flex-col gap-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="relative flex-1 max-w-md">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400"
                aria-hidden="true"
              />
              <label htmlFor="library-search" className="sr-only">
                Search stories by title or author
              </label>
              <input
                id="library-search"
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by title or author..."
                className="w-full rounded-lg border border-stone-300 bg-white py-2.5 pl-10 pr-9 text-sm text-stone-900 placeholder:text-stone-400 focus:border-[#1E3A8A] focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]/15"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-stone-400 hover:text-stone-700"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {/* Status Filter Pills */}
              <div
                className="flex items-center gap-1 rounded-lg border border-stone-200 bg-white p-1"
                role="group"
                aria-label="Filter by status"
              >
                {STATUS_FILTERS.map((statusOption) => {
                  const active = selectedStatus === statusOption;
                  return (
                    <button
                      key={statusOption}
                      type="button"
                      onClick={() => setSelectedStatus(statusOption)}
                      aria-pressed={active}
                      className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                        active
                          ? 'bg-stone-900 text-white'
                          : 'text-stone-600 hover:bg-stone-100 hover:text-stone-900'
                      }`}
                    >
                      {statusOption}
                    </button>
                  );
                })}
              </div>

              {currentUser && (
                <button
                  type="button"
                  onClick={() => setOnlyBookmarked((prev) => !prev)}
                  aria-pressed={onlyBookmarked}
                  className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    onlyBookmarked
                      ? 'bg-stone-900 text-white'
                      : 'border border-stone-200 bg-white text-stone-700 hover:bg-stone-100'
                  }`}
                >
                  <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Saved</span>
                </button>
              )}

              {/* Sort Dropdown */}
              <div className="flex items-center gap-2">
                <SlidersHorizontal
                  className="h-4 w-4 text-stone-500 shrink-0"
                  aria-hidden="true"
                />
                <label htmlFor="library-sort" className="sr-only">
                  Sort stories
                </label>
                <select
                  id="library-sort"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as SortOption)}
                  className="rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium text-stone-800 focus:border-[#1E3A8A] focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]/15"
                >
                  <option value="latest">Latest Updated</option>
                  <option value="most_read">Most Read</option>
                  <option value="top_rated">Top Rated</option>
                </select>
              </div>
            </div>
          </div>

          {/* Genre Filter Pills */}
          <div
            className="flex flex-wrap items-center gap-1.5"
            role="group"
            aria-label="Filter by genre"
          >
            {GENRES.map((genre) => {
              const active = selectedGenre === genre;
              return (
                <button
                  key={genre}
                  type="button"
                  onClick={() => setSelectedGenre(genre)}
                  aria-pressed={active}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-[#1E3A8A] text-white'
                      : 'border border-stone-200 bg-white text-stone-700 hover:bg-stone-100'
                  }`}
                >
                  {genre}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Story Cards Grid */}
      <section className="pt-8" aria-label="Story catalog">
        {stories.length === 0 ? (
          <div
            data-testid="empty-library-state"
            className="rounded-xl border border-stone-200 bg-white px-6 py-16 text-center"
          >
            <p className="font-display text-xl font-semibold text-stone-900">
              No stories published yet
            </p>
            <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-stone-600">
              No stories published yet. Be the first to share your world in the Author Studio!
            </p>
            <button
              type="button"
              onClick={onStartWriting}
              className="mt-5 inline-flex items-center gap-2 rounded-lg bg-[#1E3A8A] px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#172554] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3A8A]"
            >
              <Feather className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{currentUser ? 'Open Author Studio' : 'Start Writing in Author Studio'}</span>
            </button>
          </div>
        ) : visibleStories.length === 0 ? (
          <div className="rounded-xl border border-stone-200 bg-white px-6 py-14 text-center">
            <p className="font-display text-lg font-medium text-stone-900">
              No matching stories found
            </p>
            <p className="mt-1.5 text-sm text-stone-500">
              Try clearing your search query or switching back to All genres and statuses.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setSelectedGenre('All');
                setSelectedStatus('All');
                setOnlyBookmarked(false);
              }}
              className="mt-4 rounded-lg border border-stone-300 bg-white px-4 py-2 text-xs font-semibold text-stone-800 hover:bg-stone-100"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {visibleStories.map((story) => {
              const publishedCount = getPublishedChapters(story).length;
              const isBookmarked =
                currentUser?.bookmarkedStoryIds.includes(story.id) ?? false;

              return (
                <article
                  key={story.id}
                  data-testid={`story-card-${story.id}`}
                  className="group flex flex-col rounded-xl border border-stone-200 bg-white p-5 transition-shadow hover:shadow-md"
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

                        <h2 className="mt-1.5 font-display text-lg font-semibold leading-snug text-stone-900">
                          <button
                            type="button"
                            onClick={() => onSelectStory(story.id)}
                            className="text-left hover:text-[#1E3A8A] focus-visible:outline-2 focus-visible:outline-[#1E3A8A]"
                          >
                            {story.title}
                          </button>
                        </h2>

                        <p className="mt-1 text-xs text-stone-600 truncate">
                          by{' '}
                          <button
                            type="button"
                            onClick={() => onOpenAuthor(story.author)}
                            className="font-medium text-stone-800 hover:text-[#1E3A8A] hover:underline"
                          >
                            {story.author}
                          </button>
                        </p>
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
                        <span>{formatCompactNumber(story.views)} views</span>
                        <span aria-hidden="true" className="text-stone-300">
                          ·
                        </span>
                        <span>{publishedCount} ch.</span>
                      </div>
                    </div>
                  </div>

                  <p className="mt-4 mb-4 line-clamp-3 text-sm leading-relaxed text-stone-600">
                    {story.synopsis}
                  </p>

                  <div className="mt-auto flex items-center justify-between border-t border-stone-100 pt-4 text-xs text-stone-500">
                    <span className="tabular-nums">
                      Updated {formatRelativeDate(story.updatedAt)}
                      {isBookmarked ? ' · Bookmarked' : ''}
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
    </main>
  );
};
