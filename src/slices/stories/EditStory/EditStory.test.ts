import { DeciderSpecification, EmmettError } from '@event-driven-io/emmett';
import { describe, it } from 'vitest';
import { decide, evolve, initialState, type EditStoryCommand } from './EditStoryCommand';

const given = DeciderSpecification.for({ decide, evolve, initialState });

const storyId = 'e2b1c9a4-5f60-4d2e-9a13-77c0f5b8ad31';
const addedAt = new Date('2026-03-02T19:14:00Z');
const editedAt = new Date('2026-03-04T17:20:00Z');

// Specs only name storyId/readingTimeMinutes; the remaining required fields use the slice.json examples.
const editStory: EditStoryCommand = {
  type: 'EditStory',
  data: {
    storyId,
    title: 'The Snail and the Whale',
    author: 'Julia Donaldson',
    ageRange: '3-5',
    readingTimeMinutes: 10,
  },
  metadata: { now: editedAt },
};

const storyAdded = {
  type: 'StoryAdded' as const,
  data: {
    storyId,
    title: 'The Snail and the Whale',
    author: 'Julia Donaldson',
    ageRange: '3-5',
    readingTimeMinutes: 8,
    addedAt,
  },
  metadata: {},
};

describe('EditStory', () => {
  it('spec: Edit an existing story', () =>
    given([storyAdded])
      .when(editStory)
      .then([
        {
          type: 'StoryEdited',
          data: {
            storyId,
            title: 'The Snail and the Whale',
            author: 'Julia Donaldson',
            ageRange: '3-5',
            readingTimeMinutes: 10,
            editedAt,
          },
          metadata: {},
        },
      ]));

  it('spec: Reject editing a story that does not exist', () =>
    given([])
      .when(editStory)
      .thenThrows(
        (error: EmmettError) => error.errorCode === 409 && error.message === 'Story not found',
      ));

  it('spec: Reject editing a deleted story', () =>
    given([
      storyAdded,
      {
        type: 'StoryDeleted',
        data: { storyId, deletedAt: new Date('2026-03-03T10:00:00Z') },
        metadata: {},
      },
    ])
      .when(editStory)
      .thenThrows(
        (error: EmmettError) => error.errorCode === 409 && error.message === 'Story was deleted',
      ));

  it('carries the optional cover image into the event', () =>
    given([storyAdded])
      .when({
        ...editStory,
        data: { ...editStory.data, coverImageUrl: 'https://covers.local/snail-whale.jpg' },
      })
      .then([
        {
          type: 'StoryEdited',
          data: {
            storyId,
            title: 'The Snail and the Whale',
            author: 'Julia Donaldson',
            ageRange: '3-5',
            coverImageUrl: 'https://covers.local/snail-whale.jpg',
            readingTimeMinutes: 10,
            editedAt,
          },
          metadata: {},
        },
      ]));
});
