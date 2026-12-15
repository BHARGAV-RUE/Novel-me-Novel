import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bold,
  BookPlus,
  Check,
  ChevronDown,
  ChevronUp,
  Edit3,
  Eye,
  FileText,
  Italic,
  PenLine,
  Save,
  Send,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type {
  Chapter,
  Genre,
  Story,
  StoryStatus,
  UserProfile,
} from '../types/webnovel';
import { COVER_GRADIENTS } from '../services/api.js';
import {
  countWords,
  estimateReadTimeMinutes,
  formatRelativeDate,
  formatTimeHHMM,
  parseChapterProse,
} from '../utils/storyLogic';
import { CoverArt } from './CoverArt';

interface AuthorStudioProps {
  currentUser: UserProfile;
  stories: Story[];
  onBackToLibrary: () => void;
  onCreateStory: (payload: {
    title: string;
    genres: Genre[];
    status: StoryStatus;
    synopsis: string;
    coverGradient: string;
  }) => Promise<Story>;
  onUpdateStory: (
    storyId: string,
    updates: {
      title: string;
      genres: Genre[];
      status: StoryStatus;
      synopsis: string;
      coverGradient: string;
    }
  ) => Promise<Story>;
  onDeleteStory: (storyId: string) => Promise<void>;
  onSaveDraft: (payload: {
    storyId: string;
    chapterId?: string;
    chapterNumber?: number;
    title: string;
    content: string;
    topAuthorNote?: string;
    bottomAuthorNote?: string;
  }) => Promise<{ story: Story; chapter: Chapter }>;
  onPublishChapter: (payload: {
    storyId: string;
    chapterId?: string;
    chapterNumber?: number;
    title: string;
    content: string;
    topAuthorNote?: string;
    bottomAuthorNote?: string;
  }) => Promise<{ story: Story; chapter: Chapter }>;
  onDeleteChapter: (storyId: string, chapterId: string) => Promise<void>;
  onOpenStoryOverview: (storyId: string) => void;
}

const ALL_GENRES: Genre[] = ['Fantasy', 'Sci-Fi', 'Romance', 'Action', 'Mystery'];

export const AuthorStudio: React.FC<AuthorStudioProps> = ({
  currentUser,
  stories,
  onBackToLibrary,
  onCreateStory,
  onUpdateStory,
  onDeleteStory,
  onSaveDraft,
  onPublishChapter,
  onDeleteChapter,
  onOpenStoryOverview,
}) => {
  const myStories = useMemo(
    () =>
      stories.filter(
        (s) => s.author.toLowerCase() === currentUser.username.toLowerCase()
      ),
    [stories, currentUser.username]
  );

  const allDrafts = useMemo(() => {
    const items: Array<{ story: Story; chapter: Chapter }> = [];
    for (const story of myStories) {
      for (const ch of story.chapters) {
        if (ch.status === 'draft') {
          items.push({ story, chapter: ch });
        }
      }
    }
    return items.sort(
      (a, b) =>
        new Date(b.chapter.updatedAt).getTime() -
        new Date(a.chapter.updatedAt).getTime()
    );
  }, [myStories]);

  const [studioTab, setStudioTab] = useState<'stories' | 'drafts'>('stories');
  const [mode, setMode] = useState<'list' | 'story_form' | 'chapter_editor'>('list');

  // Delete confirmation state (inline safe confirmation — never window.confirm)
  const [confirmDeleteStoryId, setConfirmDeleteStoryId] = useState<string | null>(null);
  const [confirmDeleteChapter, setConfirmDeleteChapter] = useState(false);

  // Story form state
  const [editingStoryId, setEditingStoryId] = useState<string | null>(null);
  const [storyTitle, setStoryTitle] = useState('');
  const [storyGenres, setStoryGenres] = useState<Genre[]>(['Fantasy']);
  const [storyStatus, setStoryStatus] = useState<StoryStatus>('Ongoing');
  const [storySynopsis, setStorySynopsis] = useState('');
  const [storyGradient, setStoryGradient] = useState(COVER_GRADIENTS[0]);
  const [storyError, setStoryError] = useState('');
  const [storySaving, setStorySaving] = useState(false);

  // Chapter editor state
  const [targetStoryId, setTargetStoryId] = useState<string | null>(null);
  const [editingChapterId, setEditingChapterId] = useState<string | undefined>(
    undefined
  );
  const [chapterNumber, setChapterNumber] = useState<number>(1);
  const [chapterTitle, setChapterTitle] = useState('');
  const [chapterContent, setChapterContent] = useState('');
  const [editorMode, setEditorMode] = useState<'write' | 'preview'>('write');
  const [topNoteOpen, setTopNoteOpen] = useState(false);
  const [bottomNoteOpen, setBottomNoteOpen] = useState(false);
  const [topAuthorNote, setTopAuthorNote] = useState('');
  const [bottomAuthorNote, setBottomAuthorNote] = useState('');
  const [draftSavedAt, setDraftSavedAt] = useState<string | null>(null);
  const [chapterError, setChapterError] = useState('');
  const [publishNotice, setPublishNotice] = useState('');
  const [chapterSaving, setChapterSaving] = useState(false);

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const liveWordCount = useMemo(() => countWords(chapterContent), [chapterContent]);
  const previewBlocks = useMemo(() => parseChapterProse(chapterContent), [chapterContent]);

  const activeStory = useMemo(
    () => myStories.find((s) => s.id === targetStoryId) ?? null,
    [myStories, targetStoryId]
  );

  const openNewStoryForm = () => {
    setEditingStoryId(null);
    setStoryTitle('');
    setStoryGenres(['Fantasy']);
    setStoryStatus('Ongoing');
    setStorySynopsis('');
    setStoryGradient(COVER_GRADIENTS[myStories.length % COVER_GRADIENTS.length]);
    setStoryError('');
    setConfirmDeleteStoryId(null);
    setMode('story_form');
  };

  const openEditStoryForm = (story: Story) => {
    setEditingStoryId(story.id);
    setStoryTitle(story.title);
    setStoryGenres(story.genres);
    setStoryStatus(story.status);
    setStorySynopsis(story.synopsis);
    setStoryGradient(story.coverGradient);
    setStoryError('');
    setConfirmDeleteStoryId(null);
    setMode('story_form');
  };

  const openChapterEditor = (storyId: string, chapter?: Chapter, storyOverride?: Story) => {
    const story = storyOverride || myStories.find((s) => s.id === storyId);
    const maxNum = story
      ? story.chapters.reduce((m, c) => Math.max(m, c.chapterNumber), 0)
      : 0;

    setTargetStoryId(storyId);
    setEditingChapterId(chapter?.id);
    setChapterNumber(chapter ? chapter.chapterNumber : maxNum + 1);
    setChapterTitle(chapter?.title ?? '');
    setChapterContent(chapter?.content ?? '');
    setTopAuthorNote(chapter?.topAuthorNote ?? '');
    setBottomAuthorNote(chapter?.bottomAuthorNote ?? '');
    setTopNoteOpen(Boolean(chapter?.topAuthorNote));
    setBottomNoteOpen(Boolean(chapter?.bottomAuthorNote));
    setEditorMode('write');
    setConfirmDeleteChapter(false);
    setDraftSavedAt(null);
    setChapterError('');
    setPublishNotice('');
    setMode('chapter_editor');
  };

  const toggleGenre = (genre: Genre) => {
    setStoryGenres((prev) => {
      if (prev.includes(genre)) {
        return prev.length > 1 ? prev.filter((g) => g !== genre) : prev;
      }
      return [...prev, genre];
    });
  };

  const handleStorySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!storyTitle.trim()) {
      setStoryError('Please enter a story title.');
      return;
    }
    if (!storySynopsis.trim()) {
      setStoryError('Please enter a short synopsis for your readers.');
      return;
    }
    setStoryError('');
    setStorySaving(true);
    try {
      if (editingStoryId) {
        await onUpdateStory(editingStoryId, {
          title: storyTitle,
          genres: storyGenres,
          status: storyStatus,
          synopsis: storySynopsis,
          coverGradient: storyGradient,
        });
        setMode('list');
      } else {
        const created = await onCreateStory({
          title: storyTitle,
          genres: storyGenres,
          status: storyStatus,
          synopsis: storySynopsis,
          coverGradient: storyGradient,
        });
        openChapterEditor(created.id, undefined, created);
      }
    } catch (err) {
      setStoryError(err instanceof Error ? err.message : 'Unable to save story.');
    } finally {
      setStorySaving(false);
    }
  };

  const handleConfirmDeleteStory = async (storyId: string) => {
    setStorySaving(true);
    setStoryError('');
    try {
      await onDeleteStory(storyId);
      setConfirmDeleteStoryId(null);
      if (editingStoryId === storyId || targetStoryId === storyId) {
        setMode('list');
      }
    } catch (err) {
      setStoryError(err instanceof Error ? err.message : 'Unable to delete story.');
    } finally {
      setStorySaving(false);
    }
  };

  const applyWrapFormatting = (marker: '**' | '*', placeholder: string) => {
    const el = textareaRef.current;
    if (!el) {
      setChapterContent((prev) => `${prev}${marker}${placeholder}${marker}`);
      return;
    }
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const selected = chapterContent.slice(start, end) || placeholder;
    const nextText =
      chapterContent.slice(0, start) +
      `${marker}${selected}${marker}` +
      chapterContent.slice(end);
    setChapterContent(nextText);
    requestAnimationFrame(() => {
      el.focus();
      const cursorStart = start + marker.length;
      const cursorEnd = cursorStart + selected.length;
      el.setSelectionRange(cursorStart, cursorEnd);
    });
  };

  const insertSceneBreak = () => {
    const el = textareaRef.current;
    const snippet = '\n\n* * *\n\n';
    if (!el) {
      setChapterContent((prev) => `${prev}${snippet}`);
      return;
    }
    const end = el.selectionEnd;
    const nextText =
      chapterContent.slice(0, end) + snippet + chapterContent.slice(end);
    setChapterContent(nextText);
    requestAnimationFrame(() => {
      el.focus();
      const pos = end + snippet.length;
      el.setSelectionRange(pos, pos);
    });
  };

  const handleEditorKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'b') {
      e.preventDefault();
      applyWrapFormatting('**', 'bold text');
    } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'i') {
      e.preventDefault();
      applyWrapFormatting('*', 'italic text');
    }
  };

  const validChapterNumber =
    Number.isInteger(chapterNumber) && chapterNumber >= 1 ? chapterNumber : 1;

  const handleSaveDraft = async () => {
    if (!targetStoryId) return;
    if (!chapterTitle.trim() && !chapterContent.trim()) {
      setChapterError('Add a chapter title or some prose before saving a draft.');
      return;
    }
    setChapterError('');
    setPublishNotice('');
    setChapterSaving(true);
    try {
      const { chapter } = await onSaveDraft({
        storyId: targetStoryId,
        chapterId: editingChapterId,
        chapterNumber: validChapterNumber,
        title: chapterTitle,
        content: chapterContent,
        topAuthorNote,
        bottomAuthorNote,
      });
      setEditingChapterId(chapter.id);
      setChapterNumber(chapter.chapterNumber);
      setDraftSavedAt(formatTimeHHMM(new Date()));
    } catch (err) {
      setChapterError(err instanceof Error ? err.message : 'Unable to save draft.');
    } finally {
      setChapterSaving(false);
    }
  };

  const handlePublishChapter = async () => {
    if (!targetStoryId) return;
    if (!chapterTitle.trim()) {
      setChapterError('Please enter a chapter title before publishing.');
      return;
    }
    if (!chapterContent.trim()) {
      setChapterError('Please write chapter content before publishing.');
      return;
    }
    setChapterError('');
    setChapterSaving(true);
    try {
      const { chapter } = await onPublishChapter({
        storyId: targetStoryId,
        chapterId: editingChapterId,
        chapterNumber: validChapterNumber,
        title: chapterTitle,
        content: chapterContent,
        topAuthorNote,
        bottomAuthorNote,
      });
      setEditingChapterId(chapter.id);
      setChapterNumber(chapter.chapterNumber);
      setDraftSavedAt(null);
      setPublishNotice(`"${chapter.title}" is now live in the public Library.`);
    } catch (err) {
      setChapterError(err instanceof Error ? err.message : 'Unable to publish chapter.');
    } finally {
      setChapterSaving(false);
    }
  };

  const handleConfirmDeleteChapter = async () => {
    if (!targetStoryId || !editingChapterId) return;
    setChapterSaving(true);
    setChapterError('');
    try {
      await onDeleteChapter(targetStoryId, editingChapterId);
      setConfirmDeleteChapter(false);
      setMode('list');
    } catch (err) {
      setChapterError(err instanceof Error ? err.message : 'Unable to delete chapter.');
    } finally {
      setChapterSaving(false);
    }
  };

  return (
    <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-10">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-stone-200 pb-6">
        <div>
          <button
            type="button"
            onClick={
              mode === 'list' ? onBackToLibrary : () => setMode('list')
            }
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-stone-600 hover:text-stone-900"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {mode === 'list' ? 'Back to Library' : 'Back to Studio Overview'}
            </span>
          </button>
          <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight text-stone-900">
            Author Studio
          </h1>
          <p className="mt-1 text-sm text-stone-600">
            Signed in as <span className="font-semibold text-stone-900">{currentUser.username}</span>
            {' · '}
            <span className="tabular-nums">{myStories.length} stories</span>
            {' · '}
            <span className="tabular-nums">{allDrafts.length} drafts</span>
          </p>
        </div>

        {mode === 'list' && (
          <button
            type="button"
            onClick={openNewStoryForm}
            className="inline-flex items-center gap-2 rounded-lg bg-[#1E3A8A] px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#172554]"
          >
            <BookPlus className="h-4 w-4" aria-hidden="true" />
            <span>New Story</span>
          </button>
        )}
      </div>

      {/* Studio Mode 1: List of My Stories & Drafts */}
      {mode === 'list' && (
        <section className="mt-6">
          <div
            role="tablist"
            aria-label="Author Studio Sections"
            className="inline-flex gap-1 rounded-lg bg-stone-200/70 p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={studioTab === 'stories'}
              onClick={() => setStudioTab('stories')}
              className={`rounded-md px-4 py-1.5 text-xs font-semibold transition-colors ${
                studioTab === 'stories'
                  ? 'bg-white text-stone-900 shadow-sm'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              My Stories ({myStories.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={studioTab === 'drafts'}
              onClick={() => setStudioTab('drafts')}
              className={`rounded-md px-4 py-1.5 text-xs font-semibold transition-colors ${
                studioTab === 'drafts'
                  ? 'bg-white text-stone-900 shadow-sm'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              Drafts ({allDrafts.length})
            </button>
          </div>

          {studioTab === 'stories' ? (
            <div className="mt-6 space-y-5">
              {myStories.length === 0 ? (
                <div className="rounded-xl border border-stone-200 bg-white px-6 py-14 text-center">
                  <p className="font-display text-lg font-medium text-stone-900">
                    Start your first webnovel
                  </p>
                  <p className="mt-1.5 text-sm text-stone-500">
                    Create a story series, save chapter drafts privately, and publish when ready.
                  </p>
                  <button
                    type="button"
                    onClick={openNewStoryForm}
                    className="mt-5 inline-flex items-center gap-2 rounded-lg bg-[#1E3A8A] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#172554]"
                  >
                    <BookPlus className="h-4 w-4" aria-hidden="true" />
                    <span>Create New Story</span>
                  </button>
                </div>
              ) : (
                myStories.map((story) => {
                  const published = story.chapters
                    .filter((c) => c.status === 'published')
                    .sort((a, b) => a.chapterNumber - b.chapterNumber);
                  const drafts = story.chapters.filter((c) => c.status === 'draft');
                  const confirmingThisStory = confirmDeleteStoryId === story.id;

                  return (
                    <article
                      key={story.id}
                      className="rounded-xl border border-stone-200 bg-white p-5"
                    >
                      <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
                        <div className="w-24 shrink-0">
                          <CoverArt
                            title={story.title}
                            author={story.author}
                            coverImage={story.coverImage}
                            coverGradient={story.coverGradient}
                            className="aspect-[3/4] w-full"
                          />
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div>
                              <div className="flex items-center gap-2 text-xs text-stone-500">
                                <span className="font-semibold text-[#1E3A8A]">
                                  {story.genres.join(' · ')}
                                </span>
                                <span aria-hidden="true">·</span>
                                <span>{story.status}</span>
                                <span aria-hidden="true">·</span>
                                <span className="tabular-nums">
                                  {published.length} published, {drafts.length} drafts
                                </span>
                              </div>
                              <h2 className="mt-1 font-display text-xl font-semibold text-stone-900">
                                {story.title}
                              </h2>
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                onClick={() => openEditStoryForm(story)}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-100"
                              >
                                <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Edit Details</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => openChapterEditor(story.id)}
                                className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E3A8A] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#172554]"
                              >
                                <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Write Chapter</span>
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setConfirmDeleteStoryId(confirmingThisStory ? null : story.id)
                                }
                                aria-label={`Delete story ${story.title}`}
                                className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-white px-2.5 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50"
                              >
                                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Delete</span>
                              </button>
                            </div>
                          </div>

                          {confirmingThisStory && (
                            <div
                              role="alert"
                              className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-800"
                            >
                              <span className="font-medium">
                                Delete &ldquo;{story.title}&rdquo; and all of its chapters permanently?
                              </span>
                              <div className="flex items-center gap-2 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteStoryId(null)}
                                  className="rounded border border-stone-300 bg-white px-3 py-1 font-medium text-stone-700 hover:bg-stone-100"
                                >
                                  Cancel
                                </button>
                                <button
                                  type="button"
                                  disabled={storySaving}
                                  onClick={() => handleConfirmDeleteStory(story.id)}
                                  className="rounded bg-red-700 px-3 py-1 font-semibold text-white hover:bg-red-800 disabled:opacity-50"
                                >
                                  Confirm Delete Story
                                </button>
                              </div>
                            </div>
                          )}

                          <p className="mt-2.5 text-sm text-stone-600 line-clamp-2">
                            {story.synopsis}
                          </p>

                          {/* Existing Chapters Quick Edit */}
                          {story.chapters.length > 0 && (
                            <div className="mt-4 border-t border-stone-100 pt-3">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="text-xs font-semibold uppercase tracking-wider text-stone-400">
                                  Chapters
                                </span>
                                <button
                                  type="button"
                                  onClick={() => onOpenStoryOverview(story.id)}
                                  className="text-xs font-medium text-[#1E3A8A] hover:underline"
                                >
                                  View Public Page →
                                </button>
                              </div>
                              <div className="mt-2 flex flex-wrap gap-2">
                                {[...story.chapters]
                                  .sort((a, b) => a.chapterNumber - b.chapterNumber)
                                  .map((ch) => (
                                    <button
                                      key={ch.id}
                                      type="button"
                                      onClick={() => openChapterEditor(story.id, ch)}
                                      className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                                        ch.status === 'draft'
                                          ? 'border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100'
                                          : 'border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100'
                                      }`}
                                    >
                                      <span>
                                        Ch. {ch.chapterNumber}: {ch.title}
                                      </span>
                                      {ch.status === 'draft' && (
                                        <span className="font-semibold">(Draft)</span>
                                      )}
                                    </button>
                                  ))}
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    </article>
                  );
                })
              )}
            </div>
          ) : (
            /* Drafts Tab */
            <div className="mt-6 space-y-3" data-testid="studio-drafts-list">
              {allDrafts.length === 0 ? (
                <div className="rounded-xl border border-stone-200 bg-white px-6 py-12 text-center text-sm text-stone-500">
                  You have no saved drafts right now. Click &ldquo;Save Draft&rdquo; inside any
                  chapter editor to store unfinished work privately here.
                </div>
              ) : (
                allDrafts.map(({ story, chapter }) => (
                  <div
                    key={chapter.id}
                    className="flex flex-col justify-between gap-4 rounded-xl border border-stone-200 bg-white p-4 sm:flex-row sm:items-center"
                  >
                    <div>
                      <div className="flex items-center gap-2 text-xs text-stone-500">
                        <span className="font-semibold text-amber-700">Draft</span>
                        <span aria-hidden="true">·</span>
                        <span>{story.title}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">Ch. {chapter.chapterNumber}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">{chapter.wordCount} words</span>
                      </div>
                      <h3 className="mt-1 font-display text-lg font-semibold text-stone-900">
                        {chapter.title}
                      </h3>
                      <p className="mt-0.5 text-xs text-stone-500">
                        Last updated {formatRelativeDate(chapter.updatedAt)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => openChapterEditor(story.id, chapter)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E3A8A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#172554] shrink-0"
                    >
                      <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Continue Editing</span>
                    </button>
                  </div>
                ))
              )}
            </div>
          )}
        </section>
      )}

      {/* Studio Mode 2: Create / Edit Story Form */}
      {mode === 'story_form' && (
        <section className="mt-6 rounded-xl border border-stone-200 bg-white p-6">
          <h2 className="font-display text-xl font-semibold text-stone-900">
            {editingStoryId ? 'Edit Story Details' : 'Create New Webnovel'}
          </h2>
          <form onSubmit={handleStorySubmit} className="mt-5 space-y-5">
            <div>
              <label
                htmlFor="studio-story-title"
                className="block text-xs font-semibold text-stone-700"
              >
                Story Title
              </label>
              <input
                id="studio-story-title"
                type="text"
                value={storyTitle}
                onChange={(e) => setStoryTitle(e.target.value)}
                placeholder="e.g. Chronicles of the Obsidian Sea"
                className="mt-1.5 w-full rounded-lg border border-stone-300 bg-white px-3.5 py-2.5 text-sm text-stone-900 focus:border-[#1E3A8A] focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]/15"
              />
            </div>

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <div>
                <span className="block text-xs font-semibold text-stone-700">
                  Genres (select one or more)
                </span>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {ALL_GENRES.map((genre) => {
                    const active = storyGenres.includes(genre);
                    return (
                      <button
                        key={genre}
                        type="button"
                        aria-pressed={active}
                        onClick={() => toggleGenre(genre)}
                        className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                          active
                            ? 'bg-[#1E3A8A] text-white'
                            : 'border border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100'
                        }`}
                      >
                        {genre}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label
                  htmlFor="studio-story-status"
                  className="block text-xs font-semibold text-stone-700"
                >
                  Release Status
                </label>
                <select
                  id="studio-story-status"
                  value={storyStatus}
                  onChange={(e) => setStoryStatus(e.target.value as StoryStatus)}
                  className="mt-2 w-full rounded-lg border border-stone-300 bg-white px-3.5 py-2 text-sm text-stone-900 focus:border-[#1E3A8A] focus:outline-none"
                >
                  <option value="Ongoing">Ongoing</option>
                  <option value="Completed">Completed</option>
                </select>
              </div>
            </div>

            <div>
              <span className="block text-xs font-semibold text-stone-700">
                Cover Palette
              </span>
              <div className="mt-2 flex flex-wrap gap-2.5">
                {COVER_GRADIENTS.map((grad, idx) => {
                  const selected = storyGradient === grad;
                  return (
                    <button
                      key={grad}
                      type="button"
                      aria-label={`Cover palette ${idx + 1}`}
                      aria-pressed={selected}
                      onClick={() => setStoryGradient(grad)}
                      style={{ background: grad }}
                      className={`flex h-10 w-10 items-center justify-center rounded-lg border-2 transition-transform ${
                        selected
                          ? 'scale-105 border-stone-900 ring-2 ring-[#1E3A8A]/30'
                          : 'border-transparent hover:scale-105'
                      }`}
                    >
                      {selected && <Check className="h-4 w-4 text-white" aria-hidden="true" />}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label
                htmlFor="studio-story-synopsis"
                className="block text-xs font-semibold text-stone-700"
              >
                Synopsis
              </label>
              <textarea
                id="studio-story-synopsis"
                rows={4}
                value={storySynopsis}
                onChange={(e) => setStorySynopsis(e.target.value)}
                placeholder="Introduce your protagonist, setting, and central conflict..."
                className="mt-1.5 w-full rounded-lg border border-stone-300 bg-white p-3.5 text-sm text-stone-900 focus:border-[#1E3A8A] focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]/15"
              />
            </div>

            {storyError && (
              <p role="alert" className="text-xs font-medium text-red-600">
                {storyError}
              </p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-stone-100 pt-4">
              {editingStoryId ? (
                confirmDeleteStoryId === editingStoryId ? (
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-medium text-red-700">Delete this story?</span>
                    <button
                      type="button"
                      disabled={storySaving}
                      onClick={() => handleConfirmDeleteStory(editingStoryId)}
                      className="rounded-lg bg-red-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-800"
                    >
                      Confirm Delete
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteStoryId(null)}
                      className="rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium text-stone-700"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteStoryId(editingStoryId)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3.5 py-2 text-xs font-semibold text-red-700 hover:bg-red-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Delete Story</span>
                  </button>
                )
              ) : (
                <span />
              )}

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setMode('list')}
                  className="rounded-lg border border-stone-300 bg-white px-4 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={storySaving}
                  className="rounded-lg bg-[#1E3A8A] px-5 py-2 text-xs font-semibold text-white hover:bg-[#172554] disabled:opacity-50"
                >
                  {storySaving
                    ? 'Saving...'
                    : editingStoryId
                    ? 'Save Story Changes'
                    : 'Create Story & Write Chapter 1'}
                </button>
              </div>
            </div>
          </form>
        </section>
      )}

      {/* Studio Mode 3: Rich Chapter Editor with Write / Preview Toggle */}
      {mode === 'chapter_editor' && activeStory && (
        <section className="mt-6 rounded-xl border border-stone-200 bg-white p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-100 pb-4">
            <div>
              <span className="text-xs font-semibold uppercase tracking-wider text-[#1E3A8A]">
                {activeStory.title}
              </span>
              <h2 className="mt-0.5 font-display text-xl font-semibold text-stone-900">
                {editingChapterId ? 'Edit Chapter' : 'Write New Chapter'}
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {/* Write / Preview Mode Toggle */}
              <div
                role="tablist"
                aria-label="Chapter editor mode"
                className="inline-flex rounded-lg bg-stone-100 p-1"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={editorMode === 'write'}
                  onClick={() => setEditorMode('write')}
                  className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-semibold transition-colors ${
                    editorMode === 'write'
                      ? 'bg-white text-stone-900 shadow-xs'
                      : 'text-stone-600 hover:text-stone-900'
                  }`}
                >
                  <PenLine className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Write</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={editorMode === 'preview'}
                  onClick={() => setEditorMode('preview')}
                  className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-semibold transition-colors ${
                    editorMode === 'preview'
                      ? 'bg-white text-stone-900 shadow-xs'
                      : 'text-stone-600 hover:text-stone-900'
                  }`}
                >
                  <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Preview</span>
                </button>
              </div>

              {draftSavedAt && (
                <span
                  data-testid="draft-saved-indicator"
                  className="text-xs font-medium text-emerald-700 tabular-nums"
                >
                  Saved at {draftSavedAt}
                </span>
              )}
              <span
                data-testid="live-word-count"
                className="rounded-md border border-stone-200 bg-stone-50 px-2.5 py-1 text-xs font-medium text-stone-700 tabular-nums"
              >
                {liveWordCount} {liveWordCount === 1 ? 'word' : 'words'}
              </span>
            </div>
          </div>

          {editorMode === 'write' ? (
            <div className="mt-5 space-y-5">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-[130px_1fr]">
                <div>
                  <label
                    htmlFor="editor-chapter-number"
                    className="block text-xs font-semibold text-stone-700"
                  >
                    Chapter #
                  </label>
                  <input
                    id="editor-chapter-number"
                    type="number"
                    min={1}
                    max={99999}
                    value={chapterNumber}
                    onChange={(e) => setChapterNumber(Math.max(1, Number(e.target.value) || 1))}
                    className="mt-1.5 w-full rounded-lg border border-stone-300 bg-white px-3.5 py-2.5 text-sm text-stone-900 tabular-nums focus:border-[#1E3A8A] focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]/15"
                  />
                </div>

                <div>
                  <label
                    htmlFor="editor-chapter-title"
                    className="block text-xs font-semibold text-stone-700"
                  >
                    Chapter Title
                  </label>
                  <input
                    id="editor-chapter-title"
                    type="text"
                    value={chapterTitle}
                    onChange={(e) => setChapterTitle(e.target.value)}
                    placeholder="e.g. The Cartographer's Oath"
                    className="mt-1.5 w-full rounded-lg border border-stone-300 bg-white px-3.5 py-2.5 text-sm text-stone-900 focus:border-[#1E3A8A] focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]/15"
                  />
                </div>
              </div>

              {/* Collapsible Top Author's Note */}
              <div className="rounded-lg border border-stone-200 bg-stone-50/70">
                <button
                  type="button"
                  aria-expanded={topNoteOpen}
                  onClick={() => setTopNoteOpen((v) => !v)}
                  className="flex w-full items-center justify-between px-4 py-2.5 text-left text-xs font-semibold text-stone-700 hover:text-stone-900"
                >
                  <span>Author&apos;s Note (Before Chapter)</span>
                  {topNoteOpen ? (
                    <ChevronUp className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <ChevronDown className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
                {topNoteOpen && (
                  <div className="border-t border-stone-200 p-3">
                    <label htmlFor="editor-top-note" className="sr-only">
                      Author&apos;s Note Before Chapter
                    </label>
                    <textarea
                      id="editor-top-note"
                      rows={2}
                      value={topAuthorNote}
                      onChange={(e) => setTopAuthorNote(e.target.value)}
                      placeholder="Optional greeting, content note, or release schedule before the chapter begins..."
                      className="w-full rounded-lg border border-stone-300 bg-white p-2.5 text-sm text-stone-900 focus:border-[#1E3A8A] focus:outline-none"
                    />
                  </div>
                )}
              </div>

              {/* Rich Formatting Toolbar + Prose Textarea */}
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-t-lg border border-b-0 border-stone-300 bg-stone-100/80 px-3 py-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => applyWrapFormatting('**', 'bold text')}
                      title="Bold (Ctrl+B)"
                      className="inline-flex items-center gap-1 rounded border border-stone-300 bg-white px-2.5 py-1 text-xs font-semibold text-stone-800 hover:bg-stone-50"
                    >
                      <Bold className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Bold</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => applyWrapFormatting('*', 'italic text')}
                      title="Italic (Ctrl+I)"
                      className="inline-flex items-center gap-1 rounded border border-stone-300 bg-white px-2.5 py-1 text-xs font-medium italic text-stone-800 hover:bg-stone-50"
                    >
                      <Italic className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Italic</span>
                    </button>
                    <button
                      type="button"
                      onClick={insertSceneBreak}
                      className="inline-flex items-center gap-1 rounded border border-stone-300 bg-white px-2.5 py-1 text-xs font-medium text-stone-800 hover:bg-stone-50"
                    >
                      <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Scene Break (* * *)</span>
                    </button>
                  </div>
                  <span className="text-[11px] text-stone-500">
                    Shortcuts: Ctrl+B / Ctrl+I
                  </span>
                </div>

                <label htmlFor="editor-chapter-content" className="sr-only">
                  Chapter content
                </label>
                <textarea
                  id="editor-chapter-content"
                  ref={textareaRef}
                  rows={14}
                  value={chapterContent}
                  onChange={(e) => setChapterContent(e.target.value)}
                  onKeyDown={handleEditorKeyDown}
                  placeholder="Begin writing your chapter here... Use blank lines between paragraphs."
                  className="w-full rounded-b-lg border border-stone-300 bg-white p-4 font-book text-base leading-relaxed text-stone-900 focus:border-[#1E3A8A] focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]/15"
                />
              </div>

              {/* Collapsible Bottom Author's Note */}
              <div className="rounded-lg border border-stone-200 bg-stone-50/70">
                <button
                  type="button"
                  aria-expanded={bottomNoteOpen}
                  onClick={() => setBottomNoteOpen((v) => !v)}
                  className="flex w-full items-center justify-between px-4 py-2.5 text-left text-xs font-semibold text-stone-700 hover:text-stone-900"
                >
                  <span>Author&apos;s Note (After Chapter)</span>
                  {bottomNoteOpen ? (
                    <ChevronUp className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <ChevronDown className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
                {bottomNoteOpen && (
                  <div className="border-t border-stone-200 p-3">
                    <label htmlFor="editor-bottom-note" className="sr-only">
                      Author&apos;s Note After Chapter
                    </label>
                    <textarea
                      id="editor-bottom-note"
                      rows={2}
                      value={bottomAuthorNote}
                      onChange={(e) => setBottomAuthorNote(e.target.value)}
                      placeholder="Optional closing thoughts, cliffhanger teasers, or reader questions..."
                      className="w-full rounded-lg border border-stone-300 bg-white p-2.5 text-sm text-stone-900 focus:border-[#1E3A8A] focus:outline-none"
                    />
                  </div>
                )}
              </div>
            </div>
          ) : (
            /* Live Reader Preview Mode inside Studio */
            <div
              data-testid="studio-preview-pane"
              className="mx-auto mt-6 max-w-2xl rounded-xl border border-stone-200 bg-[#FBF9F5] px-6 py-8"
            >
              <header className="text-center">
                <p className="text-xs font-semibold uppercase tracking-widest text-stone-500">
                  {activeStory.title} · Chapter {validChapterNumber}
                </p>
                <h3 className="mt-2 font-display text-3xl font-semibold text-stone-900">
                  {chapterTitle.trim() || 'Untitled Chapter'}
                </h3>
                <p className="mt-1.5 text-xs text-stone-500 tabular-nums">
                  {liveWordCount} words · ~{estimateReadTimeMinutes(liveWordCount)} min read
                </p>
              </header>

              {topAuthorNote.trim() && (
                <aside className="mt-6 rounded-xl border border-stone-200 bg-white p-4">
                  <p className="text-xs font-semibold uppercase tracking-wider text-stone-500">
                    Author&apos;s Note
                  </p>
                  <p className="mt-1.5 text-sm leading-relaxed text-stone-800">
                    {topAuthorNote}
                  </p>
                </aside>
              )}

              <div className="mt-6 font-book text-lg leading-relaxed text-stone-900">
                {previewBlocks.length === 0 ? (
                  <p className="text-center text-sm italic text-stone-400">
                    Start writing in Write mode to preview your chapter formatting.
                  </p>
                ) : (
                  previewBlocks.map((block, idx) => {
                    if (block.type === 'scene_break') {
                      return (
                        <div
                          key={`psb-${idx}`}
                          role="separator"
                          className="my-7 text-center text-sm tracking-[0.6em] text-stone-400"
                        >
                          * * *
                        </div>
                      );
                    }
                    return (
                      <p key={`pp-${idx}`} className="mb-5">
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
                  })
                )}
              </div>

              {bottomAuthorNote.trim() && (
                <aside className="mt-6 rounded-xl border border-stone-200 bg-white p-4">
                  <p className="text-xs font-semibold uppercase tracking-wider text-stone-500">
                    Author&apos;s Note (After Chapter)
                  </p>
                  <p className="mt-1.5 text-sm leading-relaxed text-stone-800">
                    {bottomAuthorNote}
                  </p>
                </aside>
              )}
            </div>
          )}

          <div className="mt-5 space-y-4">
            {chapterError && (
              <p role="alert" className="text-xs font-medium text-red-600">
                {chapterError}
              </p>
            )}

            {publishNotice && (
              <div
                role="status"
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800"
              >
                <span>{publishNotice}</span>
                <button
                  type="button"
                  onClick={() => onOpenStoryOverview(activeStory.id)}
                  className="font-semibold underline hover:text-emerald-950"
                >
                  Open Public Story Page →
                </button>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-stone-100 pt-4">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setMode('list')}
                  className="rounded-lg border border-stone-300 bg-white px-4 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-100"
                >
                  Back to Studio
                </button>

                {editingChapterId && (
                  confirmDeleteChapter ? (
                    <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs">
                      <span className="font-medium text-red-800">Delete chapter?</span>
                      <button
                        type="button"
                        disabled={chapterSaving}
                        onClick={handleConfirmDeleteChapter}
                        className="rounded bg-red-700 px-2.5 py-1 font-semibold text-white hover:bg-red-800"
                      >
                        Confirm
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteChapter(false)}
                        className="rounded border border-stone-300 bg-white px-2.5 py-1 font-medium text-stone-700"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteChapter(true)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3.5 py-2 text-xs font-semibold text-red-700 hover:bg-red-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Delete Chapter</span>
                    </button>
                  )
                )}
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  disabled={chapterSaving}
                  onClick={handleSaveDraft}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-4 py-2 text-xs font-semibold text-stone-800 transition-colors hover:bg-stone-100 disabled:opacity-50"
                >
                  <Save className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Save Draft</span>
                </button>
                <button
                  type="button"
                  disabled={chapterSaving}
                  onClick={handlePublishChapter}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E3A8A] px-5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#172554] disabled:opacity-50"
                >
                  <Send className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Publish Chapter</span>
                </button>
              </div>
            </div>
          </div>
        </section>
      )}
    </main>
  );
};
