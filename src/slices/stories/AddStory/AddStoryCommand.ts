import { CommandHandler, EmmettError, type Command } from '@event-driven-io/emmett';
import { eventStore } from '../../../common/eventStore';
import type { StoriesEvents } from '../StoriesEvents';

export type AddStoryPage = {
  pageId: string;
  text: string;
  illustrationUrl?: string;
};

export type AddStoryCommand = Command<
  'AddStory',
  {
    storyId: string;
    title: string;
    author: string;
    ageRange: string;
    pages: AddStoryPage[];
    coverImageUrl?: string;
    readingTimeMinutes?: number;
  },
  // `now` is technical metadata (not a domain field) so the generated addedAt stays deterministic in tests.
  { correlation_id?: string; causation_id?: string; now?: Date }
>;

// No specification validates against earlier events of the story stream.
export type AddStoryState = Record<string, never>;

export const initialState = (): AddStoryState => ({});

export const evolve = (state: AddStoryState, _event: StoriesEvents): AddStoryState => state;

export const decide = (command: AddStoryCommand, _state: AddStoryState): StoriesEvents[] => {
  const { storyId, title, author, ageRange, pages, coverImageUrl, readingTimeMinutes } =
    command.data;

  // spec: Reject adding a story without a page
  if (!pages || pages.length === 0)
    throw new EmmettError({ errorCode: 409, message: 'A story needs at least one page' });

  const addedAt = command.metadata?.now ?? new Date();
  const metadata = {
    correlation_id: command.metadata?.correlation_id,
    causation_id: command.metadata?.causation_id,
  };

  return [
    {
      type: 'StoryAdded',
      data: {
        storyId,
        title,
        author,
        ageRange,
        ...(coverImageUrl !== undefined ? { coverImageUrl } : {}),
        ...(readingTimeMinutes !== undefined ? { readingTimeMinutes } : {}),
        addedAt,
      },
      metadata,
    },
    // One Page Added per page, in the order the pages were given.
    ...pages.map(
      (page): StoriesEvents => ({
        type: 'PageAdded',
        data: {
          storyId,
          pageId: page.pageId,
          text: page.text,
          ...(page.illustrationUrl !== undefined ? { illustrationUrl: page.illustrationUrl } : {}),
          addedAt,
        },
        metadata,
      }),
    ),
  ];
};

const handle = CommandHandler<AddStoryState, StoriesEvents>({ evolve, initialState });

export const handleAddStory = async (
  id: string,
  command: AddStoryCommand,
  expectedStreamVersion?: bigint,
) => {
  const { nextExpectedStreamVersion, lastEventGlobalPosition } = await handle(
    eventStore,
    id,
    (state) => decide(command, state),
    expectedStreamVersion === undefined ? undefined : { expectedStreamVersion },
  );
  return { nextExpectedStreamVersion, lastEventGlobalPosition };
};
