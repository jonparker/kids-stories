import { DeciderSpecification, EmmettError } from '@event-driven-io/emmett';
import { describe, it } from 'vitest';
import { decide, evolve, initialState, type AddStoryCommand } from './AddStoryCommand';

const given = DeciderSpecification.for({ decide, evolve, initialState });

const storyId = 'e2b1c9a4-5f60-4d2e-9a13-77c0f5b8ad31';
const addedAt = new Date('2026-03-02T19:14:00Z');

const addStory = (pages: AddStoryCommand['data']['pages']): AddStoryCommand => ({
  type: 'AddStory',
  data: {
    storyId,
    title: 'The Snail and the Whale',
    author: 'Julia Donaldson',
    ageRange: '3-5',
    pages,
  },
  metadata: { now: addedAt },
});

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

const pageAdded = (pageId: string, text: string) => ({
  type: 'PageAdded' as const,
  data: { storyId, pageId, text, addedAt },
  metadata: {},
});

describe('AddStory', () => {
  it('spec: Add a story with one page', () => {
    const text =
      'This is the tale of a tiny snail and a great big grey-blue humpback whale.';
    return given([])
      .when(addStory([{ pageId: 'p-2b91', text }]))
      .then([storyAdded, pageAdded('p-2b91', text)]);
  });

  it('spec: Add a story with two pages', () =>
    given([])
      .when(
        addStory([
          { pageId: 'p-2b91', text: 'This is the tale of a tiny snail.' },
          { pageId: 'p-7f3a21c8', text: 'The snail sat on a rock.' },
        ]),
      )
      .then([
        storyAdded,
        pageAdded('p-2b91', 'This is the tale of a tiny snail.'),
        pageAdded('p-7f3a21c8', 'The snail sat on a rock.'),
      ]));

  it('spec: Reject adding a story without a page', () =>
    given([])
      .when(addStory([]))
      .thenThrows(
        (error: EmmettError) =>
          error.errorCode === 409 && error.message === 'A story needs at least one page',
      ));

  it('carries optional cover, reading time and illustration into the events', () =>
    given([])
      .when({
        ...addStory([
          {
            pageId: 'p-2b91',
            text: 'This is the tale of a tiny snail.',
            illustrationUrl: 'https://pictures.local/snail-whale.png',
          },
        ]),
        data: {
          ...addStory([]).data,
          coverImageUrl: 'https://covers.local/snail-whale.jpg',
          readingTimeMinutes: 8,
          pages: [
            {
              pageId: 'p-2b91',
              text: 'This is the tale of a tiny snail.',
              illustrationUrl: 'https://pictures.local/snail-whale.png',
            },
          ],
        },
      })
      .then([
        {
          ...storyAdded,
          data: {
            ...storyAdded.data,
            coverImageUrl: 'https://covers.local/snail-whale.jpg',
            readingTimeMinutes: 8,
          },
        },
        {
          type: 'PageAdded',
          data: {
            storyId,
            pageId: 'p-2b91',
            text: 'This is the tale of a tiny snail.',
            illustrationUrl: 'https://pictures.local/snail-whale.png',
            addedAt,
          },
          metadata: {},
        },
      ]));
});
