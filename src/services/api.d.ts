import type {
  Chapter,
  ChapterComment,
  Genre,
  ReaderSettings,
  Story,
  StoryStatus,
  UserProfile,
} from '../types/webnovel';

export declare const API_BASE_URL: string;
export declare const SUPABASE_URL: string;
export declare const SUPABASE_ANON_KEY: string;
export declare const COVER_GRADIENTS: string[];

export declare function getCurrentSessionUser(): UserProfile | null;
export declare function logoutUser(): { success: boolean };
export declare function getReaderSettings(): ReaderSettings;
export declare function saveReaderSettings(settings: ReaderSettings): ReaderSettings;

export declare function registerUser(usernameInput: string): Promise<UserProfile>;
export declare function loginUser(usernameInput: string): Promise<UserProfile>;
export declare function getStories(): Promise<Story[]>;

export declare function createStory(payload: {
  title: string;
  author: string;
  genres: Genre[];
  status: StoryStatus;
  synopsis: string;
  coverGradient?: string;
}): Promise<Story>;

export declare function updateStory(
  storyId: string,
  updates: Partial<Pick<Story, 'title' | 'genres' | 'status' | 'synopsis' | 'coverGradient'>>
): Promise<Story>;

export declare function saveDraft(payload: {
  storyId: string;
  chapterId?: string;
  title: string;
  content: string;
  topAuthorNote?: string;
  bottomAuthorNote?: string;
}): Promise<{ story: Story; chapter: Chapter }>;

export declare function publishChapter(payload: {
  storyId: string;
  chapterId?: string;
  title: string;
  content: string;
  topAuthorNote?: string;
  bottomAuthorNote?: string;
}): Promise<{ story: Story; chapter: Chapter }>;

export declare function markChapterComplete(payload: {
  username: string;
  storyId: string;
  chapterId: string;
}): Promise<UserProfile>;

export declare function recordChapterRead(payload: {
  username?: string;
  storyId: string;
  chapterId: string;
}): Promise<{ stories: Story[]; user: UserProfile | null }>;

export declare function toggleBookmark(payload: {
  username: string;
  storyId: string;
}): Promise<UserProfile>;

export declare function rateStory(payload: {
  username: string;
  storyId: string;
  rating: number;
}): Promise<Story>;

export declare function addComment(payload: {
  storyId: string;
  chapterId: string;
  username: string;
  content: string;
}): Promise<{ story: Story; comment: ChapterComment }>;
