import type {
  Chapter,
  ChapterComment,
  CommentSort,
  Genre,
  SortOption,
  StatusFilter,
  Story,
  UserProfile,
} from '../types/webnovel';

export interface InlineToken {
  type: 'text' | 'bold' | 'italic';
  value: string;
}

export type ParagraphBlock =
  | { type: 'scene_break' }
  | { type: 'paragraph'; tokens: InlineToken[] };

export function countWords(text: string): number {
  const cleaned = text
    .replace(/\*\s*\*\s*\*/g, ' ')
    .replace(/[*_`~]/g, '')
    .trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).filter(Boolean).length;
}

export function estimateReadTimeMinutes(wordCount: number): number {
  if (!Number.isFinite(wordCount) || wordCount <= 0) return 1;
  return Math.max(1, Math.ceil(wordCount / 200));
}

export function formatTimeHHMM(date: Date = new Date()): string {
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${hours}:${minutes}`;
}

export function formatCompactNumber(num: number): string {
  if (num >= 1_000_000) {
    return `${(num / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  }
  if (num >= 1_000) {
    return `${(num / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
  }
  return String(num);
}

export function formatRelativeDate(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function getPublishedChapters(story: Story): Chapter[] {
  return [...story.chapters]
    .filter((ch) => ch.status === 'published')
    .sort((a, b) => a.chapterNumber - b.chapterNumber);
}

export function getNextUnreadChapter(story: Story, user: UserProfile | null): Chapter | null {
  const published = getPublishedChapters(story);
  if (published.length === 0) return null;
  if (!user) return published[0];

  const completedSet = new Set(user.completedChapterIds);
  const firstUnread = published.find((ch) => !completedSet.has(`${story.id}:${ch.id}`));
  if (firstUnread) return firstUnread;

  const lastReadId = user.lastReadByStory[story.id];
  if (lastReadId) {
    const found = published.find((ch) => ch.id === lastReadId);
    if (found) return found;
  }

  return published[0];
}

export function filterAndSortStories(
  stories: Story[],
  searchQuery: string,
  selectedGenre: Genre | 'All',
  sortBy: SortOption,
  selectedStatus: StatusFilter = 'All'
): Story[] {
  const query = searchQuery.trim().toLowerCase();

  const filtered = stories.filter((story) => {
    const matchesGenre =
      selectedGenre === 'All' || story.genres.includes(selectedGenre);
    const matchesStatus =
      selectedStatus === 'All' || story.status === selectedStatus;
    const matchesQuery =
      !query ||
      story.title.toLowerCase().includes(query) ||
      story.author.toLowerCase().includes(query) ||
      story.synopsis.toLowerCase().includes(query);
    return matchesGenre && matchesStatus && matchesQuery;
  });

  return [...filtered].sort((a, b) => {
    if (sortBy === 'most_read') {
      return b.views - a.views;
    }
    if (sortBy === 'top_rated') {
      if (b.averageRating !== a.averageRating) {
        return b.averageRating - a.averageRating;
      }
      return b.ratingCount - a.ratingCount;
    }
    return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
  });
}

export function sortComments(
  comments: ChapterComment[],
  order: CommentSort
): ChapterComment[] {
  return [...comments].sort((a, b) => {
    const timeA = new Date(a.createdAt).getTime();
    const timeB = new Date(b.createdAt).getTime();
    return order === 'newest' ? timeB - timeA : timeA - timeB;
  });
}

/**
 * Safely parses chapter prose with **bold**, *italic*, and * * * scene breaks
 * into structured tokens without ever injecting raw HTML.
 */
export function parseChapterProse(content: string): ParagraphBlock[] {
  const rawParagraphs = content.split(/\n\s*\n/);
  const blocks: ParagraphBlock[] = [];

  for (const raw of rawParagraphs) {
    const trimmed = raw.trim();
    if (!trimmed) continue;

    if (/^\*\s*\*\s*\*$/.test(trimmed) || /^---+$/.test(trimmed)) {
      blocks.push({ type: 'scene_break' });
      continue;
    }

    const lines = trimmed.split('\n');
    let buffer: string[] = [];

    const flushBuffer = () => {
      if (buffer.length > 0) {
        const joined = buffer.join(' ');
        blocks.push({ type: 'paragraph', tokens: tokenizeInlineFormatting(joined) });
        buffer = [];
      }
    };

    for (const line of lines) {
      const lineTrimmed = line.trim();
      if (/^\*\s*\*\s*\*$/.test(lineTrimmed) || /^---+$/.test(lineTrimmed)) {
        flushBuffer();
        blocks.push({ type: 'scene_break' });
      } else if (lineTrimmed) {
        buffer.push(lineTrimmed);
      }
    }
    flushBuffer();
  }

  return blocks;
}

export function tokenizeInlineFormatting(text: string): InlineToken[] {
  const tokens: InlineToken[] = [];
  const pattern = /(\*\*[^*]+\*\*|\*[^*]+\*)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      tokens.push({ type: 'text', value: text.slice(lastIndex, match.index) });
    }
    const matched = match[0];
    if (matched.startsWith('**') && matched.endsWith('**')) {
      tokens.push({ type: 'bold', value: matched.slice(2, -2) });
    } else if (matched.startsWith('*') && matched.endsWith('*')) {
      tokens.push({ type: 'italic', value: matched.slice(1, -1) });
    }
    lastIndex = pattern.lastIndex;
  }

  if (lastIndex < text.length) {
    tokens.push({ type: 'text', value: text.slice(lastIndex) });
  }

  return tokens.length > 0 ? tokens : [{ type: 'text', value: text }];
}

export function calculateAverageRating(ratings: Record<string, number>): {
  averageRating: number;
  ratingCount: number;
} {
  const values = Object.values(ratings).filter((v) => v >= 1 && v <= 5);
  if (values.length === 0) {
    return { averageRating: 0, ratingCount: 0 };
  }
  const sum = values.reduce((acc, val) => acc + val, 0);
  return {
    averageRating: Math.round((sum / values.length) * 10) / 10,
    ratingCount: values.length,
  };
}
