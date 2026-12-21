import { DeciderSpecification, EmmettError } from '@event-driven-io/emmett';
import { describe, it } from 'vitest';
import { decide, evolve, initialState, type RemovePageCommand } from './RemovePageCommand';

const given = DeciderSpecification.for({ decide, evolve, initialState });

const storyId = 'e2b1c9a4-5f60-4d2e-9a13-77c0f5b8ad31';
const removedAt = new Date('2026-03-06T09:20:00Z');

const removePage = (pageId: string): RemovePageCommand => ({
  type: 'RemovePage',
  data: { storyId, pageId },
  metadata: { now: removedAt },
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
    text: 'The snail sat on a rock as black as soot.',
    addedAt: new Date('2026-03-06T09:15:00Z'),
  },
  metadata: {},
});

describe('RemovePage', () => {
  it('spec: Remove a page from a story', () =>
    given([storyAdded, pageAdded('p-2b91'), pageAdded('p-7f3a21c8')])
      .when(removePage('p-7f3a21c8'))
      .then([
        {
          type: 'PageRemoved',
          data: { storyId, pageId: 'p-7f3a21c8', removedAt },
          metadata: {},
        },
      ]));

  it('spec: Reject removing a page that is not in the story', () =>
    given([storyAdded, pageAdded('p-2b91')])
      .when(removePage('p-unknown'))
      .thenThrows(
        (error: EmmettError) => error.errorCode === 409 && error.message === 'Page not found',
      ));

  it('spec: Reject removing the last page of a story', () =>
    given([storyAdded, pageAdded('p-2b91')])
      .when(removePage('p-2b91'))
      .thenThrows(
        (error: EmmettError) =>
          error.errorCode === 409 && error.message === 'A story needs at least one page',
      ));
});
