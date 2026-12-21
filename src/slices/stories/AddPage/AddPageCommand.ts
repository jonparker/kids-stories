import { CommandHandler, EmmettError, type Command } from '@event-driven-io/emmett';
import { eventStore } from '../../../common/eventStore';
import type { StoriesEvents } from '../StoriesEvents';

export type AddPageCommand = Command<
  'AddPage',
  {
    storyId: string;
    // Generated server-side (slice.json: generated) — the route creates it, tests pass it in.
    pageId: string;
    text: string;
    illustrationUrl: string;
  },
  // `now` is technical metadata (not a domain field) so the generated addedAt stays deterministic in tests.
  { correlation_id?: string; causation_id?: string; now?: Date }
>;

export type AddPageState = {
  added: boolean;
  deleted: boolean;
};

export const initialState = (): AddPageState => ({ added: false, deleted: false });

export const evolve = (state: AddPageState, event: StoriesEvents): AddPageState => {
  switch (event.type) {
    case 'StoryAdded':
      return { ...state, added: true };
    case 'StoryDeleted':
      return { ...state, deleted: true };
    default:
      return state;
  }
};

export const decide = (command: AddPageCommand, state: AddPageState): StoriesEvents[] => {
  // spec: Reject adding a page to a story that does not exist
  if (!state.added) throw new EmmettError({ errorCode: 409, message: 'Story not found' });
  // spec: Reject adding a page to a deleted story
  if (state.deleted) throw new EmmettError({ errorCode: 409, message: 'Story was deleted' });

  const { storyId, pageId, text, illustrationUrl } = command.data;

  return [
    {
      type: 'PageAdded',
      data: {
        storyId,
        pageId,
        text,
        illustrationUrl,
        addedAt: command.metadata?.now ?? new Date(),
      },
      metadata: {
        correlation_id: command.metadata?.correlation_id,
        causation_id: command.metadata?.causation_id,
      },
    },
  ];
};

const handle = CommandHandler<AddPageState, StoriesEvents>({ evolve, initialState });

export const handleAddPage = async (
  id: string,
  command: AddPageCommand,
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
