import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateAverageRating,
  countWords,
  estimateReadTimeMinutes,
  filterAndSortStories,
  getNextUnreadChapter,
  parseChapterProse,
  sortComments,
} from './storyLogic';
import type { ChapterComment, Story, UserProfile } from '../types/webnovel';

const mockStories: Story[] = [
  {
    id: 's1',
    title: 'The Glass Spire',
    author: 'Bhargav',
    genres: ['Fantasy'],
    status: 'Ongoing',
    synopsis: 'A tower of starlight.',
    coverGradient: 'linear-gradient(#000, #111)',
    views: 500,
    ratings: { a: 5, b: 4 },
    averageRating: 4.5,
    ratingCount: 2,
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-05T00:00:00Z',
    chapters: [
      {
        id: 'c1',
        storyId: 's1',
        chapterNumber: 1,
        title: 'Ch 1',
        content: 'Hello world',
        status: 'published',
        wordCount: 2,
        views: 100,
        createdAt: '2026-01-01T00:00:00Z',
        updatedAt: '2026-01-01T00:00:00Z',
        comments: [],
      },
      {
        id: 'c2',
        storyId: 's1',
        chapterNumber: 2,
        title: 'Ch 2',
        content: 'Next part',
        status: 'published',
        wordCount: 2,
        views: 50,
        createdAt: '2026-01-02T00:00:00Z',
        updatedAt: '2026-01-02T00:00:00Z',
        comments: [],
      },
      {
        id: 'c3',
        storyId: 's1',
        chapterNumber: 3,
        title: 'Secret Draft',
        content: 'Draft only',
        status: 'draft',
        wordCount: 2,
        views: 0,
        createdAt: '2026-01-03T00:00:00Z',
        updatedAt: '2026-01-03T00:00:00Z',
        comments: [],
      },
    ],
  },
  {
    id: 's2',
    title: 'Orbital Drift',
    author: 'Mira',
    genres: ['Sci-Fi'],
    status: 'Completed',
    synopsis: 'Stations above Mars.',
    coverGradient: 'linear-gradient(#222, #333)',
    views: 1200,
    ratings: { a: 5 },
    averageRating: 5,
    ratingCount: 1,
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-02T00:00:00Z',
    chapters: [],
  },
];

test('countWords ignores formatting markers and scene breaks', () => {
  assert.equal(countWords('Hello **brave** *new* world\n\n* * *\n\nEnd.'), 5);
  assert.equal(countWords('   '), 0);
});

test('estimateReadTimeMinutes calculates read time at 200 wpm with 1 min minimum', () => {
  assert.equal(estimateReadTimeMinutes(0), 1);
  assert.equal(estimateReadTimeMinutes(150), 1);
  assert.equal(estimateReadTimeMinutes(400), 2);
  assert.equal(estimateReadTimeMinutes(401), 3);
});

test('filterAndSortStories filters by search/genre/status and sorts accurately', () => {
  const sciFi = filterAndSortStories(mockStories, '', 'Sci-Fi', 'latest');
  assert.equal(sciFi.length, 1);
  assert.equal(sciFi[0].id, 's2');

  const ongoing = filterAndSortStories(mockStories, '', 'All', 'latest', 'Ongoing');
  assert.equal(ongoing.length, 1);
  assert.equal(ongoing[0].id, 's1');

  const completed = filterAndSortStories(mockStories, '', 'All', 'latest', 'Completed');
  assert.equal(completed.length, 1);
  assert.equal(completed[0].id, 's2');

  const byAuthor = filterAndSortStories(mockStories, 'bhargav', 'All', 'latest');
  assert.equal(byAuthor.length, 1);
  assert.equal(byAuthor[0].id, 's1');

  const mostRead = filterAndSortStories(mockStories, '', 'All', 'most_read');
  assert.equal(mostRead[0].id, 's2');

  const topRated = filterAndSortStories(mockStories, '', 'All', 'top_rated');
  assert.equal(topRated[0].id, 's2');
});

test('getNextUnreadChapter skips completed and ignores drafts', () => {
  const user: UserProfile = {
    username: 'Tester',
    chaptersCompleted: 1,
    completedChapterIds: ['s1:c1'],
    bookmarkedStoryIds: [],
    lastReadByStory: {},
    createdAt: '2026-01-01T00:00:00Z',
  };
  const next = getNextUnreadChapter(mockStories[0], user);
  assert.equal(next?.id, 'c2');

  const guestFirst = getNextUnreadChapter(mockStories[0], null);
  assert.equal(guestFirst?.id, 'c1');
});

test('parseChapterProse tokenizes bold, italic, and scene breaks safely', () => {
  const blocks = parseChapterProse('Start **bold** and *italic*.\n\n* * *\n\nFinal line.');
  assert.equal(blocks.length, 3);
  assert.equal(blocks[0].type, 'paragraph');
  if (blocks[0].type === 'paragraph') {
    assert.deepEqual(
      blocks[0].tokens.map((t) => [t.type, t.value]),
      [
        ['text', 'Start '],
        ['bold', 'bold'],
        ['text', ' and '],
        ['italic', 'italic'],
        ['text', '.'],
      ]
    );
  }
  assert.equal(blocks[1].type, 'scene_break');
  assert.equal(blocks[2].type, 'paragraph');
});

test('sortComments orders newest or oldest accurately', () => {
  const sample: ChapterComment[] = [
    { id: '1', chapterId: 'c1', username: 'A', content: 'First', createdAt: '2026-01-01T10:00:00Z' },
    { id: '2', chapterId: 'c1', username: 'B', content: 'Second', createdAt: '2026-01-02T10:00:00Z' },
  ];
  assert.equal(sortComments(sample, 'newest')[0].id, '2');
  assert.equal(sortComments(sample, 'oldest')[0].id, '1');
});

test('calculateAverageRating computes rounded rating and count', () => {
  assert.deepEqual(calculateAverageRating({ u1: 5, u2: 4, u3: 5 }), {
    averageRating: 4.7,
    ratingCount: 3,
  });
  assert.deepEqual(calculateAverageRating({}), {
    averageRating: 0,
    ratingCount: 0,
  });
});
