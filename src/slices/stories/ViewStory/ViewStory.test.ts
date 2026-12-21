import type { ReadEvent } from '@event-driven-io/emmett';
import type { SQLiteReadEventMetadata } from '@event-driven-io/emmett-sqlite';
import { describe, expect, it } from 'vitest';
import type {
  PageAdded,
  PageRemoved,
  PagesReordered,
  StoryAdded,
  StoryDeleted,
  StoryEdited,
} from '../StoriesEvents';
import { evolve, type ViewStoryEvents, type ViewStoryReadModel } from './ViewStoryProjection';

const storyId = 'e2b1c9a4-5f60-4d2e-9a13-77c0f5b8ad31';
const addedAt = new Date('2026-03-02T19:14:00Z');

// Replays the events in order, the way the event store does.
const project = (...events: ViewStoryEvents[]) =>
  events
    .map(
      (event, index) =>
        ({
          ...event,
          metadata: {
            ...event.metadata,
            messageId: crypto.randomUUID(),
            streamName: `story-${storyId}`,
            streamPosition: BigInt(index + 1),
            globalPosition: String(index + 1),
          },
        }) as ReadEvent<ViewStoryEvents, SQLiteReadEventMetadata>,
    )
    .reduce<ViewStoryReadModel | null>(evolve, null);

const storyAdded = (extra: Partial<StoryAdded['data']> = {}): StoryAdded => ({
  type: 'StoryAdded',
  data: {
    storyId,
    title: 'The Snail and the Whale',
    author: 'Julia Donaldson',
    ageRange: '3-5',
    addedAt,
    ...extra,
  },
  metadata: {},
});

const pageAdded = (pageId: string, text: string): PageAdded => ({
  type: 'PageAdded',
  data: { storyId, pageId, text, addedAt },
  metadata: {},
});

describe('ViewStory', () => {
  it('spec: View Story shows an added story with its pages', () => {
    expect(
      project(
        storyAdded(),
        pageAdded(
          'p-2b91',
          'This is the tale of a tiny snail and a great big grey-blue humpback whale.',
        ),
      ),
    ).toEqual({
      _id: storyId,
      storyId,
      title: 'The Snail and the Whale',
      author: 'Julia Donaldson',
      ageRange: '3-5',
      pages: [
        {
          pageId: 'p-2b91',
          text: 'This is the tale of a tiny snail and a great big grey-blue humpback whale.',
        },
      ],
      addedAt,
    });
  });

  it('spec: View Story is not found for a deleted story', () => {
    const storyDeleted: StoryDeleted = {
      type: 'StoryDeleted',
      data: { storyId, deletedAt: new Date('2026-03-09T10:00:00Z') },
      metadata: {},
    };
    expect(project(storyAdded(), storyDeleted)).toBeNull();
  });

  it('spec: story edited updates reading time', () => {
    const storyEdited: StoryEdited = {
      type: 'StoryEdited',
      data: { storyId, readingTimeMinutes: 10, editedAt: new Date('2026-03-04T17:20:00Z') },
      metadata: {},
    };
    expect(project(storyAdded({ readingTimeMinutes: 8 }), storyEdited)).toEqual({
      _id: storyId,
      storyId,
      title: 'The Snail and the Whale',
      author: 'Julia Donaldson',
      ageRange: '3-5',
      pages: [],
      readingTimeMinutes: 10,
      addedAt,
    });
  });

  it('removes and reorders pages', () => {
    const pageRemoved: PageRemoved = {
      type: 'PageRemoved',
      data: { storyId, pageId: 'p-2', removedAt: new Date('2026-03-06T09:20:00Z') },
      metadata: {},
    };
    const pagesReordered: PagesReordered = {
      type: 'PagesReordered',
      data: { storyId, pageIds: ['p-3', 'p-1'], reorderedAt: new Date('2026-03-06T09:30:00Z') },
      metadata: {},
    };
    const document = project(
      storyAdded(),
      pageAdded('p-1', 'one'),
      pageAdded('p-2', 'two'),
      pageAdded('p-3', 'three'),
      pageRemoved,
      pagesReordered,
    );
    expect(document?.pages.map((page) => page.pageId)).toEqual(['p-3', 'p-1']);
  });
});
