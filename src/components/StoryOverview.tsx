import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Bookmark,
  BookmarkCheck,
  CheckCircle2,
  Eye,
  MessageSquare,
  Star,
} from 'lucide-react';
import type { Story, UserProfile } from '../types/webnovel';
import {
  formatCompactNumber,
  formatRelativeDate,
  getNextUnreadChapter,
  getPublishedChapters,
} from '../utils/storyLogic';
import { CoverArt } from './CoverArt';

interface StoryOverviewProps {
  story: Story;
  currentUser: UserProfile | null;
  onBack: () => void;
  onOpenChapter: (storyId: string, chapterId: string) => void;
  onOpenAuthor: (username: string) => void;
  onToggleBookmark: (storyId: string) => void;
  onRateStory: (storyId: string, rating: number) => void;
}

export const StoryOverview: React.FC<StoryOverviewProps> = ({
  story,
  currentUser,
  onBack,
  onOpenChapter,
  onOpenAuthor,
  onToggleBookmark,
  onRateStory,
}) => {
  const [hoverRating, setHoverRating] = useState<number>(0);

  const publishedChapters = useMemo(() => getPublishedChapters(story), [story]);
  const nextChapter = useMemo(
    () => getNextUnreadChapter(story, currentUser),
    [story, currentUser]
  );

  const completedSet = useMemo(
    () => new Set(currentUser?.completedChapterIds ?? []),
    [currentUser]
  );

  const isBookmarked =
    currentUser?.bookmarkedStoryIds.includes(story.id) ?? false;

  const userRating = currentUser ? story.ratings[currentUser.username] ?? 0 : 0;

  const totalWords = useMemo(
    () => publishedChapters.reduce((sum, ch) => sum + ch.wordCount, 0),
    [publishedChapters]
  );

  const completedCountForStory = useMemo(
    () =>
      publishedChapters.filter((ch) =>
        completedSet.has(`${story.id}:${ch.id}`)
      ).length,
    [publishedChapters, completedSet, story.id]
  );

  return (
    <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-10">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 text-xs font-semibold text-stone-600 transition-colors hover:text-stone-900"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        <span>Back to Library</span>
      </button>

      {/* Story Header */}
      <section className="mt-6 grid grid-cols-1 gap-8 border-b border-stone-200 pb-8 md:grid-cols-[220px_1fr]">
        <div className="mx-auto w-48 md:mx-0 md:w-full">
          <CoverArt
            title={story.title}
            author={story.author}
            coverImage={story.coverImage}
            coverGradient={story.coverGradient}
            className="aspect-[3/4] w-full shadow-sm"
          />
        </div>

        <div className="flex flex-col justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-stone-500">
              <span className="font-semibold text-[#1E3A8A]">
                {story.genres.join(' · ')}
              </span>
              <span aria-hidden="true">·</span>
              <span
                className={
                  story.status === 'Completed'
                    ? 'font-semibold text-emerald-700'
                    : 'font-semibold text-amber-700'
                }
              >
                {story.status}
              </span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">
                Updated {formatRelativeDate(story.updatedAt)}
              </span>
            </div>

            <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight text-stone-900 sm:text-4xl [text-wrap:balance]">
              {story.title}
            </h1>
            <p className="mt-1.5 text-sm text-stone-600">
              Written by{' '}
              <button
                type="button"
                onClick={() => onOpenAuthor(story.author)}
                className="font-semibold text-stone-900 hover:text-[#1E3A8A] hover:underline"
              >
                {story.author}
              </button>
            </p>

            {/* Key Metrics */}
            <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium text-stone-600 tabular-nums">
              <span className="inline-flex items-center gap-1.5 text-stone-800">
                <Star
                  className="h-4 w-4 fill-amber-500 text-amber-500"
                  aria-hidden="true"
                />
                <span>
                  {story.ratingCount > 0
                    ? `${story.averageRating.toFixed(1)} (${story.ratingCount} ${
                        story.ratingCount === 1 ? 'rating' : 'ratings'
                      })`
                    : 'No ratings yet'}
                </span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Eye className="h-4 w-4 text-stone-400" aria-hidden="true" />
                {formatCompactNumber(story.views)} views
              </span>
              <span className="inline-flex items-center gap-1.5">
                <BookOpen className="h-4 w-4 text-stone-400" aria-hidden="true" />
                {publishedChapters.length} chapters ·{' '}
                {formatCompactNumber(totalWords)} words
              </span>
            </div>

            {/* Synopsis */}
            <p className="mt-5 max-w-2xl text-sm leading-relaxed text-stone-700 sm:text-base">
              {story.synopsis}
            </p>
          </div>

          {/* Actions: Continue Reading, Bookmark, Rate */}
          <div className="mt-6 flex flex-wrap items-center gap-3 pt-2">
            {nextChapter && (
              <button
                type="button"
                onClick={() => onOpenChapter(story.id, nextChapter.id)}
                className="inline-flex items-center gap-2 rounded-lg bg-[#1E3A8A] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#172554] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3A8A]"
              >
                <BookOpen className="h-4 w-4" aria-hidden="true" />
                <span>
                  {currentUser && completedCountForStory > 0
                    ? `Continue Reading · Ch. ${nextChapter.chapterNumber}`
                    : `Start Reading · Ch. ${nextChapter.chapterNumber}`}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={() => onToggleBookmark(story.id)}
              aria-pressed={isBookmarked}
              className={`inline-flex items-center gap-2 rounded-lg border px-4 py-2.5 text-sm font-medium transition-colors ${
                isBookmarked
                  ? 'border-[#1E3A8A]/30 bg-[#1E3A8A]/10 text-[#1E3A8A]'
                  : 'border-stone-300 bg-white text-stone-800 hover:bg-stone-100'
              }`}
            >
              {isBookmarked ? (
                <BookmarkCheck className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Bookmark className="h-4 w-4" aria-hidden="true" />
              )}
              <span>{isBookmarked ? 'In Library' : 'Bookmark'}</span>
            </button>

            {/* 1-5 Star Rating Widget */}
            <div
              className="flex items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-3 py-2"
              onMouseLeave={() => setHoverRating(0)}
            >
              <span className="mr-1 text-xs font-medium text-stone-600">
                {userRating > 0 ? 'Your rating:' : 'Rate:'}
              </span>
              {[1, 2, 3, 4, 5].map((star) => {
                const filled = (hoverRating || userRating) >= star;
                return (
                  <button
                    key={star}
                    type="button"
                    aria-label={`Rate ${star} out of 5 stars`}
                    onMouseEnter={() => setHoverRating(star)}
                    onClick={() => onRateStory(story.id, star)}
                    className="p-0.5 transition-transform hover:scale-110 focus-visible:outline-2 focus-visible:outline-[#1E3A8A]"
                  >
                    <Star
                      className={`h-4 w-4 ${
                        filled
                          ? 'fill-amber-500 text-amber-500'
                          : 'text-stone-300'
                      }`}
                    />
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Table of Contents */}
      <section className="mt-8" aria-label="Table of Contents">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl font-semibold text-stone-900">
            Table of Contents
          </h2>
          {currentUser && publishedChapters.length > 0 && (
            <span className="text-xs font-medium text-stone-600 tabular-nums">
              {completedCountForStory} / {publishedChapters.length} chapters completed
            </span>
          )}
        </div>

        {publishedChapters.length === 0 ? (
          <div className="mt-4 rounded-xl border border-stone-200 bg-white px-6 py-10 text-center text-sm text-stone-500">
            No published chapters yet. Check back soon!
          </div>
        ) : (
          <div className="mt-4 divide-y divide-stone-200 overflow-hidden rounded-xl border border-stone-200 bg-white">
            {publishedChapters.map((chapter) => {
              const isCompleted = completedSet.has(`${story.id}:${chapter.id}`);
              const isNext = nextChapter?.id === chapter.id;

              return (
                <button
                  key={chapter.id}
                  type="button"
                  onClick={() => onOpenChapter(story.id, chapter.id)}
                  data-testid={`toc-chapter-${chapter.chapterNumber}`}
                  className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left transition-colors hover:bg-stone-50 focus-visible:bg-stone-50 focus-visible:outline-none"
                >
                  <div className="flex min-w-0 items-center gap-3.5">
                    <span className="w-16 shrink-0 text-xs font-semibold uppercase tracking-wider text-stone-400 tabular-nums">
                      Ch. {chapter.chapterNumber}
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="truncate text-sm font-semibold text-stone-900">
                          {chapter.title}
                        </span>
                        {isNext && currentUser && !isCompleted && (
                          <span className="text-xs font-semibold text-[#1E3A8A] shrink-0">
                            · Next up
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 flex items-center gap-2 text-xs text-stone-500 tabular-nums">
                        <span>{chapter.wordCount} words</span>
                        <span aria-hidden="true">·</span>
                        <span>{formatRelativeDate(chapter.updatedAt)}</span>
                        {chapter.comments.length > 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="inline-flex items-center gap-1">
                              <MessageSquare className="h-3 w-3" aria-hidden="true" />
                              {chapter.comments.length}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {isCompleted ? (
                      <span
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700"
                        data-testid={`completed-mark-${chapter.chapterNumber}`}
                      >
                        <CheckCircle2 className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                        <span>Completed</span>
                      </span>
                    ) : (
                      <span className="text-xs font-medium text-[#1E3A8A]">
                        Read →
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
};
