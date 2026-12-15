export const API_BASE_URL = import.meta.env.VITE_API_URL || "/api";

const STORAGE_KEYS = {
  USER_PROFILE: "novel_me_novel_user_profile_v2",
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

function readStorage(key, fallback) {
  try {
    if (typeof window === "undefined" || typeof localStorage === "undefined") {
      return fallback;
    }
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function writeStorage(key, value) {
  try {
    if (typeof window === "undefined" || typeof localStorage === "undefined") {
      return;
    }
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors in restricted sandboxes
  }
}

function buildHeaders(extra = {}) {
  const sessionUser = getCurrentSessionUser();
  const headers = {
    "Content-Type": "application/json",
    ...extra,
  };
  if (sessionUser?.username) {
    headers["x-username"] = sessionUser.username;
  }
  return headers;
}

async function parseJsonOrThrow(response, fallbackMessage) {
  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }
  if (!response.ok) {
    throw new Error(data?.message || fallbackMessage);
  }
  return data;
}

export function getCurrentSessionUser() {
  return readStorage(STORAGE_KEYS.USER_PROFILE, null);
}

export function setCurrentSessionUser(user) {
  if (!user) {
    logoutUser();
    return null;
  }
  writeStorage(STORAGE_KEYS.USER_PROFILE, user);
  return user;
}

export function logoutUser() {
  if (typeof window !== "undefined" && typeof localStorage !== "undefined") {
    localStorage.removeItem(STORAGE_KEYS.USER_PROFILE);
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
 * Register a new unique username (2-24 characters, no password or email).
 */
export async function registerUser(usernameInput) {
  const trimmed = String(usernameInput || "").trim();
  if (!trimmed) {
    throw new Error("Please enter a username.");
  }
  if (trimmed.length < 2 || trimmed.length > 24) {
    throw new Error("Username must be between 2 and 24 characters.");
  }

  const response = await fetch(`${API_BASE_URL}/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username: trimmed }),
  });
  const user = await parseJsonOrThrow(response, "Registration failed.");
  return setCurrentSessionUser(user);
}

/**
 * Log in an existing user by username and restore their profile & history.
 */
export async function loginUser(usernameInput) {
  const trimmed = String(usernameInput || "").trim();
  if (!trimmed) {
    throw new Error("Please enter your username.");
  }

  const response = await fetch(`${API_BASE_URL}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username: trimmed }),
  });
  const user = await parseJsonOrThrow(response, "Login failed.");
  return setCurrentSessionUser(user);
}

/**
 * Fetch stories from the backend (includes private drafts for the signed-in author).
 */
export async function getStories() {
  const sessionUser = getCurrentSessionUser();
  const headers = sessionUser?.username ? { "x-username": sessionUser.username } : {};
  const response = await fetch(`${API_BASE_URL}/stories`, { headers });
  return parseJsonOrThrow(response, "Failed to fetch stories.");
}

/**
 * Create a new webnovel story.
 */
export async function createStory({ title, author, genres, status, synopsis, coverGradient }) {
  const response = await fetch(`${API_BASE_URL}/stories`, {
    method: "POST",
    headers: buildHeaders(),
    body: JSON.stringify({ title, author, genres, status, synopsis, coverGradient }),
  });
  return parseJsonOrThrow(response, "Failed to create story.");
}

/**
 * Update metadata for an existing story owned by the author.
 */
export async function updateStory(storyId, updates) {
  const sessionUser = getCurrentSessionUser();
  const response = await fetch(`${API_BASE_URL}/stories/${encodeURIComponent(storyId)}`, {
    method: "PATCH",
    headers: buildHeaders(),
    body: JSON.stringify({
      ...updates,
      username: sessionUser?.username,
    }),
  });
  return parseJsonOrThrow(response, "Failed to update story.");
}

/**
 * Delete an entire story owned by the author.
 */
export async function deleteStory(storyId) {
  const sessionUser = getCurrentSessionUser();
  const response = await fetch(`${API_BASE_URL}/stories/${encodeURIComponent(storyId)}`, {
    method: "DELETE",
    headers: buildHeaders(),
    body: JSON.stringify({ username: sessionUser?.username }),
  });
  return parseJsonOrThrow(response, "Failed to delete story.");
}

/**
 * Save a chapter draft (status: 'draft').
 */
export async function saveDraft({
  storyId,
  chapterId,
  chapterNumber,
  title,
  content,
  topAuthorNote,
  bottomAuthorNote,
}) {
  const sessionUser = getCurrentSessionUser();
  const response = await fetch(
    `${API_BASE_URL}/stories/${encodeURIComponent(storyId)}/chapters/draft`,
    {
      method: "POST",
      headers: buildHeaders(),
      body: JSON.stringify({
        chapterId,
        chapterNumber,
        title,
        content,
        topAuthorNote,
        bottomAuthorNote,
        username: sessionUser?.username,
      }),
    }
  );
  return parseJsonOrThrow(response, "Failed to save draft.");
}

/**
 * Publish a chapter live to the public Library.
 */
export async function publishChapter({
  storyId,
  chapterId,
  chapterNumber,
  title,
  content,
  topAuthorNote,
  bottomAuthorNote,
}) {
  const sessionUser = getCurrentSessionUser();
  const response = await fetch(
    `${API_BASE_URL}/stories/${encodeURIComponent(storyId)}/chapters/publish`,
    {
      method: "POST",
      headers: buildHeaders(),
      body: JSON.stringify({
        chapterId,
        chapterNumber,
        title,
        content,
        topAuthorNote,
        bottomAuthorNote,
        username: sessionUser?.username,
      }),
    }
  );
  return parseJsonOrThrow(response, "Failed to publish chapter.");
}

/**
 * Delete a chapter or draft from a story.
 */
export async function deleteChapter({ storyId, chapterId }) {
  const sessionUser = getCurrentSessionUser();
  const response = await fetch(
    `${API_BASE_URL}/stories/${encodeURIComponent(storyId)}/chapters/${encodeURIComponent(chapterId)}`,
    {
      method: "DELETE",
      headers: buildHeaders(),
      body: JSON.stringify({ username: sessionUser?.username }),
    }
  );
  return parseJsonOrThrow(response, "Failed to delete chapter.");
}

/**
 * Mark a chapter as completed for a logged-in user.
 */
export async function markChapterComplete({ username, storyId, chapterId }) {
  const response = await fetch(
    `${API_BASE_URL}/users/${encodeURIComponent(username)}/progress`,
    {
      method: "POST",
      headers: buildHeaders(),
      body: JSON.stringify({ storyId, chapterId, completed: true }),
    }
  );
  const user = await parseJsonOrThrow(response, "Failed to mark chapter complete.");
  return setCurrentSessionUser(user);
}

/**
 * Record last-read chapter and increment story/chapter view count.
 */
export async function recordChapterRead({ username, storyId, chapterId }) {
  const response = await fetch(
    `${API_BASE_URL}/stories/${encodeURIComponent(storyId)}/chapters/${encodeURIComponent(chapterId)}/view`,
    {
      method: "POST",
      headers: buildHeaders(),
      body: JSON.stringify({ username }),
    }
  );
  const data = await parseJsonOrThrow(response, "Failed to record chapter read.");
  if (data.user) {
    setCurrentSessionUser(data.user);
  }
  return data;
}

/**
 * Toggle story bookmark for a logged-in user.
 */
export async function toggleBookmark({ username, storyId }) {
  const response = await fetch(
    `${API_BASE_URL}/users/${encodeURIComponent(username)}/bookmarks`,
    {
      method: "POST",
      headers: buildHeaders(),
      body: JSON.stringify({ storyId }),
    }
  );
  const user = await parseJsonOrThrow(response, "Failed to toggle bookmark.");
  return setCurrentSessionUser(user);
}

/**
 * Rate a story (1-5 stars) for a logged-in user.
 */
export async function rateStory({ username, storyId, rating }) {
  const response = await fetch(`${API_BASE_URL}/stories/${encodeURIComponent(storyId)}/rate`, {
    method: "POST",
    headers: buildHeaders(),
    body: JSON.stringify({ username, rating }),
  });
  return parseJsonOrThrow(response, "Failed to submit rating.");
}

/**
 * Add a reader comment to a specific chapter.
 */
export async function addComment({ storyId, chapterId, username, content }) {
  const trimmed = String(content || "").trim();
  if (!trimmed) {
    throw new Error("Comment cannot be empty.");
  }

  const response = await fetch(
    `${API_BASE_URL}/stories/${encodeURIComponent(storyId)}/chapters/${encodeURIComponent(chapterId)}/comments`,
    {
      method: "POST",
      headers: buildHeaders(),
      body: JSON.stringify({ username, content: trimmed }),
    }
  );
  return parseJsonOrThrow(response, "Failed to post comment.");
}

/**
 * Delete a reader comment on a chapter.
 */
export async function deleteComment({ storyId, chapterId, commentId, username }) {
  const response = await fetch(
    `${API_BASE_URL}/stories/${encodeURIComponent(storyId)}/chapters/${encodeURIComponent(chapterId)}/comments/${encodeURIComponent(commentId)}`,
    {
      method: "DELETE",
      headers: buildHeaders(),
      body: JSON.stringify({ username }),
    }
  );
  return parseJsonOrThrow(response, "Failed to delete comment.");
}

/**
 * Fetch public Author Profile & Shelf data.
 */
export async function getAuthorProfile(username) {
  const response = await fetch(`${API_BASE_URL}/authors/${encodeURIComponent(username)}`);
  return parseJsonOrThrow(response, "Failed to fetch author profile.");
}
