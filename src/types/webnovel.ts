export type Genre = 'Fantasy' | 'Sci-Fi' | 'Romance' | 'Action' | 'Mystery';

export type StoryStatus = 'Ongoing' | 'Completed';

export type StatusFilter = StoryStatus | 'All';

export type ChapterStatus = 'published' | 'draft';

export type SortOption = 'latest' | 'most_read' | 'top_rated';

export type CommentSort = 'newest' | 'oldest';

export type ReaderFontFamily = 'serif' | 'sans' | 'mono';

export type ReaderTheme = 'light' | 'sepia' | 'dark';

export interface ChapterComment {
  id: string;
  chapterId: string;
  username: string;
  content: string;
  createdAt: string;
}

export interface Chapter {
  id: string;
  storyId: string;
  chapterNumber: number;
  title: string;
  content: string;
  topAuthorNote?: string;
  bottomAuthorNote?: string;
  status: ChapterStatus;
  wordCount: number;
  views: number;
  createdAt: string;
  updatedAt: string;
  comments: ChapterComment[];
}

export interface Story {
  id: string;
  title: string;
  author: string;
  genres: Genre[];
  status: StoryStatus;
  synopsis: string;
  coverImage?: string;
  coverGradient: string;
  views: number;
  ratings: Record<string, number>; // username -> 1..5
  averageRating: number;
  ratingCount: number;
  updatedAt: string;
  createdAt: string;
  chapters: Chapter[];
}

export interface UserProfile {
  username: string;
  chaptersCompleted: number;
  completedChapterIds: string[]; // `${storyId}:${chapterId}`
  bookmarkedStoryIds: string[];
  lastReadByStory: Record<string, string>; // storyId -> chapterId
  createdAt: string;
}

export interface AuthorProfileData {
  username: string;
  createdAt: string;
  totalStories: number;
  totalPublishedChapters: number;
  totalViews: number;
  stories: Story[];
}

export interface ReaderSettings {
  fontFamily: ReaderFontFamily;
  fontSize: number; // 14 to 24
  lineHeight: number; // 1.4 to 2.2
  theme: ReaderTheme;
}

export interface AuthModalState {
  isOpen: boolean;
  initialTab: 'login' | 'register';
  contextMessage?: string;
  redirectAfterAuth?: 'studio';
}
