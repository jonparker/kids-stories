import { DeciderSpecification, EmmettError } from '@event-driven-io/emmett';
import { describe, it } from 'vitest';
import { decide, evolve, initialState, type DeleteStoryCommand } from './DeleteStoryCommand';

const given = DeciderSpecification.for({ decide, evolve, initialState });

const storyId = 'e2b1c9a4-5f60-4d2e-9a13-77c0f5b8ad31';
const addedAt = new Date('2026-03-02T19:14:00Z');
const deletedAt = new Date('2026-03-05T18:30:00Z');

const deleteStory: DeleteStoryCommand = {
  type: 'DeleteStory',
  data: { storyId },
  metadata: { now: deletedAt },
};

// Specs only name storyId/title/addedAt; remaining required StoryAdded fields use slice examples.
const storyAdded = {
  type: 'StoryAdded' as const,
  data: {
    storyId,
    title: 'The Snail and the Whale',
    author: 'Julia Donaldson',
    ageRange: '3-5',
    addedAt,
  },
  metadata: {},
};

const storyDeleted = {
  type: 'StoryDeleted' as const,
  data: { storyId, deletedAt },
  metadata: {},
};

describe('DeleteStory', () => {
  it('spec: Delete an added story', () =>
    given([storyAdded])
      .when(deleteStory)
      .then([storyDeleted]));

  it('spec: Reject deleting a story that does not exist', () =>
    given([])
      .when(deleteStory)
      .thenThrows(
        (error: EmmettError) => error.errorCode === 409 && error.message === 'Story not found',
      ));

  it('spec: Reject deleting an already deleted story', () =>
    given([storyAdded, storyDeleted])
      .when(deleteStory)
      .thenThrows(
        (error: EmmettError) =>
          error.errorCode === 409 && error.message === 'Story already deleted',
      ));
});
