import { CommandHandler, EmmettError, type Command } from '@event-driven-io/emmett';
import { eventStore } from '../../../common/eventStore';
import type { StoriesEvents } from '../StoriesEvents';

export type DeleteStoryCommand = Command<
  'DeleteStory',
  {
    storyId: string;
  },
  // `now` is technical metadata (not a domain field) so the generated deletedAt stays deterministic in tests.
  { correlation_id?: string; causation_id?: string; now?: Date }
>;

export type DeleteStoryState = {
  added: boolean;
  deleted: boolean;
};

export const initialState = (): DeleteStoryState => ({ added: false, deleted: false });

export const evolve = (state: DeleteStoryState, event: StoriesEvents): DeleteStoryState => {
  switch (event.type) {
    case 'StoryAdded':
      return { ...state, added: true };
    case 'StoryDeleted':
      return { ...state, deleted: true };
    default:
      return state;
  }
};

export const decide = (command: DeleteStoryCommand, state: DeleteStoryState): StoriesEvents[] => {
  // spec: Reject deleting a story that does not exist
  if (!state.added) throw new EmmettError({ errorCode: 409, message: 'Story not found' });
  // spec: Reject deleting an already deleted story
  if (state.deleted) throw new EmmettError({ errorCode: 409, message: 'Story already deleted' });

  return [
    {
      type: 'StoryDeleted',
      data: {
        storyId: command.data.storyId,
        deletedAt: command.metadata?.now ?? new Date(),
      },
      metadata: {
        correlation_id: command.metadata?.correlation_id,
        causation_id: command.metadata?.causation_id,
      },
    },
  ];
};

const handle = CommandHandler<DeleteStoryState, StoriesEvents>({ evolve, initialState });

export const handleDeleteStory = async (
  id: string,
  command: DeleteStoryCommand,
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
