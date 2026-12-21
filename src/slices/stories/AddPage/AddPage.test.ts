import { DeciderSpecification, EmmettError } from '@event-driven-io/emmett';
import { describe, it } from 'vitest';
import { decide, evolve, initialState, type AddPageCommand } from './AddPageCommand';

const given = DeciderSpecification.for({ decide, evolve, initialState });

const storyId = 'e2b1c9a4-5f60-4d2e-9a13-77c0f5b8ad31';
const pageId = 'p-7f3a21c8';
const text = 'The snail sat on a rock as black as soot.';
// Specs omit illustrationUrl, but it is a required command/event field — use its slice example.
const illustrationUrl = 'https://pictures.local/snail-rock.png';
const addedAt = new Date('2026-03-06T09:15:00Z');

const addPage: AddPageCommand = {
  type: 'AddPage',
  data: { storyId, pageId, text, illustrationUrl },
  metadata: { now: addedAt },
};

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

const storyDeleted = {
  type: 'StoryDeleted' as const,
  data: { storyId, deletedAt: new Date('2026-03-05T18:30:00Z') },
  metadata: {},
};

describe('AddPage', () => {
  it('spec: Add a page to a story', () =>
    given([storyAdded])
      .when(addPage)
      .then([
        {
          type: 'PageAdded',
          data: { storyId, pageId, text, illustrationUrl, addedAt },
          metadata: {},
        },
      ]));

  it('spec: Reject adding a page to a story that does not exist', () =>
    given([])
      .when(addPage)
      .thenThrows(
        (error: EmmettError) => error.errorCode === 409 && error.message === 'Story not found',
      ));

  it('spec: Reject adding a page to a deleted story', () =>
    given([storyAdded, storyDeleted])
      .when(addPage)
      .thenThrows(
        (error: EmmettError) => error.errorCode === 409 && error.message === 'Story was deleted',
      ));
});
