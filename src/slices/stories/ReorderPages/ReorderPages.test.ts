import { DeciderSpecification, EmmettError } from '@event-driven-io/emmett';
import { describe, it } from 'vitest';
import { decide, evolve, initialState, type ReorderPagesCommand } from './ReorderPagesCommand';

const given = DeciderSpecification.for({ decide, evolve, initialState });

const storyId = 'e2b1c9a4-5f60-4d2e-9a13-77c0f5b8ad31';
const reorderedAt = new Date('2026-03-06T09:30:00Z');

const reorderPages = (pageIds: string[]): ReorderPagesCommand => ({
  type: 'ReorderPages',
  data: { storyId, pageIds },
  metadata: { now: reorderedAt },
});

// Specs only name storyId; remaining required StoryAdded fields use slice examples.
const storyAdded = {
  type: 'StoryAdded' as const,
  data: {
    storyId,
    title: 'The Snail and the Whale',
    author: 'Julia Donaldson',
    ageRange: '3-5',
    addedAt: new Date('2026-03-02T19:14:00Z'),
  },
  metadata: {},
};

// Specs only name storyId/pageId; text and addedAt use slice examples.
const pageAdded = (pageId: string) => ({
  type: 'PageAdded' as const,
  data: {
    storyId,
    pageId,
    text: 'Once upon a time...',
    addedAt: new Date('2026-03-02T19:15:00Z'),
  },
  metadata: {},
});

describe('ReorderPages', () => {
  it('spec: Reorder the pages of a story', () =>
    given([storyAdded, pageAdded('p-2b91'), pageAdded('p-7f3a21c8')])
      .when(reorderPages(['p-7f3a21c8', 'p-2b91']))
      .then([
        {
          type: 'PagesReordered',
          data: { storyId, pageIds: ['p-7f3a21c8', 'p-2b91'], reorderedAt },
          metadata: {},
        },
      ]));

  it('spec: Reject a new order that leaves out a page', () =>
    given([storyAdded, pageAdded('p-2b91'), pageAdded('p-7f3a21c8')])
      .when(reorderPages(['p-2b91']))
      .thenThrows((error: EmmettError) => error.errorCode === 409));
});
