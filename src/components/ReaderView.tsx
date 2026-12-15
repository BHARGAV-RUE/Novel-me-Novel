import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  MessageSquare,
  Minus,
  Plus,
  Send,
  Settings2,
  Trash2,
} from 'lucide-react';
import type {
  Chapter,
  CommentSort,
  ReaderFontFamily,
  ReaderSettings,
  ReaderTheme,
  Story,
  UserProfile,
} from '../types/webnovel';
import {
  estimateReadTimeMinutes,
  formatRelativeDate,
  getPublishedChapters,
  parseChapterProse,
  sortComments,
} from '../utils/storyLogic';

interface ReaderViewProps {
  story: Story;
  chapter: Chapter;
  currentUser: UserProfile | null;
  readerSettings: ReaderSettings;
  onUpdateReaderSettings: (next: ReaderSettings) => void;
  onBackToOverview: () => void;
  onOpenAuthor: (username: string) => void;
  onSelectChapter: (chapterId: string) => void;
  onMarkCompleteAndNext: (nextChapterId: string | null) => void;
  onAddComment: (chapterId: string, content: string) => Promise<void>;
  onDeleteComment: (chapterId: string, commentId: string) => Promise<void>;
  onRequireAuth: (tab: 'login' | 'register', contextMessage: string) => void;
}

const THEME_STYLES: Record<
  ReaderTheme,
  {
    pageBg: string;
    cardBg: string;
    border: string;
    textPrimary: string;
    textMuted: string;
    noteBg: string;
    inputBg: string;
    barBg: string;
  }
> = {
  light: {
    pageBg: 'bg-[#FFFFFF] text-[#1C1917]',
    cardBg: 'bg-[#FBF9F5]',
    border: 'border-stone-200',
    textPrimary: 'text-stone-900',
    textMuted: 'text-stone-500',
    noteBg: 'bg-stone-50',
    inputBg: 'bg-white text-stone-900 border-stone-300',
    barBg: 'bg-[#FBF9F5]/95',
  },
  sepia: {
    pageBg: 'bg-[#F4ECD8] text-[#3B2E20]',
    cardBg: 'bg-[#EDE2C9]',
    border: 'border-[#DDD0B3]',
    textPrimary: 'text-[#3B2E20]',
    textMuted: 'text-[#735F47]',
    noteBg: 'bg-[#EBE0C6]',
    inputBg: 'bg-[#FAF4E8] text-[#3B2E20] border-[#D3C4A3]',
    barBg: 'bg-[#EDE2C9]/95',
  },
  dark: {
    pageBg: 'bg-[#12151C] text-[#E5E7EB]',
    cardBg: 'bg-[#1A1F29]',
    border: 'border-slate-800',
    textPrimary: 'text-slate-100',
    textMuted: 'text-slate-400',
    noteBg: 'bg-[#171B24]',
    inputBg: 'bg-[#11141B] text-slate-100 border-slate-700',
    barBg: 'bg-[#1A1F29]/95',
  },
};

export const ReaderView: React.FC<ReaderViewProps> = ({
  story,
  chapter,
  currentUser,
  readerSettings,
  onUpdateReaderSettings,
  onBackToOverview,
  onOpenAuthor,
  onSelectChapter,
  onMarkCompleteAndNext,
  onAddComment,
  onDeleteComment,
  onRequireAuth,
}) => {
  const [showToolbar, setShowToolbar] = useState(true);
  const [scrollPercent, setScrollPercent] = useState(0);
  const [commentText, setCommentText] = useState('');
  const [commentSort, setCommentSort] = useState<CommentSort>('newest');
  const [commentSubmitting, setCommentSubmitting] = useState(false);
  const [deletingCommentId, setDeletingCommentId] = useState<string | null>(null);
  const [commentError, setCommentError] = useState('');
  const [guestPromptVisible, setGuestPromptVisible] = useState(false);

  const publishedChapters = useMemo(() => getPublishedChapters(story), [story]);
  const currentIndex = publishedChapters.findIndex((c) => c.id === chapter.id);
  const prevChapter = currentIndex > 0 ? publishedChapters[currentIndex - 1] : null;
  const nextChapter =
    currentIndex >= 0 && currentIndex < publishedChapters.length - 1
      ? publishedChapters[currentIndex + 1]
      : null;

  const isCompleted =
    currentUser?.completedChapterIds.includes(`${story.id}:${chapter.id}`) ?? false;

  const proseBlocks = useMemo(
    () => parseChapterProse(chapter.content),
    [chapter.content]
  );

  const estimatedMinutes = useMemo(
    () => estimateReadTimeMinutes(chapter.wordCount),
    [chapter.wordCount]
  );

  const sortedComments = useMemo(
    () => sortComments(chapter.comments || [], commentSort),
    [chapter.comments, commentSort]
  );

  const theme = THEME_STYLES[readerSettings.theme];

  const fontFamilyStyle =
    readerSettings.fontFamily === 'serif'
      ? '"Lora", Georgia, serif'
      : readerSettings.fontFamily === 'mono'
      ? '"JetBrains Mono", ui-monospace, monospace'
      : '"Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, sans-serif';

  // Sticky scroll progress tracker
  useEffect(() => {
    const updateProgress = () => {
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      if (docHeight <= 20) {
        setScrollPercent(100);
        return;
      }
      const pct = Math.min(100, Math.max(0, Math.round((window.scrollY / docHeight) * 100)));
      setScrollPercent(pct);
    };

    updateProgress();
    window.addEventListener('scroll', updateProgress, { passive: true });
    window.addEventListener('resize', updateProgress, { passive: true });
    return () => {
      window.removeEventListener('scroll', updateProgress);
      window.removeEventListener('resize', updateProgress);
    };
  }, [chapter.id]);

  // ArrowLeft / ArrowRight keyboard navigation when not typing in an input
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.key === 'ArrowLeft' && prevChapter) {
        e.preventDefault();
        onSelectChapter(prevChapter.id);
      } else if (e.key === 'ArrowRight' && nextChapter) {
        e.preventDefault();
        onSelectChapter(nextChapter.id);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [prevChapter, nextChapter, onSelectChapter]);

  const handleCompleteClick = () => {
    if (!currentUser) {
      setGuestPromptVisible(true);
      return;
    }
    onMarkCompleteAndNext(nextChapter ? nextChapter.id : null);
  };

  const handleCommentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) {
      onRequireAuth(
        'register',
        'Register or sign in with a username to join the chapter discussion.'
      );
      return;
    }
    if (!commentText.trim()) {
      setCommentError('Please write a comment before posting.');
      return;
    }
    setCommentError('');
    setCommentSubmitting(true);
    try {
      await onAddComment(chapter.id, commentText);
      setCommentText('');
    } catch (err) {
      setCommentError(err instanceof Error ? err.message : 'Unable to post comment.');
    } finally {
      setCommentSubmitting(false);
    }
  };

  const handleDeleteCommentClick = async (commentId: string) => {
    setCommentError('');
    setDeletingCommentId(commentId);
    try {
      await onDeleteComment(chapter.id, commentId);
    } catch (err) {
      setCommentError(err instanceof Error ? err.message : 'Unable to delete comment.');
    } finally {
      setDeletingCommentId(null);
    }
  };

  return (
    <div
      data-testid="reader-surface"
      data-theme={readerSettings.theme}
      className={`min-h-[calc(100vh-57px)] transition-colors duration-200 ${theme.pageBg}`}
    >
      {/* Sticky Reading Progress Bar */}
      <div
        data-testid="reading-progress-bar"
        className={`sticky top-[57px] z-20 border-b backdrop-blur-sm ${theme.border} ${theme.barBg}`}
      >
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-4 px-4 py-2 text-[11px] font-medium tabular-nums sm:px-6">
          <span className={`truncate ${theme.textMuted}`}>
            Ch. {chapter.chapterNumber}: {chapter.title}
          </span>
          <div className="flex items-center gap-3 shrink-0">
            <span className={`inline-flex items-center gap-1 ${theme.textMuted}`}>
              <Clock className="h-3 w-3" aria-hidden="true" />
              <span>~{estimatedMinutes} min read</span>
            </span>
            <span className="font-semibold text-[#1E3A8A]" data-testid="scroll-progress-pct">
              {scrollPercent}%
            </span>
          </div>
        </div>
        <div className="h-0.5 w-full bg-stone-200/50">
          <div
            className="h-full bg-[#1E3A8A] transition-[width] duration-150"
            style={{ width: `${scrollPercent}%` }}
          />
        </div>
      </div>

      <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-10">
        {/* Top Breadcrumb, Chapter Jump & Toolbar Toggle */}
        <div className={`flex flex-wrap items-center justify-between gap-3 border-b pb-4 ${theme.border}`}>
          <button
            type="button"
            onClick={onBackToOverview}
            className={`inline-flex items-center gap-2 text-xs font-semibold transition-opacity hover:opacity-80 ${theme.textMuted}`}
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>{story.title} · Table of Contents</span>
          </button>

          <div className="flex flex-wrap items-center gap-2">
            {publishedChapters.length > 0 && (
              <div>
                <label htmlFor="reader-chapter-jump" className="sr-only">
                  Jump to chapter
                </label>
                <select
                  id="reader-chapter-jump"
                  aria-label="Quick Chapter Jump"
                  value={chapter.id}
                  onChange={(e) => onSelectChapter(e.target.value)}
                  className={`max-w-[190px] rounded-lg border px-2.5 py-1.5 text-xs font-medium focus:border-[#1E3A8A] focus:outline-none ${theme.inputBg}`}
                >
                  {publishedChapters.map((ch) => (
                    <option key={ch.id} value={ch.id}>
                      Ch. {ch.chapterNumber}: {ch.title}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowToolbar((v) => !v)}
              aria-expanded={showToolbar}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${theme.border} ${theme.cardBg}`}
            >
              <Settings2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Reader Settings</span>
            </button>
          </div>
        </div>

        {/* Customizable Reader Toolbar */}
        {showToolbar && (
          <section
            aria-label="Reader customization toolbar"
            className={`mt-4 rounded-xl border p-4 ${theme.border} ${theme.cardBg}`}
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {/* Font Family */}
              <div>
                <span className={`block text-[11px] font-semibold uppercase tracking-wider ${theme.textMuted}`}>
                  Font Family
                </span>
                <div className="mt-1.5 flex gap-1">
                  {(
                    [
                      { id: 'serif', label: 'Serif' },
                      { id: 'sans', label: 'Sans' },
                      { id: 'mono', label: 'Mono' },
                    ] as Array<{ id: ReaderFontFamily; label: string }>
                  ).map((item) => {
                    const active = readerSettings.fontFamily === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() =>
                          onUpdateReaderSettings({
                            ...readerSettings,
                            fontFamily: item.id,
                          })
                        }
                        className={`flex-1 rounded-md px-2 py-1.5 text-xs font-medium transition-colors ${
                          active
                            ? 'bg-[#1E3A8A] text-white'
                            : `border ${theme.border} hover:opacity-80`
                        }`}
                      >
                        {item.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Font Size (14px-24px) */}
              <div>
                <span className={`block text-[11px] font-semibold uppercase tracking-wider ${theme.textMuted}`}>
                  Font Size ({readerSettings.fontSize}px)
                </span>
                <div className="mt-1.5 flex items-center gap-2">
                  <button
                    type="button"
                    aria-label="Decrease font size"
                    disabled={readerSettings.fontSize <= 14}
                    onClick={() =>
                      onUpdateReaderSettings({
                        ...readerSettings,
                        fontSize: Math.max(14, readerSettings.fontSize - 1),
                      })
                    }
                    className={`rounded-md border p-1.5 disabled:opacity-40 ${theme.border}`}
                  >
                    <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <input
                    type="range"
                    min={14}
                    max={24}
                    step={1}
                    aria-label="Font size slider"
                    value={readerSettings.fontSize}
                    onChange={(e) =>
                      onUpdateReaderSettings({
                        ...readerSettings,
                        fontSize: Number(e.target.value),
                      })
                    }
                    className="w-full accent-[#1E3A8A]"
                  />
                  <button
                    type="button"
                    aria-label="Increase font size"
                    disabled={readerSettings.fontSize >= 24}
                    onClick={() =>
                      onUpdateReaderSettings({
                        ...readerSettings,
                        fontSize: Math.min(24, readerSettings.fontSize + 1),
                      })
                    }
                    className={`rounded-md border p-1.5 disabled:opacity-40 ${theme.border}`}
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>

              {/* Line Spacing */}
              <div>
                <span className={`block text-[11px] font-semibold uppercase tracking-wider ${theme.textMuted}`}>
                  Line Spacing
                </span>
                <div className="mt-1.5 flex gap-1">
                  {[
                    { value: 1.5, label: '1.5' },
                    { value: 1.75, label: '1.75' },
                    { value: 2.0, label: '2.0' },
                  ].map((item) => {
                    const active = Math.abs(readerSettings.lineHeight - item.value) < 0.05;
                    return (
                      <button
                        key={item.label}
                        type="button"
                        aria-pressed={active}
                        onClick={() =>
                          onUpdateReaderSettings({
                            ...readerSettings,
                            lineHeight: item.value,
                          })
                        }
                        className={`flex-1 rounded-md px-2 py-1.5 text-xs font-medium tabular-nums transition-colors ${
                          active
                            ? 'bg-[#1E3A8A] text-white'
                            : `border ${theme.border} hover:opacity-80`
                        }`}
                      >
                        {item.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Theme */}
              <div>
                <span className={`block text-[11px] font-semibold uppercase tracking-wider ${theme.textMuted}`}>
                  Theme
                </span>
                <div className="mt-1.5 flex gap-1">
                  {(
                    [
                      { id: 'light', label: 'Light' },
                      { id: 'sepia', label: 'Sepia' },
                      { id: 'dark', label: 'Dark' },
                    ] as Array<{ id: ReaderTheme; label: string }>
                  ).map((item) => {
                    const active = readerSettings.theme === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() =>
                          onUpdateReaderSettings({
                            ...readerSettings,
                            theme: item.id,
                          })
                        }
                        className={`flex-1 rounded-md px-2 py-1.5 text-xs font-medium transition-colors ${
                          active
                            ? 'bg-[#1E3A8A] text-white'
                            : `border ${theme.border} hover:opacity-80`
                        }`}
                      >
                        {item.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </section>
        )}

        {/* Chapter Header */}
        <header className="mt-8 text-center">
          <p className={`text-xs font-semibold uppercase tracking-widest ${theme.textMuted}`}>
            {story.title} · Chapter {chapter.chapterNumber}
          </p>
          <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight sm:text-4xl [text-wrap:balance]">
            {chapter.title}
          </h1>
          <p className={`mt-2 text-xs tabular-nums ${theme.textMuted}`}>
            by{' '}
            <button
              type="button"
              onClick={() => onOpenAuthor(story.author)}
              className="font-semibold underline-offset-2 hover:underline"
            >
              {story.author}
            </button>{' '}
            · {chapter.wordCount} words · ~{estimatedMinutes} min read
            {isCompleted ? ' · Completed' : ''}
          </p>
        </header>

        {/* Top Author's Note */}
        {chapter.topAuthorNote && chapter.topAuthorNote.trim() && (
          <aside
            aria-label="Top Author's Note"
            className={`mt-8 rounded-xl border p-5 ${theme.border} ${theme.noteBg}`}
          >
            <p className={`text-xs font-semibold uppercase tracking-wider ${theme.textMuted}`}>
              Author&apos;s Note
            </p>
            <p className="mt-2 text-sm leading-relaxed">{chapter.topAuthorNote}</p>
          </aside>
        )}

        {/* Chapter Prose */}
        <article
          className="mt-8"
          style={{
            fontFamily: fontFamilyStyle,
            fontSize: `${readerSettings.fontSize}px`,
            lineHeight: readerSettings.lineHeight,
          }}
        >
          {proseBlocks.map((block, idx) => {
            if (block.type === 'scene_break') {
              return (
                <div
                  key={`sb-${idx}`}
                  role="separator"
                  className={`my-8 text-center text-sm tracking-[0.6em] ${theme.textMuted}`}
                >
                  * * *
                </div>
              );
            }
            return (
              <p key={`p-${idx}`} className="mb-5">
                {block.tokens.map((token, tIdx) => {
                  if (token.type === 'bold') {
                    return (
                      <strong key={tIdx} className="font-semibold">
                        {token.value}
                      </strong>
                    );
                  }
                  if (token.type === 'italic') {
                    return (
                      <em key={tIdx} className="italic">
                        {token.value}
                      </em>
                    );
                  }
                  return <React.Fragment key={tIdx}>{token.value}</React.Fragment>;
                })}
              </p>
            );
          })}
        </article>

        {/* Bottom Author's Note */}
        {chapter.bottomAuthorNote && chapter.bottomAuthorNote.trim() && (
          <aside
            aria-label="Bottom Author's Note"
            className={`mt-8 rounded-xl border p-5 ${theme.border} ${theme.noteBg}`}
          >
            <p className={`text-xs font-semibold uppercase tracking-wider ${theme.textMuted}`}>
              Author&apos;s Note (After Chapter)
            </p>
            <p className="mt-2 text-sm leading-relaxed">{chapter.bottomAuthorNote}</p>
          </aside>
        )}

        {/* Bottom Navigation & Completion Controls */}
        <section className={`mt-10 border-t pt-6 ${theme.border}`}>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <button
              type="button"
              disabled={!prevChapter}
              onClick={() => prevChapter && onSelectChapter(prevChapter.id)}
              className={`inline-flex items-center justify-center gap-2 rounded-lg border px-4 py-2.5 text-sm font-medium transition-colors disabled:opacity-40 ${theme.border} ${theme.cardBg}`}
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              <span>Previous Chapter</span>
            </button>

            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={handleCompleteClick}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#1E3A8A] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#172554]"
              >
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                <span>
                  {nextChapter
                    ? 'Mark Complete & Next Chapter'
                    : isCompleted
                    ? 'Chapter Completed'
                    : 'Mark Chapter Complete'}
                </span>
              </button>

              {!currentUser && nextChapter && (
                <button
                  type="button"
                  onClick={() => onSelectChapter(nextChapter.id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-4 py-2.5 text-sm font-medium ${theme.border} ${theme.cardBg}`}
                >
                  <span>Next Chapter</span>
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>

          <p className={`mt-3 text-center text-[11px] ${theme.textMuted}`}>
            Tip: Use Left / Right arrow keys to move between chapters.
          </p>

          {guestPromptVisible && !currentUser && (
            <div
              role="status"
              data-testid="guest-progress-prompt"
              className={`mt-4 flex flex-col gap-3 rounded-xl border p-4 sm:flex-row sm:items-center sm:justify-between ${theme.border} ${theme.noteBg}`}
            >
              <p className="text-sm">
                You are reading as a guest. Register a unique username to save your
                completed chapters and reading history.
              </p>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    onRequireAuth(
                      'register',
                      'Create a unique username to save your reading progress.'
                    )
                  }
                  className="rounded-lg bg-[#1E3A8A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#172554]"
                >
                  Register to Save
                </button>
                {nextChapter && (
                  <button
                    type="button"
                    onClick={() => onSelectChapter(nextChapter.id)}
                    className={`rounded-lg border px-3.5 py-2 text-xs font-medium ${theme.border}`}
                  >
                    Skip to Next
                  </button>
                )}
              </div>
            </div>
          )}
        </section>

        {/* Chapter Comments Section */}
        <section className={`mt-10 border-t pt-8 ${theme.border}`} aria-label="Chapter Comments">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <MessageSquare className="h-4 w-4 text-[#1E3A8A]" aria-hidden="true" />
              <h2 className="font-display text-xl font-semibold">
                Chapter Comments ({chapter.comments.length})
              </h2>
            </div>

            {chapter.comments.length > 1 && (
              <div className="flex items-center gap-2">
                <label htmlFor="comment-sort-select" className={`text-xs ${theme.textMuted}`}>
                  Sort:
                </label>
                <select
                  id="comment-sort-select"
                  value={commentSort}
                  onChange={(e) => setCommentSort(e.target.value as CommentSort)}
                  className={`rounded-lg border px-2.5 py-1 text-xs font-medium ${theme.inputBg}`}
                >
                  <option value="newest">Newest</option>
                  <option value="oldest">Oldest</option>
                </select>
              </div>
            )}
          </div>

          <form onSubmit={handleCommentSubmit} className="mt-4">
            <label htmlFor="chapter-comment-input" className="sr-only">
              Write a comment on this chapter
            </label>
            <textarea
              id="chapter-comment-input"
              rows={3}
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              placeholder={
                currentUser
                  ? `Share your thoughts as ${currentUser.username}...`
                  : 'Sign in or register a username to comment on this chapter...'
              }
              className={`w-full rounded-xl border p-3.5 text-sm placeholder:opacity-60 focus:border-[#1E3A8A] focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]/20 ${theme.inputBg}`}
            />
            {commentError && (
              <p className="mt-1.5 text-xs font-medium text-red-600">{commentError}</p>
            )}
            <div className="mt-2.5 flex justify-end">
              <button
                type="submit"
                disabled={commentSubmitting}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E3A8A] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#172554] disabled:opacity-50"
              >
                <Send className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{currentUser ? 'Post Comment' : 'Login to Comment'}</span>
              </button>
            </div>
          </form>

          <div className="mt-6 space-y-4">
            {sortedComments.length === 0 ? (
              <p className={`text-sm ${theme.textMuted}`}>
                No comments yet. Be the first reader to share a reaction.
              </p>
            ) : (
              sortedComments.map((comment) => {
                const canDelete =
                  Boolean(currentUser) &&
                  (currentUser!.username.toLowerCase() === comment.username.toLowerCase() ||
                    currentUser!.username.toLowerCase() === story.author.toLowerCase());

                return (
                  <div
                    key={comment.id}
                    data-testid={`comment-${comment.id}`}
                    className={`rounded-xl border p-4 ${theme.border} ${theme.cardBg}`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() => onOpenAuthor(comment.username)}
                        className="font-semibold hover:text-[#1E3A8A] hover:underline"
                      >
                        {comment.username}
                      </button>
                      <div className="flex items-center gap-3">
                        <span className={theme.textMuted}>
                          {formatRelativeDate(comment.createdAt)}
                        </span>
                        {canDelete && (
                          <button
                            type="button"
                            disabled={deletingCommentId === comment.id}
                            onClick={() => handleDeleteCommentClick(comment.id)}
                            aria-label={`Delete comment by ${comment.username}`}
                            className="inline-flex items-center gap-1 text-red-600 hover:text-red-800 disabled:opacity-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Delete</span>
                          </button>
                        )}
                      </div>
                    </div>
                    <p className="mt-2 text-sm leading-relaxed">{comment.content}</p>
                  </div>
                );
              })
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
