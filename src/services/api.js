export const API_BASE_URL = import.meta.env.VITE_KOYEB_API_URL || "http://localhost:8000/api";
export const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || "";
export const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || "";

const STORAGE_KEYS = {
  USERS: "novel_me_novel_users_v1",
  STORIES: "novel_me_novel_stories_v1",
  CURRENT_USER: "novel_me_novel_current_user_v1",
  READER_SETTINGS: "novel_me_novel_reader_settings_v1",
};

export const COVER_GRADIENTS = [
  "linear-gradient(135deg, #1E293B 0%, #0F172A 55%, #78350F 100%)",
  "linear-gradient(135deg, #1E3A8A 0%, #172554 60%, #312E81 100%)",
  "linear-gradient(135deg, #14532D 0%, #052E16 65%, #3F6212 100%)",
  "linear-gradient(135deg, #7C2D12 0%, #431407 60%, #9A3412 100%)",
  "linear-gradient(135deg, #334155 0%, #0F172A 65%, #475569 100%)",
  "linear-gradient(135deg, #4C1D95 0%, #1E1B4B 65%, #831843 100%)",
];

function countWordsSimple(text) {
  const cleaned = String(text || "")
    .replace(/\*\s*\*\s*\*/g, " ")
    .replace(/[*_`~]/g, "")
    .trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).filter(Boolean).length;
}

function calcRatingStats(ratings) {
  const values = Object.values(ratings || {}).filter((v) => v >= 1 && v <= 5);
  if (values.length === 0) {
    return { averageRating: 0, ratingCount: 0 };
  }
  const sum = values.reduce((acc, v) => acc + v, 0);
  return {
    averageRating: Math.round((sum / values.length) * 10) / 10,
    ratingCount: values.length,
  };
}

function readStorage(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function writeStorage(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore quota errors in restricted sandboxes
  }
}

function ensureInitialized() {
  if (typeof window === "undefined" || typeof localStorage === "undefined") {
    return;
  }
  if (!localStorage.getItem(STORAGE_KEYS.USERS)) {
    writeStorage(STORAGE_KEYS.USERS, []);
  }
  if (!localStorage.getItem(STORAGE_KEYS.STORIES)) {
    writeStorage(STORAGE_KEYS.STORIES, []);
  }
}

export function getCurrentSessionUser() {
  ensureInitialized();
  const username = readStorage(STORAGE_KEYS.CURRENT_USER, null);
  if (!username) return null;
  const users = readStorage(STORAGE_KEYS.USERS, []);
  return users.find((u) => u.username.toLowerCase() === String(username).toLowerCase()) || null;
}

export function logoutUser() {
  if (typeof localStorage !== "undefined") {
    localStorage.removeItem(STORAGE_KEYS.CURRENT_USER);
  }
  return { success: true };
}

export function getReaderSettings() {
  return readStorage(STORAGE_KEYS.READER_SETTINGS, {
    fontFamily: "serif",
    fontSize: 18,
    lineHeight: 1.75,
    theme: "light",
  });
}

export function saveReaderSettings(settings) {
  writeStorage(STORAGE_KEYS.READER_SETTINGS, settings);
  return settings;
}

/**
 * Register a new unique username.
 * Rejects duplicate usernames (case-insensitive) with exact prompt error message.
 */
export async function registerUser(usernameInput) {
  ensureInitialized();
  const trimmed = String(usernameInput || "").trim();
  if (!trimmed) {
    throw new Error("Please enter a username.");
  }
  if (trimmed.length < 2 || trimmed.length > 24) {
    throw new Error("Username must be between 2 and 24 characters.");
  }

  /*
  const response = await fetch(`${API_BASE_URL}/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username: trimmed }),
  });
  if (!response.ok) {
    const err = await response.json();
    throw new Error(err.message || "Registration failed.");
  }
  return await response.json();
  */

  const users = readStorage(STORAGE_KEYS.USERS, []);
  const exists = users.some((u) => u.username.toLowerCase() === trimmed.toLowerCase());
  if (exists) {
    throw new Error("Username already taken. Please choose a different name.");
  }

  const newUser = {
    username: trimmed,
    chaptersCompleted: 0,
    completedChapterIds: [],
    bookmarkedStoryIds: [],
    lastReadByStory: {},
    createdAt: new Date().toISOString(),
  };

  users.push(newUser);
  writeStorage(STORAGE_KEYS.USERS, users);
  writeStorage(STORAGE_KEYS.CURRENT_USER, newUser.username);
  return newUser;
}

/**
 * Log in an existing user by username and restore their completed chapters,
 * reading history, bookmarks, and drafts.
 */
export async function loginUser(usernameInput) {
  ensureInitialized();
  const trimmed = String(usernameInput || "").trim();
  if (!trimmed) {
    throw new Error("Please enter your username.");
  }

  /*
  const response = await fetch(`${API_BASE_URL}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username: trimmed }),
  });
  if (!response.ok) {
    const err = await response.json();
    throw new Error(err.message || "Login failed.");
  }
  return await response.json();
  */

  const users = readStorage(STORAGE_KEYS.USERS, []);
  const found = users.find((u) => u.username.toLowerCase() === trimmed.toLowerCase());
  if (!found) {
    throw new Error("Username not found. Please register to create a new account.");
  }

  writeStorage(STORAGE_KEYS.CURRENT_USER, found.username);
  return found;
}

/**
 * Fetch all webnovels from storage / backend.
 */
export async function getStories() {
  ensureInitialized();

  /*
  const response = await fetch(`${API_BASE_URL}/stories`);
  if (!response.ok) throw new Error("Failed to fetch stories");
  return await response.json();
  */

  return readStorage(STORAGE_KEYS.STORIES, []);
}

/**
 * Create a new webnovel story for a logged-in author.
 */
export async function createStory({ title, author, genres, status, synopsis, coverGradient }) {
  ensureInitialized();

  /*
  const response = await fetch(`${API_BASE_URL}/stories`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ title, author, genres, status, synopsis, coverGradient }),
  });
  if (!response.ok) throw new Error("Failed to create story");
  return await response.json();
  */

  const stories = readStorage(STORAGE_KEYS.STORIES, []);
  const now = new Date().toISOString();
  const newStory = {
    id: `story-${Date.now()}`,
    title: title.trim(),
    author,
    genres: genres && genres.length > 0 ? genres : ["Fantasy"],
    status: status || "Ongoing",
    synopsis: synopsis.trim(),
    coverGradient: coverGradient || COVER_GRADIENTS[stories.length % COVER_GRADIENTS.length],
    views: 0,
    ratings: {},
    averageRating: 0,
    ratingCount: 0,
    createdAt: now,
    updatedAt: now,
    chapters: [],
  };

  stories.unshift(newStory);
  writeStorage(STORAGE_KEYS.STORIES, stories);
  return newStory;
}

/**
 * Update metadata for an existing story owned by the author.
 */
export async function updateStory(storyId, updates) {
  ensureInitialized();

  /*
  const response = await fetch(`${API_BASE_URL}/stories/${storyId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(updates),
  });
  if (!response.ok) throw new Error("Failed to update story");
  return await response.json();
  */

  const stories = readStorage(STORAGE_KEYS.STORIES, []);
  const index = stories.findIndex((s) => s.id === storyId);
  if (index === -1) throw new Error("Story not found.");

  stories[index] = {
    ...stories[index],
    ...updates,
    updatedAt: new Date().toISOString(),
  };

  writeStorage(STORAGE_KEYS.STORIES, stories);
  return stories[index];
}

/**
 * Save a chapter as a draft (status: 'draft', visible only to the author in Studio).
 */
export async function saveDraft({
  storyId,
  chapterId,
  title,
  content,
  topAuthorNote,
  bottomAuthorNote,
}) {
  ensureInitialized();

  /*
  const response = await fetch(`${API_BASE_URL}/stories/${storyId}/chapters/draft`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chapterId, title, content, topAuthorNote, bottomAuthorNote }),
  });
  if (!response.ok) throw new Error("Failed to save draft");
  return await response.json();
  */

  const stories = readStorage(STORAGE_KEYS.STORIES, []);
  const storyIndex = stories.findIndex((s) => s.id === storyId);
  if (storyIndex === -1) throw new Error("Story not found.");

  const story = stories[storyIndex];
  const now = new Date().toISOString();
  const wordCount = countWordsSimple(content);

  let savedChapter;
  if (chapterId) {
    const chIndex = story.chapters.findIndex((c) => c.id === chapterId);
    if (chIndex !== -1) {
      story.chapters[chIndex] = {
        ...story.chapters[chIndex],
        title: title.trim() || "Untitled Draft",
        content,
        topAuthorNote: topAuthorNote || "",
        bottomAuthorNote: bottomAuthorNote || "",
        status: "draft",
        wordCount,
        updatedAt: now,
      };
      savedChapter = story.chapters[chIndex];
    }
  }

  if (!savedChapter) {
    const maxNum = story.chapters.reduce((max, ch) => Math.max(max, ch.chapterNumber), 0);
    savedChapter = {
      id: `ch-${Date.now()}`,
      storyId,
      chapterNumber: maxNum + 1,
      title: title.trim() || `Chapter ${maxNum + 1} Draft`,
      content,
      topAuthorNote: topAuthorNote || "",
      bottomAuthorNote: bottomAuthorNote || "",
      status: "draft",
      wordCount,
      views: 0,
      createdAt: now,
      updatedAt: now,
      comments: [],
    };
    story.chapters.push(savedChapter);
  }

  stories[storyIndex] = story;
  writeStorage(STORAGE_KEYS.STORIES, stories);
  return { story, chapter: savedChapter };
}

/**
 * Publish a chapter live to the public Library & Story Table of Contents.
 */
export async function publishChapter({
  storyId,
  chapterId,
  title,
  content,
  topAuthorNote,
  bottomAuthorNote,
}) {
  ensureInitialized();

  /*
  const response = await fetch(`${API_BASE_URL}/stories/${storyId}/chapters/publish`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chapterId, title, content, topAuthorNote, bottomAuthorNote }),
  });
  if (!response.ok) throw new Error("Failed to publish chapter");
  return await response.json();
  */

  const stories = readStorage(STORAGE_KEYS.STORIES, []);
  const storyIndex = stories.findIndex((s) => s.id === storyId);
  if (storyIndex === -1) throw new Error("Story not found.");

  const story = stories[storyIndex];
  const now = new Date().toISOString();
  const wordCount = countWordsSimple(content);

  let publishedChapter;
  if (chapterId) {
    const chIndex = story.chapters.findIndex((c) => c.id === chapterId);
    if (chIndex !== -1) {
      story.chapters[chIndex] = {
        ...story.chapters[chIndex],
        title: title.trim(),
        content,
        topAuthorNote: topAuthorNote || "",
        bottomAuthorNote: bottomAuthorNote || "",
        status: "published",
        wordCount,
        updatedAt: now,
      };
      publishedChapter = story.chapters[chIndex];
    }
  }

  if (!publishedChapter) {
    const maxNum = story.chapters.reduce((max, ch) => Math.max(max, ch.chapterNumber), 0);
    publishedChapter = {
      id: `ch-${Date.now()}`,
      storyId,
      chapterNumber: maxNum + 1,
      title: title.trim(),
      content,
      topAuthorNote: topAuthorNote || "",
      bottomAuthorNote: bottomAuthorNote || "",
      status: "published",
      wordCount,
      views: 0,
      createdAt: now,
      updatedAt: now,
      comments: [],
    };
    story.chapters.push(publishedChapter);
  }

  story.updatedAt = now;
  stories[storyIndex] = story;
  writeStorage(STORAGE_KEYS.STORIES, stories);
  return { story, chapter: publishedChapter };
}

/**
 * Mark a chapter as completed for a logged-in user and increment their chaptersCompleted counter.
 */
export async function markChapterComplete({ username, storyId, chapterId }) {
  ensureInitialized();

  /*
  const response = await fetch(`${API_BASE_URL}/users/${encodeURIComponent(username)}/progress`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ storyId, chapterId, completed: true }),
  });
  if (!response.ok) throw new Error("Failed to mark chapter complete");
  return await response.json();
  */

  const users = readStorage(STORAGE_KEYS.USERS, []);
  const idx = users.findIndex((u) => u.username.toLowerCase() === username.toLowerCase());
  if (idx === -1) throw new Error("User not found.");

  const user = users[idx];
  const key = `${storyId}:${chapterId}`;
  if (!user.completedChapterIds.includes(key)) {
    user.completedChapterIds.push(key);
    user.chaptersCompleted = user.completedChapterIds.length;
  }
  user.lastReadByStory = {
    ...(user.lastReadByStory || {}),
    [storyId]: chapterId,
  };

  users[idx] = user;
  writeStorage(STORAGE_KEYS.USERS, users);
  return user;
}

/**
 * Record last-read chapter and increment story/chapter view count.
 */
export async function recordChapterRead({ username, storyId, chapterId }) {
  ensureInitialized();

  /*
  await fetch(`${API_BASE_URL}/stories/${storyId}/chapters/${chapterId}/view`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username }),
  });
  */

  const stories = readStorage(STORAGE_KEYS.STORIES, []);
  const sIdx = stories.findIndex((s) => s.id === storyId);
  if (sIdx !== -1) {
    stories[sIdx].views = (stories[sIdx].views || 0) + 1;
    const cIdx = stories[sIdx].chapters.findIndex((c) => c.id === chapterId);
    if (cIdx !== -1) {
      stories[sIdx].chapters[cIdx].views = (stories[sIdx].chapters[cIdx].views || 0) + 1;
    }
    writeStorage(STORAGE_KEYS.STORIES, stories);
  }

  let updatedUser = null;
  if (username) {
    const users = readStorage(STORAGE_KEYS.USERS, []);
    const uIdx = users.findIndex((u) => u.username.toLowerCase() === username.toLowerCase());
    if (uIdx !== -1) {
      users[uIdx].lastReadByStory = {
        ...(users[uIdx].lastReadByStory || {}),
        [storyId]: chapterId,
      };
      writeStorage(STORAGE_KEYS.USERS, users);
      updatedUser = users[uIdx];
    }
  }

  return { stories, user: updatedUser };
}

/**
 * Toggle story bookmark for a logged-in user.
 */
export async function toggleBookmark({ username, storyId }) {
  ensureInitialized();

  /*
  const response = await fetch(`${API_BASE_URL}/users/${encodeURIComponent(username)}/bookmarks`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ storyId }),
  });
  if (!response.ok) throw new Error("Failed to toggle bookmark");
  return await response.json();
  */

  const users = readStorage(STORAGE_KEYS.USERS, []);
  const idx = users.findIndex((u) => u.username.toLowerCase() === username.toLowerCase());
  if (idx === -1) throw new Error("User not found.");

  const user = users[idx];
  const exists = user.bookmarkedStoryIds.includes(storyId);
  user.bookmarkedStoryIds = exists
    ? user.bookmarkedStoryIds.filter((id) => id !== storyId)
    : [...user.bookmarkedStoryIds, storyId];

  users[idx] = user;
  writeStorage(STORAGE_KEYS.USERS, users);
  return user;
}

/**
 * Rate a story (1-5 stars) for a logged-in user.
 */
export async function rateStory({ username, storyId, rating }) {
  ensureInitialized();

  /*
  const response = await fetch(`${API_BASE_URL}/stories/${storyId}/rate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, rating }),
  });
  if (!response.ok) throw new Error("Failed to submit rating");
  return await response.json();
  */

  const stories = readStorage(STORAGE_KEYS.STORIES, []);
  const idx = stories.findIndex((s) => s.id === storyId);
  if (idx === -1) throw new Error("Story not found.");

  const story = stories[idx];
  const ratings = { ...(story.ratings || {}), [username]: rating };
  const stats = calcRatingStats(ratings);

  stories[idx] = {
    ...story,
    ratings,
    averageRating: stats.averageRating,
    ratingCount: stats.ratingCount,
  };

  writeStorage(STORAGE_KEYS.STORIES, stories);
  return stories[idx];
}

/**
 * Add a reader comment to a specific chapter.
 */
export async function addComment({ storyId, chapterId, username, content }) {
  ensureInitialized();
  const trimmed = String(content || "").trim();
  if (!trimmed) {
    throw new Error("Comment cannot be empty.");
  }

  /*
  const response = await fetch(`${API_BASE_URL}/stories/${storyId}/chapters/${chapterId}/comments`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, content: trimmed }),
  });
  if (!response.ok) throw new Error("Failed to post comment");
  return await response.json();
  */

  const stories = readStorage(STORAGE_KEYS.STORIES, []);
  const sIdx = stories.findIndex((s) => s.id === storyId);
  if (sIdx === -1) throw new Error("Story not found.");

  const cIdx = stories[sIdx].chapters.findIndex((c) => c.id === chapterId);
  if (cIdx === -1) throw new Error("Chapter not found.");

  const newComment = {
    id: `cmt-${Date.now()}`,
    chapterId,
    username,
    content: trimmed,
    createdAt: new Date().toISOString(),
  };

  stories[sIdx].chapters[cIdx].comments = [
    ...(stories[sIdx].chapters[cIdx].comments || []),
    newComment,
  ];

  writeStorage(STORAGE_KEYS.STORIES, stories);
  return { story: stories[sIdx], comment: newComment };
}
