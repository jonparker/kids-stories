import type { ReadEvent } from '@event-driven-io/emmett';
import type { SQLiteReadEventMetadata } from '@event-driven-io/emmett-sqlite';
import { describe, expect, it } from 'vitest';
import type { PageAdded, StoryAdded, StoryDeleted, StoryEdited } from '../StoriesEvents';
import { evolve, type StoryListEvents, type StoryListReadModel } from './StoryListProjection';

const snailId = 'e2b1c9a4-5f60-4d2e-9a13-77c0f5b8ad31';
const wildId = '4c7d2f18-93ab-4e65-b0d1-5a8e6f3c9d27';

// Replays the events of one story in order, the way the event store does.
const project = (...events: StoryListEvents[]) =>
  events
    .map(
      (event, index) =>
        ({
          ...event,
          metadata: {
            ...event.metadata,
            messageId: crypto.randomUUID(),
            streamName: `story-${event.data.storyId}`,
            streamPosition: BigInt(index + 1),
            globalPosition: String(index + 1),
          },
        }) as ReadEvent<StoryListEvents, SQLiteReadEventMetadata>,
    )
    .reduce<StoryListReadModel | null>(evolve, null);

// The board's spec rows omit some required event fields; filled with the slice's examples where needed.
const storyAdded = (data: Partial<StoryAdded['data']> = {}): StoryAdded => ({
  type: 'StoryAdded',
  data: {
    storyId: snailId,
    title: 'The Snail and the Whale',
    author: 'Julia Donaldson',
    ageRange: '3-5',
    addedAt: new Date('2026-03-02T19:14:00Z'),
    ...data,
  },
  metadata: {},
});

const pageAdded = (pageId: string): PageAdded => ({
  type: 'PageAdded',
  data: { storyId: snailId, pageId, text: 'page text', addedAt: new Date('2026-03-02T19:15:00Z') },
  metadata: {},
});

describe('StoryList', () => {
  it('spec: Story List shows both added stories', () => {
    const stories = [
      project(
        storyAdded({
          coverImageUrl: 'https://covers.local/snail-whale.jpg',
          readingTimeMinutes: 8,
        }),
      ),
      project(
        storyAdded({
          storyId: wildId,
          title: 'Where the Wild Things Are',
          author: 'Maurice Sendak',
          ageRange: '4-8',
          readingTimeMinutes: 6,
          addedAt: new Date('2026-02-28T10:00:00Z'),
        }),
      ),
    ];

    expect(stories).toEqual([
      {
        _id: snailId,
        storyId: snailId,
        title: 'The Snail and the Whale',
        author: 'Julia Donaldson',
        ageRange: '3-5',
        coverImageUrl: 'https://covers.local/snail-whale.jpg',
        pageCount: 0,
        readingTimeMinutes: 8,
        addedAt: new Date('2026-03-02T19:14:00Z'),
      },
      {
        _id: wildId,
        storyId: wildId,
        title: 'Where the Wild Things Are',
        author: 'Maurice Sendak',
        ageRange: '4-8',
        pageCount: 0,
        readingTimeMinutes: 6,
        addedAt: new Date('2026-02-28T10:00:00Z'),
      },
    ]);
  });

  it('spec: Deleted story is no longer in Story List', () => {
    const storyDeleted: StoryDeleted = {
      type: 'StoryDeleted',
      data: { storyId: snailId, deletedAt: new Date('2026-03-05T09:00:00Z') },
      metadata: {},
    };

    expect(project(storyAdded(), storyDeleted)).toBeNull();
  });

  it('spec: Edited story shows its new values in Story List', () => {
    const storyEdited: StoryEdited = {
      type: 'StoryEdited',
      data: {
        storyId: snailId,
        title: 'The Snail and the Whale',
        author: 'Julia Donaldson',
        ageRange: '3-5',
        readingTimeMinutes: 10,
        editedAt: new Date('2026-03-04T08:30:00Z'),
      },
      metadata: {},
    };

    expect(project(storyAdded({ readingTimeMinutes: 8 }), storyEdited)).toEqual({
      _id: snailId,
      storyId: snailId,
      title: 'The Snail and the Whale',
      author: 'Julia Donaldson',
      ageRange: '3-5',
      pageCount: 0,
      readingTimeMinutes: 10,
      addedAt: new Date('2026-03-02T19:14:00Z'),
    });
  });

  it('spec: Story List counts the pages of a story', () => {
    expect(project(storyAdded(), pageAdded('p-2b91'), pageAdded('p-7f3a21c8'))).toMatchObject({
      storyId: snailId,
      title: 'The Snail and the Whale',
      pageCount: 2,
    });
  });

  it('removing a page decrements pageCount', () => {
    const pageRemoved: StoryListEvents = {
      type: 'PageRemoved',
      data: { storyId: snailId, pageId: 'p-2b91', removedAt: new Date('2026-03-03T10:00:00Z') },
      metadata: {},
    };
    expect(project(storyAdded(), pageAdded('p-2b91'), pageAdded('p-7f3a21c8'), pageRemoved)?.pageCount).toBe(1);
  });
});
