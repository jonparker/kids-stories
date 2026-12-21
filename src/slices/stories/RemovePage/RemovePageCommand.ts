import { CommandHandler, EmmettError, type Command } from '@event-driven-io/emmett';
import { eventStore } from '../../../common/eventStore';
import type { StoriesEvents } from '../StoriesEvents';

export type RemovePageCommand = Command<
  'RemovePage',
  {
    storyId: string;
    pageId: string;
  },
  // `now` is technical metadata (not a domain field) so the generated removedAt stays deterministic in tests.
  { correlation_id?: string; causation_id?: string; now?: Date }
>;

export type RemovePageState = {
  pageIds: string[];
};

export const initialState = (): RemovePageState => ({ pageIds: [] });

export const evolve = (state: RemovePageState, event: StoriesEvents): RemovePageState => {
  switch (event.type) {
    case 'PageAdded':
      return { pageIds: [...state.pageIds, event.data.pageId] };
    case 'PageRemoved':
      return { pageIds: state.pageIds.filter((id) => id !== event.data.pageId) };
    default:
      return state;
  }
};

export const decide = (command: RemovePageCommand, state: RemovePageState): StoriesEvents[] => {
  const { storyId, pageId } = command.data;

  // spec: Reject removing a page that is not in the story
  if (!state.pageIds.includes(pageId))
    throw new EmmettError({ errorCode: 409, message: 'Page not found' });
  // spec: Reject removing the last page of a story
  if (state.pageIds.length <= 1)
    throw new EmmettError({ errorCode: 409, message: 'A story needs at least one page' });

  return [
    {
      type: 'PageRemoved',
      data: {
        storyId,
        pageId,
        removedAt: command.metadata?.now ?? new Date(),
      },
      metadata: {
        correlation_id: command.metadata?.correlation_id,
        causation_id: command.metadata?.causation_id,
      },
    },
  ];
};

const handle = CommandHandler<RemovePageState, StoriesEvents>({ evolve, initialState });

export const handleRemovePage = async (
  id: string,
  command: RemovePageCommand,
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
