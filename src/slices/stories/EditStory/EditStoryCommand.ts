import { CommandHandler, EmmettError, type Command } from '@event-driven-io/emmett';
import { eventStore } from '../../../common/eventStore';
import type { StoriesEvents } from '../StoriesEvents';

export type EditStoryCommand = Command<
  'EditStory',
  {
    storyId: string;
    title: string;
    author: string;
    ageRange: string;
    coverImageUrl?: string;
    readingTimeMinutes?: number;
  },
  // `now` is technical metadata (not a domain field) so the generated editedAt stays deterministic in tests.
  { correlation_id?: string; causation_id?: string; now?: Date }
>;

export type EditStoryState = {
  added: boolean;
  deleted: boolean;
};

export const initialState = (): EditStoryState => ({ added: false, deleted: false });

export const evolve = (state: EditStoryState, event: StoriesEvents): EditStoryState => {
  switch (event.type) {
    case 'StoryAdded':
      return { ...state, added: true };
    case 'StoryDeleted':
      return { ...state, deleted: true };
    default:
      return state;
  }
};

export const decide = (command: EditStoryCommand, state: EditStoryState): StoriesEvents[] => {
  // spec: Reject editing a story that does not exist
  if (!state.added) throw new EmmettError({ errorCode: 409, message: 'Story not found' });
  // spec: Reject editing a deleted story
  if (state.deleted) throw new EmmettError({ errorCode: 409, message: 'Story was deleted' });

  const { storyId, title, author, ageRange, coverImageUrl, readingTimeMinutes } = command.data;

  return [
    {
      type: 'StoryEdited',
      data: {
        storyId,
        title,
        author,
        ageRange,
        ...(coverImageUrl !== undefined ? { coverImageUrl } : {}),
        ...(readingTimeMinutes !== undefined ? { readingTimeMinutes } : {}),
        editedAt: command.metadata?.now ?? new Date(),
      },
      metadata: {
        correlation_id: command.metadata?.correlation_id,
        causation_id: command.metadata?.causation_id,
      },
    },
  ];
};

const handle = CommandHandler<EditStoryState, StoriesEvents>({ evolve, initialState });

export const handleEditStory = async (
  id: string,
  command: EditStoryCommand,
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
