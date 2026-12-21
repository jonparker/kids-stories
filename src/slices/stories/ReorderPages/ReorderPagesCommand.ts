import { CommandHandler, EmmettError, type Command } from '@event-driven-io/emmett';
import { eventStore } from '../../../common/eventStore';
import type { StoriesEvents } from '../StoriesEvents';

export type ReorderPagesCommand = Command<
  'ReorderPages',
  {
    storyId: string;
    pageIds: string[];
  },
  // `now` is technical metadata (not a domain field) so the generated reorderedAt stays deterministic in tests.
  { correlation_id?: string; causation_id?: string; now?: Date }
>;

export type ReorderPagesState = {
  pageIds: string[];
};

export const initialState = (): ReorderPagesState => ({ pageIds: [] });

export const evolve = (state: ReorderPagesState, event: StoriesEvents): ReorderPagesState => {
  switch (event.type) {
    case 'PageAdded':
      return { pageIds: [...state.pageIds, event.data.pageId] };
    case 'PageRemoved':
      return { pageIds: state.pageIds.filter((id) => id !== event.data.pageId) };
    case 'PagesReordered':
      return { pageIds: [...event.data.pageIds] };
    default:
      return state;
  }
};

export const decide = (command: ReorderPagesCommand, state: ReorderPagesState): StoriesEvents[] => {
  const { storyId, pageIds } = command.data;

  // spec: Reject a new order that leaves out a page — every page of the story exactly once (no missing, extra or duplicate ids).
  const listsEveryPageOnce =
    pageIds.length === state.pageIds.length &&
    new Set(pageIds).size === pageIds.length &&
    pageIds.every((id) => state.pageIds.includes(id));
  if (!listsEveryPageOnce)
    throw new EmmettError({
      errorCode: 409,
      message: 'New order must list every page of the story exactly once',
    });

  return [
    {
      type: 'PagesReordered',
      data: {
        storyId,
        pageIds: [...pageIds],
        reorderedAt: command.metadata?.now ?? new Date(),
      },
      metadata: {
        correlation_id: command.metadata?.correlation_id,
        causation_id: command.metadata?.causation_id,
      },
    },
  ];
};

const handle = CommandHandler<ReorderPagesState, StoriesEvents>({ evolve, initialState });

export const handleReorderPages = async (
  id: string,
  command: ReorderPagesCommand,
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
