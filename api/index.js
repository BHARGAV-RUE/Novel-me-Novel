import express from "express";
import { createClient } from "@supabase/supabase-js";

const app = express();
app.use(express.json({ limit: "1mb" }));

const SUPABASE_URL = process.env.SUPABASE_URL || "";
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
const hasSupabase = Boolean(SUPABASE_URL && SUPABASE_SERVICE_ROLE_KEY);

const supabase = hasSupabase
  ? createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    })
  : null;

const ALLOWED_GENRES = new Set(["Fantasy", "Sci-Fi", "Romance", "Action", "Mystery"]);
const ALLOWED_STATUSES = new Set(["Ongoing", "Completed"]);
const DEFAULT_GRADIENTS = [
  "linear-gradient(135deg, #1E293B 0%, #0F172A 55%, #78350F 100%)",
  "linear-gradient(135deg, #1E3A8A 0%, #172554 60%, #312E81 100%)",
  "linear-gradient(135deg, #14532D 0%, #052E16 65%, #3F6212 100%)",
  "linear-gradient(135deg, #7C2D12 0%, #431407 60%, #9A3412 100%)",
  "linear-gradient(135deg, #334155 0%, #0F172A 65%, #475569 100%)",
  "linear-gradient(135deg, #4C1D95 0%, #1E1B4B 65%, #831843 100%)",
];

// Empty initial store when Supabase env vars are not yet configured (zero fake/seed data)
const memoryStore = {
  users: [],
  stories: [],
};

function makeId(prefix) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function countWordsSimple(text) {
  const cleaned = String(text || "")
    .replace(/\*\s*\*\s*\*/g, " ")
    .replace(/[*_`~]/g, "")
    .trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).filter(Boolean).length;
}

function calcRatingStats(ratings) {
  const values = Object.values(ratings || {}).filter(
    (v) => typeof v === "number" && v >= 1 && v <= 5
  );
  if (values.length === 0) {
    return { averageRating: 0, ratingCount: 0 };
  }
  const sum = values.reduce((acc, v) => acc + v, 0);
  return {
    averageRating: Math.round((sum / values.length) * 10) / 10,
    ratingCount: values.length,
  };
}

function sanitizeGenres(genres) {
  if (!Array.isArray(genres)) return ["Fantasy"];
  const valid = genres.filter((g) => typeof g === "string" && ALLOWED_GENRES.has(g));
  return valid.length > 0 ? Array.from(new Set(valid)) : ["Fantasy"];
}

function sanitizeStatus(status) {
  return typeof status === "string" && ALLOWED_STATUSES.has(status) ? status : "Ongoing";
}

function sanitizeGradient(gradient, fallbackIndex = 0) {
  if (typeof gradient === "string" && /^linear-gradient\([#a-zA-Z0-9\s,%.-]+\)$/.test(gradient.trim())) {
    return gradient.trim();
  }
  return DEFAULT_GRADIENTS[fallbackIndex % DEFAULT_GRADIENTS.length];
}

function getCallerUsername(req) {
  const fromHeader = req.headers["x-username"];
  const raw =
    (typeof req.body?.username === "string" && req.body.username) ||
    (typeof req.body?.author === "string" && req.body.author) ||
    (typeof fromHeader === "string" && fromHeader) ||
    (typeof req.query?.username === "string" && req.query.username) ||
    "";
  return raw.trim();
}

function mapUserRow(row) {
  if (!row) return null;
  return {
    username: row.username,
    chaptersCompleted: Number(row.chapters_completed || 0),
    completedChapterIds: Array.isArray(row.completed_chapter_ids) ? row.completed_chapter_ids : [],
    bookmarkedStoryIds: Array.isArray(row.bookmarked_story_ids) ? row.bookmarked_story_ids : [],
    lastReadByStory:
      row.last_read_by_story && typeof row.last_read_by_story === "object"
        ? row.last_read_by_story
        : {},
    createdAt: row.created_at,
  };
}

function mapCommentRow(row) {
  return {
    id: row.id,
    chapterId: row.chapter_id,
    username: row.username,
    content: row.content,
    createdAt: row.created_at,
  };
}

function mapChapterRow(row, commentsByChapter) {
  return {
    id: row.id,
    storyId: row.story_id,
    chapterNumber: Number(row.chapter_number),
    title: row.title,
    content: row.content,
    topAuthorNote: row.top_author_note || "",
    bottomAuthorNote: row.bottom_author_note || "",
    status: row.status,
    wordCount: Number(row.word_count || 0),
    views: Number(row.views || 0),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    comments: commentsByChapter.get(row.id) || [],
  };
}

function filterStoryForViewer(story, viewerUsername) {
  const isOwner =
    Boolean(viewerUsername) &&
    story.author.toLowerCase() === String(viewerUsername).toLowerCase();
  return {
    ...story,
    chapters: (story.chapters || [])
      .filter((ch) => isOwner || ch.status === "published")
      .sort((a, b) => a.chapterNumber - b.chapterNumber),
  };
}

async function dbFindUser(username) {
  const lower = String(username || "").trim().toLowerCase();
  if (!lower) return null;
  if (!hasSupabase) {
    return memoryStore.users.find((u) => u.username.toLowerCase() === lower) || null;
  }
  const { data, error } = await supabase
    .from("novel_users")
    .select("*")
    .eq("username_lower", lower)
    .maybeSingle();
  if (error) throw error;
  return mapUserRow(data);
}

async function dbHydrateStories(filterAuthor) {
  if (!hasSupabase) {
    const list = filterAuthor
      ? memoryStore.stories.filter(
          (s) => s.author.toLowerCase() === filterAuthor.toLowerCase()
        )
      : memoryStore.stories;
    return list.map((s) => ({
      ...s,
      chapters: (s.chapters || []).map((ch) => ({
        ...ch,
        comments: [...(ch.comments || [])],
      })),
    }));
  }

  let storyQuery = supabase
    .from("novel_stories")
    .select("*")
    .order("updated_at", { ascending: false });
  if (filterAuthor) {
    storyQuery = storyQuery.ilike("author", filterAuthor);
  }
  const { data: storyRows, error: storyErr } = await storyQuery;
  if (storyErr) throw storyErr;
  if (!storyRows || storyRows.length === 0) return [];

  const storyIds = storyRows.map((s) => s.id);
  const { data: chapterRows, error: chErr } = await supabase
    .from("novel_chapters")
    .select("*")
    .in("story_id", storyIds)
    .order("chapter_number", { ascending: true });
  if (chErr) throw chErr;

  const { data: commentRows, error: cmtErr } = await supabase
    .from("novel_comments")
    .select("*")
    .in("story_id", storyIds)
    .order("created_at", { ascending: true });
  if (cmtErr) throw cmtErr;

  const commentsByChapter = new Map();
  for (const row of commentRows || []) {
    const list = commentsByChapter.get(row.chapter_id) || [];
    list.push(mapCommentRow(row));
    commentsByChapter.set(row.chapter_id, list);
  }

  const chaptersByStory = new Map();
  for (const row of chapterRows || []) {
    const list = chaptersByStory.get(row.story_id) || [];
    list.push(mapChapterRow(row, commentsByChapter));
    chaptersByStory.set(row.story_id, list);
  }

  return storyRows.map((row) => ({
    id: row.id,
    title: row.title,
    author: row.author,
    genres: Array.isArray(row.genres) ? row.genres : ["Fantasy"],
    status: row.status,
    synopsis: row.synopsis,
    coverImage: row.cover_image || undefined,
    coverGradient: row.cover_gradient,
    views: Number(row.views || 0),
    ratings: row.ratings && typeof row.ratings === "object" ? row.ratings : {},
    averageRating: Number(row.average_rating || 0),
    ratingCount: Number(row.rating_count || 0),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    chapters: chaptersByStory.get(row.id) || [],
  }));
}

async function dbHydrateStoryById(storyId) {
  if (!hasSupabase) {
    const found = memoryStore.stories.find((s) => s.id === storyId);
    if (!found) return null;
    return {
      ...found,
      chapters: (found.chapters || []).map((ch) => ({
        ...ch,
        comments: [...(ch.comments || [])],
      })),
    };
  }

  const { data: row, error: storyErr } = await supabase
    .from("novel_stories")
    .select("*")
    .eq("id", storyId)
    .maybeSingle();
  if (storyErr) throw storyErr;
  if (!row) return null;

  const { data: chapterRows, error: chErr } = await supabase
    .from("novel_chapters")
    .select("*")
    .eq("story_id", storyId)
    .order("chapter_number", { ascending: true });
  if (chErr) throw chErr;

  const { data: commentRows, error: cmtErr } = await supabase
    .from("novel_comments")
    .select("*")
    .eq("story_id", storyId)
    .order("created_at", { ascending: true });
  if (cmtErr) throw cmtErr;

  const commentsByChapter = new Map();
  for (const cmt of commentRows || []) {
    const list = commentsByChapter.get(cmt.chapter_id) || [];
    list.push(mapCommentRow(cmt));
    commentsByChapter.set(cmt.chapter_id, list);
  }

  return {
    id: row.id,
    title: row.title,
    author: row.author,
    genres: Array.isArray(row.genres) ? row.genres : ["Fantasy"],
    status: row.status,
    synopsis: row.synopsis,
    coverImage: row.cover_image || undefined,
    coverGradient: row.cover_gradient,
    views: Number(row.views || 0),
    ratings: row.ratings && typeof row.ratings === "object" ? row.ratings : {},
    averageRating: Number(row.average_rating || 0),
    ratingCount: Number(row.rating_count || 0),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    chapters: (chapterRows || []).map((ch) => mapChapterRow(ch, commentsByChapter)),
  };
}

// 1. Register user (username-only, case-insensitive uniqueness)
app.post("/api/auth/register", async (req, res) => {
  try {
    const raw = req.body?.username;
    if (typeof raw !== "string") {
      return res.status(400).json({ message: "Please enter a username." });
    }
    const trimmed = raw.trim();
    if (!trimmed) {
      return res.status(400).json({ message: "Please enter a username." });
    }
    if (trimmed.length < 2 || trimmed.length > 24) {
      return res
        .status(400)
        .json({ message: "Username must be between 2 and 24 characters." });
    }

    const existing = await dbFindUser(trimmed);
    if (existing) {
      return res.status(409).json({
        message: "Username already taken. Please choose a different name.",
      });
    }

    const now = new Date().toISOString();
    const newUser = {
      username: trimmed,
      chaptersCompleted: 0,
      completedChapterIds: [],
      bookmarkedStoryIds: [],
      lastReadByStory: {},
      createdAt: now,
    };

    if (!hasSupabase) {
      memoryStore.users.push(newUser);
      return res.status(201).json(newUser);
    }

    const { data, error } = await supabase
      .from("novel_users")
      .insert({
        username: trimmed,
        username_lower: trimmed.toLowerCase(),
        chapters_completed: 0,
        completed_chapter_ids: [],
        bookmarked_story_ids: [],
        last_read_by_story: {},
        created_at: now,
      })
      .select()
      .single();
    if (error) {
      if (error.code === "23505") {
        return res.status(409).json({
          message: "Username already taken. Please choose a different name.",
        });
      }
      throw error;
    }

    return res.status(201).json(mapUserRow(data));
  } catch (err) {
    console.error("Register error:", err);
    return res.status(500).json({ message: "Unable to register user." });
  }
});

// 2. Login user (username-only)
app.post("/api/auth/login", async (req, res) => {
  try {
    const raw = req.body?.username;
    if (typeof raw !== "string" || !raw.trim()) {
      return res.status(400).json({ message: "Please enter your username." });
    }
    const found = await dbFindUser(raw.trim());
    if (!found) {
      return res.status(404).json({
        message: "Username not found. Please register to create a new account.",
      });
    }
    return res.json(found);
  } catch (err) {
    console.error("Login error:", err);
    return res.status(500).json({ message: "Unable to log in." });
  }
});

// 3. Get all stories (hides drafts unless viewer owns the story)
app.get("/api/stories", async (req, res) => {
  try {
    const viewerUsername = getCallerUsername(req);
    const stories = await dbHydrateStories();
    return res.json(stories.map((s) => filterStoryForViewer(s, viewerUsername)));
  } catch (err) {
    console.error("Fetch stories error:", err);
    return res.status(500).json({ message: "Failed to fetch stories." });
  }
});

// 4. Create story
app.post("/api/stories", async (req, res) => {
  try {
    const { title, author, genres, status, synopsis, coverGradient } = req.body || {};
    if (typeof title !== "string" || !title.trim()) {
      return res.status(400).json({ message: "Please enter a story title." });
    }
    if (typeof synopsis !== "string" || !synopsis.trim()) {
      return res.status(400).json({ message: "Please enter a short synopsis." });
    }
    if (typeof author !== "string" || !author.trim()) {
      return res.status(401).json({ message: "Author username is required." });
    }

    const user = await dbFindUser(author.trim());
    if (!user) {
      return res.status(401).json({ message: "Registered author account required." });
    }

    const now = new Date().toISOString();
    const id = makeId("story");
    const newStory = {
      id,
      title: title.trim().slice(0, 160),
      author: user.username,
      genres: sanitizeGenres(genres),
      status: sanitizeStatus(status),
      synopsis: synopsis.trim().slice(0, 2000),
      coverGradient: sanitizeGradient(coverGradient, memoryStore.stories.length),
      views: 0,
      ratings: {},
      averageRating: 0,
      ratingCount: 0,
      createdAt: now,
      updatedAt: now,
      chapters: [],
    };

    if (!hasSupabase) {
      memoryStore.stories.unshift(newStory);
      return res.status(201).json(newStory);
    }

    const { error } = await supabase.from("novel_stories").insert({
      id: newStory.id,
      title: newStory.title,
      author: newStory.author,
      genres: newStory.genres,
      status: newStory.status,
      synopsis: newStory.synopsis,
      cover_gradient: newStory.coverGradient,
      views: 0,
      ratings: {},
      average_rating: 0,
      rating_count: 0,
      created_at: now,
      updated_at: now,
    });
    if (error) throw error;

    return res.status(201).json(newStory);
  } catch (err) {
    console.error("Create story error:", err);
    return res.status(500).json({ message: "Failed to create story." });
  }
});

// 5. Update story metadata
app.patch("/api/stories/:storyId", async (req, res) => {
  try {
    const { storyId } = req.params;
    const caller = getCallerUsername(req);
    const story = await dbHydrateStoryById(storyId);
    if (!story) {
      return res.status(404).json({ message: "Story not found." });
    }
    if (!caller || story.author.toLowerCase() !== caller.toLowerCase()) {
      return res.status(403).json({ message: "You can only edit stories you authored." });
    }

    const updates = {};
    if (typeof req.body?.title === "string" && req.body.title.trim()) {
      updates.title = req.body.title.trim().slice(0, 160);
    }
    if (typeof req.body?.synopsis === "string" && req.body.synopsis.trim()) {
      updates.synopsis = req.body.synopsis.trim().slice(0, 2000);
    }
    if (req.body?.genres) {
      updates.genres = sanitizeGenres(req.body.genres);
    }
    if (req.body?.status) {
      updates.status = sanitizeStatus(req.body.status);
    }
    if (req.body?.coverGradient) {
      updates.coverGradient = sanitizeGradient(req.body.coverGradient);
    }
    const now = new Date().toISOString();

    if (!hasSupabase) {
      const idx = memoryStore.stories.findIndex((s) => s.id === storyId);
      memoryStore.stories[idx] = {
        ...memoryStore.stories[idx],
        ...updates,
        updatedAt: now,
      };
      return res.json(filterStoryForViewer(memoryStore.stories[idx], caller));
    }

    const dbUpdates = { updated_at: now };
    if (updates.title !== undefined) dbUpdates.title = updates.title;
    if (updates.synopsis !== undefined) dbUpdates.synopsis = updates.synopsis;
    if (updates.genres !== undefined) dbUpdates.genres = updates.genres;
    if (updates.status !== undefined) dbUpdates.status = updates.status;
    if (updates.coverGradient !== undefined) dbUpdates.cover_gradient = updates.coverGradient;

    const { error } = await supabase
      .from("novel_stories")
      .update(dbUpdates)
      .eq("id", storyId);
    if (error) throw error;

    const refreshed = await dbHydrateStoryById(storyId);
    return res.json(filterStoryForViewer(refreshed, caller));
  } catch (err) {
    console.error("Update story error:", err);
    return res.status(500).json({ message: "Failed to update story." });
  }
});

// 6. Delete story
app.delete("/api/stories/:storyId", async (req, res) => {
  try {
    const { storyId } = req.params;
    const caller = getCallerUsername(req);
    const story = await dbHydrateStoryById(storyId);
    if (!story) {
      return res.status(404).json({ message: "Story not found." });
    }
    if (!caller || story.author.toLowerCase() !== caller.toLowerCase()) {
      return res.status(403).json({ message: "You can only delete stories you authored." });
    }

    if (!hasSupabase) {
      memoryStore.stories = memoryStore.stories.filter((s) => s.id !== storyId);
      for (const u of memoryStore.users) {
        u.bookmarkedStoryIds = u.bookmarkedStoryIds.filter((id) => id !== storyId);
        if (u.lastReadByStory && u.lastReadByStory[storyId]) {
          delete u.lastReadByStory[storyId];
        }
      }
      return res.json({ success: true, storyId });
    }

    const { error } = await supabase.from("novel_stories").delete().eq("id", storyId);
    if (error) throw error;
    return res.json({ success: true, storyId });
  } catch (err) {
    console.error("Delete story error:", err);
    return res.status(500).json({ message: "Failed to delete story." });
  }
});

// Shared helper for draft & publish chapters
async function handleUpsertChapter(req, res, targetStatus) {
  try {
    const { storyId } = req.params;
    const caller = getCallerUsername(req);
    const story = await dbHydrateStoryById(storyId);
    if (!story) {
      return res.status(404).json({ message: "Story not found." });
    }
    if (!caller || story.author.toLowerCase() !== caller.toLowerCase()) {
      return res.status(403).json({ message: "You can only modify chapters you authored." });
    }

    const { chapterId, chapterNumber, title, content, topAuthorNote, bottomAuthorNote } =
      req.body || {};
    const safeTitle = typeof title === "string" ? title.trim().slice(0, 180) : "";
    const safeContent = typeof content === "string" ? content : "";
    const safeTopNote = typeof topAuthorNote === "string" ? topAuthorNote.trim().slice(0, 2000) : "";
    const safeBottomNote =
      typeof bottomAuthorNote === "string" ? bottomAuthorNote.trim().slice(0, 2000) : "";

    if (targetStatus === "published") {
      if (!safeTitle) {
        return res.status(400).json({ message: "Please enter a chapter title before publishing." });
      }
      if (!safeContent.trim()) {
        return res.status(400).json({ message: "Please write chapter content before publishing." });
      }
    } else if (!safeTitle && !safeContent.trim()) {
      return res
        .status(400)
        .json({ message: "Add a chapter title or some prose before saving a draft." });
    }

    const parsedNum = Number(chapterNumber);
    const hasValidExplicitNum = Number.isInteger(parsedNum) && parsedNum >= 1 && parsedNum <= 99999;
    const now = new Date().toISOString();
    const wordCount = countWordsSimple(safeContent);

    if (!hasSupabase) {
      const sIdx = memoryStore.stories.findIndex((s) => s.id === storyId);
      const memStory = memoryStore.stories[sIdx];
      let savedChapter = null;

      if (chapterId) {
        const cIdx = memStory.chapters.findIndex((c) => c.id === chapterId);
        if (cIdx !== -1) {
          const existing = memStory.chapters[cIdx];
          memStory.chapters[cIdx] = {
            ...existing,
            chapterNumber: hasValidExplicitNum ? parsedNum : existing.chapterNumber,
            title:
              safeTitle ||
              (targetStatus === "draft" ? `Chapter ${existing.chapterNumber} Draft` : existing.title),
            content: safeContent,
            topAuthorNote: safeTopNote,
            bottomAuthorNote: safeBottomNote,
            status: targetStatus,
            wordCount,
            updatedAt: now,
          };
          savedChapter = memStory.chapters[cIdx];
        }
      }

      if (!savedChapter) {
        const maxNum = memStory.chapters.reduce((m, c) => Math.max(m, c.chapterNumber), 0);
        const nextNum = hasValidExplicitNum ? parsedNum : maxNum + 1;
        savedChapter = {
          id: makeId("ch"),
          storyId,
          chapterNumber: nextNum,
          title: safeTitle || `Chapter ${nextNum} Draft`,
          content: safeContent,
          topAuthorNote: safeTopNote,
          bottomAuthorNote: safeBottomNote,
          status: targetStatus,
          wordCount,
          views: 0,
          createdAt: now,
          updatedAt: now,
          comments: [],
        };
        memStory.chapters.push(savedChapter);
      }

      if (targetStatus === "published") {
        memStory.updatedAt = now;
      }

      return res.json({
        story: filterStoryForViewer(memStory, caller),
        chapter: savedChapter,
      });
    }

    let targetChapterId = typeof chapterId === "string" && chapterId ? chapterId : null;
    const existingChapter = targetChapterId
      ? story.chapters.find((c) => c.id === targetChapterId)
      : null;

    if (existingChapter) {
      const nextNum = hasValidExplicitNum ? parsedNum : existingChapter.chapterNumber;
      const finalTitle = safeTitle || `Chapter ${nextNum} Draft`;
      const { error } = await supabase
        .from("novel_chapters")
        .update({
          chapter_number: nextNum,
          title: finalTitle,
          content: safeContent,
          top_author_note: safeTopNote,
          bottom_author_note: safeBottomNote,
          status: targetStatus,
          word_count: wordCount,
          updated_at: now,
        })
        .eq("id", existingChapter.id)
        .eq("story_id", storyId);
      if (error) throw error;
      targetChapterId = existingChapter.id;
    } else {
      const maxNum = story.chapters.reduce((m, c) => Math.max(m, c.chapterNumber), 0);
      const nextNum = hasValidExplicitNum ? parsedNum : maxNum + 1;
      targetChapterId = makeId("ch");
      const finalTitle = safeTitle || `Chapter ${nextNum} Draft`;
      const { error } = await supabase.from("novel_chapters").insert({
        id: targetChapterId,
        story_id: storyId,
        chapter_number: nextNum,
        title: finalTitle,
        content: safeContent,
        top_author_note: safeTopNote,
        bottom_author_note: safeBottomNote,
        status: targetStatus,
        word_count: wordCount,
        views: 0,
        created_at: now,
        updated_at: now,
      });
      if (error) throw error;
    }

    if (targetStatus === "published") {
      const { error: storyUpdateErr } = await supabase
        .from("novel_stories")
        .update({ updated_at: now })
        .eq("id", storyId);
      if (storyUpdateErr) throw storyUpdateErr;
    }

    const updatedStory = await dbHydrateStoryById(storyId);
    const filteredStory = filterStoryForViewer(updatedStory, caller);
    const chapter = filteredStory.chapters.find((c) => c.id === targetChapterId);
    return res.json({ story: filteredStory, chapter });
  } catch (err) {
    console.error("Upsert chapter error:", err);
    return res.status(500).json({ message: "Failed to save chapter." });
  }
}

// 7. Save Draft
app.post("/api/stories/:storyId/chapters/draft", (req, res) =>
  handleUpsertChapter(req, res, "draft")
);

// 8. Publish Chapter
app.post("/api/stories/:storyId/chapters/publish", (req, res) =>
  handleUpsertChapter(req, res, "published")
);

// 9. Delete Chapter or Draft
app.delete("/api/stories/:storyId/chapters/:chapterId", async (req, res) => {
  try {
    const { storyId, chapterId } = req.params;
    const caller = getCallerUsername(req);
    const story = await dbHydrateStoryById(storyId);
    if (!story) {
      return res.status(404).json({ message: "Story not found." });
    }
    if (!caller || story.author.toLowerCase() !== caller.toLowerCase()) {
      return res.status(403).json({ message: "You can only delete chapters you authored." });
    }
    const chapterExists = story.chapters.some((c) => c.id === chapterId);
    if (!chapterExists) {
      return res.status(404).json({ message: "Chapter not found." });
    }

    if (!hasSupabase) {
      const sIdx = memoryStore.stories.findIndex((s) => s.id === storyId);
      memoryStore.stories[sIdx].chapters = memoryStore.stories[sIdx].chapters.filter(
        (c) => c.id !== chapterId
      );
      return res.json({
        story: filterStoryForViewer(memoryStore.stories[sIdx], caller),
        deletedChapterId: chapterId,
      });
    }

    const { error } = await supabase
      .from("novel_chapters")
      .delete()
      .eq("id", chapterId)
      .eq("story_id", storyId);
    if (error) throw error;

    const refreshed = await dbHydrateStoryById(storyId);
    return res.json({
      story: filterStoryForViewer(refreshed, caller),
      deletedChapterId: chapterId,
    });
  } catch (err) {
    console.error("Delete chapter error:", err);
    return res.status(500).json({ message: "Failed to delete chapter." });
  }
});

// 10. Mark chapter complete
app.post("/api/users/:username/progress", async (req, res) => {
  try {
    const username = decodeURIComponent(req.params.username || "").trim();
    const { storyId, chapterId } = req.body || {};
    if (typeof storyId !== "string" || typeof chapterId !== "string") {
      return res.status(400).json({ message: "storyId and chapterId are required." });
    }

    const user = await dbFindUser(username);
    if (!user) {
      return res.status(404).json({ message: "User not found." });
    }

    const key = `${storyId}:${chapterId}`;
    const completedSet = new Set(user.completedChapterIds);
    completedSet.add(key);
    const updatedCompleted = Array.from(completedSet);
    const updatedLastRead = {
      ...(user.lastReadByStory || {}),
      [storyId]: chapterId,
    };

    if (!hasSupabase) {
      const idx = memoryStore.users.findIndex(
        (u) => u.username.toLowerCase() === username.toLowerCase()
      );
      memoryStore.users[idx] = {
        ...user,
        completedChapterIds: updatedCompleted,
        chaptersCompleted: updatedCompleted.length,
        lastReadByStory: updatedLastRead,
      };
      return res.json(memoryStore.users[idx]);
    }

    const { data, error } = await supabase
      .from("novel_users")
      .update({
        completed_chapter_ids: updatedCompleted,
        chapters_completed: updatedCompleted.length,
        last_read_by_story: updatedLastRead,
      })
      .eq("username_lower", username.toLowerCase())
      .select()
      .single();
    if (error) throw error;

    return res.json(mapUserRow(data));
  } catch (err) {
    console.error("Mark progress error:", err);
    return res.status(500).json({ message: "Failed to update reading progress." });
  }
});

// 11. Record chapter view & last-read position
app.post("/api/stories/:storyId/chapters/:chapterId/view", async (req, res) => {
  try {
    const { storyId, chapterId } = req.params;
    const username = typeof req.body?.username === "string" ? req.body.username.trim() : "";

    if (!hasSupabase) {
      const sIdx = memoryStore.stories.findIndex((s) => s.id === storyId);
      if (sIdx !== -1) {
        memoryStore.stories[sIdx].views = (memoryStore.stories[sIdx].views || 0) + 1;
        const cIdx = memoryStore.stories[sIdx].chapters.findIndex((c) => c.id === chapterId);
        if (cIdx !== -1) {
          memoryStore.stories[sIdx].chapters[cIdx].views =
            (memoryStore.stories[sIdx].chapters[cIdx].views || 0) + 1;
        }
      }
      let updatedUser = null;
      if (username) {
        const uIdx = memoryStore.users.findIndex(
          (u) => u.username.toLowerCase() === username.toLowerCase()
        );
        if (uIdx !== -1) {
          memoryStore.users[uIdx].lastReadByStory = {
            ...(memoryStore.users[uIdx].lastReadByStory || {}),
            [storyId]: chapterId,
          };
          updatedUser = memoryStore.users[uIdx];
        }
      }
      return res.json({
        stories: memoryStore.stories.map((s) => filterStoryForViewer(s, username)),
        user: updatedUser,
      });
    }

    const story = await dbHydrateStoryById(storyId);
    if (story) {
      await supabase
        .from("novel_stories")
        .update({ views: (story.views || 0) + 1 })
        .eq("id", storyId);
      const ch = story.chapters.find((c) => c.id === chapterId);
      if (ch) {
        await supabase
          .from("novel_chapters")
          .update({ views: (ch.views || 0) + 1 })
          .eq("id", chapterId);
      }
    }

    let updatedUser = null;
    if (username) {
      const user = await dbFindUser(username);
      if (user) {
        const nextLastRead = { ...(user.lastReadByStory || {}), [storyId]: chapterId };
        const { data } = await supabase
          .from("novel_users")
          .update({ last_read_by_story: nextLastRead })
          .eq("username_lower", username.toLowerCase())
          .select()
          .single();
        updatedUser = mapUserRow(data);
      }
    }

    const stories = await dbHydrateStories();
    return res.json({
      stories: stories.map((s) => filterStoryForViewer(s, username)),
      user: updatedUser,
    });
  } catch (err) {
    console.error("Record view error:", err);
    return res.status(500).json({ message: "Failed to record chapter view." });
  }
});

// 12. Toggle bookmark
app.post("/api/users/:username/bookmarks", async (req, res) => {
  try {
    const username = decodeURIComponent(req.params.username || "").trim();
    const { storyId } = req.body || {};
    if (typeof storyId !== "string" || !storyId) {
      return res.status(400).json({ message: "storyId is required." });
    }

    const user = await dbFindUser(username);
    if (!user) {
      return res.status(404).json({ message: "User not found." });
    }

    const exists = user.bookmarkedStoryIds.includes(storyId);
    const nextBookmarks = exists
      ? user.bookmarkedStoryIds.filter((id) => id !== storyId)
      : [...user.bookmarkedStoryIds, storyId];

    if (!hasSupabase) {
      const idx = memoryStore.users.findIndex(
        (u) => u.username.toLowerCase() === username.toLowerCase()
      );
      memoryStore.users[idx] = { ...user, bookmarkedStoryIds: nextBookmarks };
      return res.json(memoryStore.users[idx]);
    }

    const { data, error } = await supabase
      .from("novel_users")
      .update({ bookmarked_story_ids: nextBookmarks })
      .eq("username_lower", username.toLowerCase())
      .select()
      .single();
    if (error) throw error;

    return res.json(mapUserRow(data));
  } catch (err) {
    console.error("Toggle bookmark error:", err);
    return res.status(500).json({ message: "Failed to toggle bookmark." });
  }
});

// 13. Rate story
app.post("/api/stories/:storyId/rate", async (req, res) => {
  try {
    const { storyId } = req.params;
    const username = typeof req.body?.username === "string" ? req.body.username.trim() : "";
    const rating = Number(req.body?.rating);

    if (!username) {
      return res.status(401).json({ message: "Username is required to rate stories." });
    }
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      return res.status(400).json({ message: "Rating must be an integer between 1 and 5." });
    }

    const story = await dbHydrateStoryById(storyId);
    if (!story) {
      return res.status(404).json({ message: "Story not found." });
    }

    const ratings = { ...(story.ratings || {}), [username]: rating };
    const stats = calcRatingStats(ratings);

    if (!hasSupabase) {
      const idx = memoryStore.stories.findIndex((s) => s.id === storyId);
      memoryStore.stories[idx] = {
        ...memoryStore.stories[idx],
        ratings,
        averageRating: stats.averageRating,
        ratingCount: stats.ratingCount,
      };
      return res.json(filterStoryForViewer(memoryStore.stories[idx], username));
    }

    const { error } = await supabase
      .from("novel_stories")
      .update({
        ratings,
        average_rating: stats.averageRating,
        rating_count: stats.ratingCount,
      })
      .eq("id", storyId);
    if (error) throw error;

    const refreshed = await dbHydrateStoryById(storyId);
    return res.json(filterStoryForViewer(refreshed, username));
  } catch (err) {
    console.error("Rate story error:", err);
    return res.status(500).json({ message: "Failed to submit rating." });
  }
});

// 14. Add chapter comment
app.post("/api/stories/:storyId/chapters/:chapterId/comments", async (req, res) => {
  try {
    const { storyId, chapterId } = req.params;
    const username = typeof req.body?.username === "string" ? req.body.username.trim() : "";
    const content = typeof req.body?.content === "string" ? req.body.content.trim() : "";

    if (!username) {
      return res.status(401).json({ message: "Username is required to post a comment." });
    }
    if (!content) {
      return res.status(400).json({ message: "Comment cannot be empty." });
    }

    const story = await dbHydrateStoryById(storyId);
    if (!story) {
      return res.status(404).json({ message: "Story not found." });
    }
    const chapter = story.chapters.find((c) => c.id === chapterId);
    if (!chapter) {
      return res.status(404).json({ message: "Chapter not found." });
    }

    const newComment = {
      id: makeId("cmt"),
      chapterId,
      username,
      content: content.slice(0, 2000),
      createdAt: new Date().toISOString(),
    };

    if (!hasSupabase) {
      const sIdx = memoryStore.stories.findIndex((s) => s.id === storyId);
      const cIdx = memoryStore.stories[sIdx].chapters.findIndex((c) => c.id === chapterId);
      memoryStore.stories[sIdx].chapters[cIdx].comments = [
        ...(memoryStore.stories[sIdx].chapters[cIdx].comments || []),
        newComment,
      ];
      return res.status(201).json({
        story: filterStoryForViewer(memoryStore.stories[sIdx], username),
        comment: newComment,
      });
    }

    const { error } = await supabase.from("novel_comments").insert({
      id: newComment.id,
      story_id: storyId,
      chapter_id: chapterId,
      username: newComment.username,
      content: newComment.content,
      created_at: newComment.createdAt,
    });
    if (error) throw error;

    const refreshed = await dbHydrateStoryById(storyId);
    return res.status(201).json({
      story: filterStoryForViewer(refreshed, username),
      comment: newComment,
    });
  } catch (err) {
    console.error("Add comment error:", err);
    return res.status(500).json({ message: "Failed to post comment." });
  }
});

// 15. Delete chapter comment
app.delete(
  "/api/stories/:storyId/chapters/:chapterId/comments/:commentId",
  async (req, res) => {
    try {
      const { storyId, chapterId, commentId } = req.params;
      const caller = getCallerUsername(req);
      const story = await dbHydrateStoryById(storyId);
      if (!story) {
        return res.status(404).json({ message: "Story not found." });
      }
      const chapter = story.chapters.find((c) => c.id === chapterId);
      if (!chapter) {
        return res.status(404).json({ message: "Chapter not found." });
      }
      const comment = (chapter.comments || []).find((c) => c.id === commentId);
      if (!comment) {
        return res.status(404).json({ message: "Comment not found." });
      }

      const canDelete =
        Boolean(caller) &&
        (comment.username.toLowerCase() === caller.toLowerCase() ||
          story.author.toLowerCase() === caller.toLowerCase());
      if (!canDelete) {
        return res.status(403).json({ message: "You can only delete your own comments." });
      }

      if (!hasSupabase) {
        const sIdx = memoryStore.stories.findIndex((s) => s.id === storyId);
        const cIdx = memoryStore.stories[sIdx].chapters.findIndex((c) => c.id === chapterId);
        memoryStore.stories[sIdx].chapters[cIdx].comments = memoryStore.stories[
          sIdx
        ].chapters[cIdx].comments.filter((c) => c.id !== commentId);
        return res.json({
          story: filterStoryForViewer(memoryStore.stories[sIdx], caller),
          deletedCommentId: commentId,
        });
      }

      const { error } = await supabase
        .from("novel_comments")
        .delete()
        .eq("id", commentId)
        .eq("chapter_id", chapterId);
      if (error) throw error;

      const refreshed = await dbHydrateStoryById(storyId);
      return res.json({
        story: filterStoryForViewer(refreshed, caller),
        deletedCommentId: commentId,
      });
    } catch (err) {
      console.error("Delete comment error:", err);
      return res.status(500).json({ message: "Failed to delete comment." });
    }
  }
);

// 16. Author Profile & Shelf
app.get("/api/authors/:username", async (req, res) => {
  try {
    const usernameParam = decodeURIComponent(req.params.username || "").trim();
    if (!usernameParam) {
      return res.status(400).json({ message: "Author username is required." });
    }

    const user = await dbFindUser(usernameParam);
    const authorStoriesRaw = await dbHydrateStories(usernameParam);
    // Only show published chapters publicly on author shelf
    const publicStories = authorStoriesRaw.map((s) => filterStoryForViewer(s, ""));

    if (!user && publicStories.length === 0) {
      return res.status(404).json({ message: "Author not found." });
    }

    const totalPublishedChapters = publicStories.reduce(
      (sum, s) => sum + s.chapters.length,
      0
    );
    const totalViews = publicStories.reduce((sum, s) => sum + (s.views || 0), 0);

    return res.json({
      username: user ? user.username : publicStories[0].author,
      createdAt: user ? user.createdAt : publicStories[0].createdAt,
      totalStories: publicStories.length,
      totalPublishedChapters,
      totalViews,
      stories: publicStories,
    });
  } catch (err) {
    console.error("Author profile error:", err);
    return res.status(500).json({ message: "Failed to load author profile." });
  }
});

// 17. Supabase Keep-Alive endpoint for Vercel cron
app.get("/api/keep-alive", async (_req, res) => {
  try {
    if (hasSupabase) {
      const { error } = await supabase.from("novel_stories").select("id").limit(1);
      if (error) throw error;
    }
    return res.json({
      ok: true,
      database: hasSupabase ? "supabase" : "memory",
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    console.error("Keep-alive error:", err);
    return res.status(500).json({ ok: false, message: "Database ping failed." });
  }
});

export default app;
