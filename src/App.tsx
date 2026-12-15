import React, { useEffect, useMemo, useState } from 'react';
import type {
  AuthModalState,
  AuthorProfileData,
  Genre,
  ReaderSettings,
  Story,
  StoryStatus,
  UserProfile,
} from './types/webnovel';
import {
  addComment,
  createStory,
  deleteChapter,
  deleteComment,
  deleteStory,
  getAuthorProfile,
  getCurrentSessionUser,
  getReaderSettings,
  getStories,
  loginUser,
  logoutUser,
  markChapterComplete,
  publishChapter,
  rateStory,
  recordChapterRead,
  registerUser,
  saveDraft,
  saveReaderSettings,
  setCurrentSessionUser,
  toggleBookmark,
  updateStory,
} from './services/api.js';
import { Navbar } from './components/Navbar';
import { LibraryHome } from './components/LibraryHome';
import { StoryOverview } from './components/StoryOverview';
import { ReaderView } from './components/ReaderView';
import { AuthorStudio } from './components/AuthorStudio';
import { AuthorProfile } from './components/AuthorProfile';
import { AuthModal } from './components/AuthModal';

type ActiveView = 'library' | 'overview' | 'reader' | 'studio' | 'author';

export default function App() {
  const [stories, setStories] = useState<Story[]>([]);
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [readerSettings, setReaderSettings] = useState<ReaderSettings>(() =>
    getReaderSettings()
  );
  const [loading, setLoading] = useState(true);

  const [activeView, setActiveView] = useState<ActiveView>('library');
  const [selectedStoryId, setSelectedStoryId] = useState<string | null>(null);
  const [selectedChapterId, setSelectedChapterId] = useState<string | null>(null);

  const [authorProfile, setAuthorProfile] = useState<AuthorProfileData | null>(null);
  const [authorLoading, setAuthorLoading] = useState(false);
  const [authorError, setAuthorError] = useState('');

  const [authModal, setAuthModal] = useState<AuthModalState>({
    isOpen: false,
    initialTab: 'login',
  });

  useEffect(() => {
    let mounted = true;
    async function bootstrap() {
      try {
        const cachedUser = getCurrentSessionUser();
        let activeUser = cachedUser;
        if (cachedUser?.username) {
          try {
            activeUser = await loginUser(cachedUser.username);
          } catch {
            // Clear stale cached profile if backend does not contain it
            logoutUser();
            activeUser = null;
          }
        }
        const loadedStories = await getStories();
        if (mounted) {
          setCurrentUser(activeUser);
          setStories(loadedStories);
        }
      } catch (err) {
        console.error('Bootstrap error:', err);
      } finally {
        if (mounted) setLoading(false);
      }
    }
    bootstrap();
    return () => {
      mounted = false;
    };
  }, []);

  const selectedStory = useMemo(
    () => stories.find((s) => s.id === selectedStoryId) ?? null,
    [stories, selectedStoryId]
  );

  const selectedChapter = useMemo(
    () =>
      selectedStory?.chapters.find((c) => c.id === selectedChapterId) ?? null,
    [selectedStory, selectedChapterId]
  );

  const openAuthModal = (
    initialTab: 'login' | 'register',
    contextMessage?: string,
    redirectAfterAuth?: 'studio'
  ) => {
    setAuthModal({ isOpen: true, initialTab, contextMessage, redirectAfterAuth });
  };

  const handleLogin = async (username: string) => {
    const user = await loginUser(username);
    setCurrentUser(user);
    // Refresh stories so author's own private drafts are loaded
    const refreshed = await getStories();
    setStories(refreshed);
    if (authModal.redirectAfterAuth === 'studio') {
      setActiveView('studio');
      window.scrollTo({ top: 0, behavior: 'instant' });
    }
  };

  const handleRegister = async (username: string) => {
    const user = await registerUser(username);
    setCurrentUser(user);
    const refreshed = await getStories();
    setStories(refreshed);
    if (authModal.redirectAfterAuth === 'studio') {
      setActiveView('studio');
      window.scrollTo({ top: 0, behavior: 'instant' });
    }
  };

  const handleLogout = async () => {
    logoutUser();
    setCurrentUser(null);
    if (activeView === 'studio') {
      setActiveView('library');
    }
    try {
      const publicStories = await getStories();
      setStories(publicStories);
    } catch {
      // Keep public view responsive
    }
  };

  const handleOpenStudio = () => {
    if (!currentUser) {
      openAuthModal(
        'register',
        'Register a unique username to write and publish stories.',
        'studio'
      );
      return;
    }
    setActiveView('studio');
    window.scrollTo({ top: 0, behavior: 'instant' });
  };

  const handleSelectStory = (storyId: string) => {
    setSelectedStoryId(storyId);
    setActiveView('overview');
    window.scrollTo({ top: 0, behavior: 'instant' });
  };

  const handleOpenAuthorProfile = async (username: string) => {
    setActiveView('author');
    setAuthorLoading(true);
    setAuthorError('');
    window.scrollTo({ top: 0, behavior: 'instant' });
    try {
      const profileData = await getAuthorProfile(username);
      setAuthorProfile(profileData);
    } catch (err) {
      setAuthorProfile(null);
      setAuthorError(err instanceof Error ? err.message : 'Author not found.');
    } finally {
      setAuthorLoading(false);
    }
  };

  const handleOpenChapter = async (storyId: string, chapterId: string) => {
    setSelectedStoryId(storyId);
    setSelectedChapterId(chapterId);
    setActiveView('reader');
    window.scrollTo({ top: 0, behavior: 'instant' });

    const result = await recordChapterRead({
      username: currentUser?.username,
      storyId,
      chapterId,
    });
    setStories(result.stories);
    if (result.user) {
      setCurrentUser(result.user);
    }
  };

  const handleToggleBookmark = async (storyId: string) => {
    if (!currentUser) {
      openAuthModal(
        'register',
        'Register or sign in with a username to bookmark stories to your library.'
      );
      return;
    }
    const updatedUser = await toggleBookmark({
      username: currentUser.username,
      storyId,
    });
    setCurrentUser(updatedUser);
  };

  const handleRateStory = async (storyId: string, rating: number) => {
    if (!currentUser) {
      openAuthModal(
        'register',
        'Register or sign in with a username to rate stories.'
      );
      return;
    }
    const updatedStory = await rateStory({
      username: currentUser.username,
      storyId,
      rating,
    });
    setStories((prev) =>
      prev.map((s) => (s.id === updatedStory.id ? updatedStory : s))
    );
  };

  const handleMarkCompleteAndNext = async (nextChapterId: string | null) => {
    if (!currentUser || !selectedStory || !selectedChapter) return;
    const updatedUser = await markChapterComplete({
      username: currentUser.username,
      storyId: selectedStory.id,
      chapterId: selectedChapter.id,
    });
    setCurrentUser(updatedUser);

    if (nextChapterId) {
      await handleOpenChapter(selectedStory.id, nextChapterId);
    }
  };

  const handleAddComment = async (chapterId: string, content: string) => {
    if (!currentUser || !selectedStory) return;
    const { story } = await addComment({
      storyId: selectedStory.id,
      chapterId,
      username: currentUser.username,
      content,
    });
    setStories((prev) => prev.map((s) => (s.id === story.id ? story : s)));
  };

  const handleDeleteComment = async (chapterId: string, commentId: string) => {
    if (!currentUser || !selectedStory) return;
    const { story } = await deleteComment({
      storyId: selectedStory.id,
      chapterId,
      commentId,
      username: currentUser.username,
    });
    setStories((prev) => prev.map((s) => (s.id === story.id ? story : s)));
  };

  const handleUpdateReaderSettings = (next: ReaderSettings) => {
    setReaderSettings(next);
    saveReaderSettings(next);
  };

  const handleCreateStory = async (payload: {
    title: string;
    genres: Genre[];
    status: StoryStatus;
    synopsis: string;
    coverGradient: string;
  }) => {
    if (!currentUser) throw new Error('Must be logged in.');
    const created = await createStory({
      ...payload,
      author: currentUser.username,
    });
    setStories((prev) => [created, ...prev]);
    return created;
  };

  const handleUpdateStory = async (
    storyId: string,
    updates: {
      title: string;
      genres: Genre[];
      status: StoryStatus;
      synopsis: string;
      coverGradient: string;
    }
  ) => {
    const updated = await updateStory(storyId, updates);
    setStories((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
    return updated;
  };

  const handleDeleteStory = async (storyId: string) => {
    await deleteStory(storyId);
    setStories((prev) => prev.filter((s) => s.id !== storyId));
    if (selectedStoryId === storyId) {
      setSelectedStoryId(null);
      setSelectedChapterId(null);
    }
    if (currentUser) {
      const cleanedUser = {
        ...currentUser,
        bookmarkedStoryIds: currentUser.bookmarkedStoryIds.filter((id) => id !== storyId),
      };
      setCurrentUser(setCurrentSessionUser(cleanedUser));
    }
  };

  const handleSaveDraft = async (payload: {
    storyId: string;
    chapterId?: string;
    chapterNumber?: number;
    title: string;
    content: string;
    topAuthorNote?: string;
    bottomAuthorNote?: string;
  }) => {
    const res = await saveDraft(payload);
    setStories((prev) =>
      prev.map((s) => (s.id === res.story.id ? res.story : s))
    );
    return res;
  };

  const handlePublishChapter = async (payload: {
    storyId: string;
    chapterId?: string;
    chapterNumber?: number;
    title: string;
    content: string;
    topAuthorNote?: string;
    bottomAuthorNote?: string;
  }) => {
    const res = await publishChapter(payload);
    setStories((prev) =>
      prev.map((s) => (s.id === res.story.id ? res.story : s))
    );
    return res;
  };

  const handleDeleteChapter = async (storyId: string, chapterId: string) => {
    const { story } = await deleteChapter({ storyId, chapterId });
    setStories((prev) => prev.map((s) => (s.id === story.id ? story : s)));
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#FBF9F5] text-[#1C1917]">
      <Navbar
        currentUser={currentUser}
        activeView={activeView}
        onGoHome={() => setActiveView('library')}
        onOpenStudio={handleOpenStudio}
        onOpenAuthorProfile={handleOpenAuthorProfile}
        onOpenAuth={openAuthModal}
        onLogout={handleLogout}
      />

      <div className="flex-1">
        {loading ? (
          <main className="mx-auto max-w-6xl px-4 py-16 text-center text-sm text-stone-500">
            Loading library...
          </main>
        ) : activeView === 'studio' && currentUser ? (
          <AuthorStudio
            currentUser={currentUser}
            stories={stories}
            onBackToLibrary={() => setActiveView('library')}
            onCreateStory={handleCreateStory}
            onUpdateStory={handleUpdateStory}
            onDeleteStory={handleDeleteStory}
            onSaveDraft={handleSaveDraft}
            onPublishChapter={handlePublishChapter}
            onDeleteChapter={handleDeleteChapter}
            onOpenStoryOverview={handleSelectStory}
          />
        ) : activeView === 'author' ? (
          <AuthorProfile
            profile={authorProfile}
            loading={authorLoading}
            error={authorError}
            currentUser={currentUser}
            onBack={() => setActiveView('library')}
            onSelectStory={handleSelectStory}
            onOpenStudio={handleOpenStudio}
          />
        ) : activeView === 'reader' && selectedStory && selectedChapter ? (
          <ReaderView
            story={selectedStory}
            chapter={selectedChapter}
            currentUser={currentUser}
            readerSettings={readerSettings}
            onUpdateReaderSettings={handleUpdateReaderSettings}
            onBackToOverview={() => setActiveView('overview')}
            onOpenAuthor={handleOpenAuthorProfile}
            onSelectChapter={(chId) => handleOpenChapter(selectedStory.id, chId)}
            onMarkCompleteAndNext={handleMarkCompleteAndNext}
            onAddComment={handleAddComment}
            onDeleteComment={handleDeleteComment}
            onRequireAuth={openAuthModal}
          />
        ) : activeView === 'overview' && selectedStory ? (
          <StoryOverview
            story={selectedStory}
            currentUser={currentUser}
            onBack={() => setActiveView('library')}
            onOpenChapter={handleOpenChapter}
            onOpenAuthor={handleOpenAuthorProfile}
            onToggleBookmark={handleToggleBookmark}
            onRateStory={handleRateStory}
          />
        ) : (
          <LibraryHome
            stories={stories}
            currentUser={currentUser}
            onSelectStory={handleSelectStory}
            onOpenChapter={handleOpenChapter}
            onOpenAuthor={handleOpenAuthorProfile}
            onStartWriting={handleOpenStudio}
          />
        )}
      </div>

      <footer className="border-t border-stone-200/90 bg-[#FBF9F5]">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-4 py-6 text-xs text-stone-500 sm:flex-row sm:px-6">
          <span className="font-display text-sm font-semibold text-stone-800">
            Novel-me-Novel
          </span>
          <span>Serialized fiction reading &amp; publishing platform</span>
        </div>
      </footer>

      <AuthModal
        isOpen={authModal.isOpen}
        initialTab={authModal.initialTab}
        contextMessage={authModal.contextMessage}
        onClose={() =>
          setAuthModal((prev) => ({
            ...prev,
            isOpen: false,
            redirectAfterAuth: undefined,
          }))
        }
        onLogin={handleLogin}
        onRegister={handleRegister}
      />
    </div>
  );
}
