import type { WebApiSetup } from '@event-driven-io/emmett-honojs';
import type { SQLiteReactorOptions } from '@event-driven-io/emmett-sqlite';
import { api as AddStoryApi } from '../slices/stories/AddStory/routes';
import { api as ViewStoryApi } from '../slices/stories/ViewStory/routes';
import { api as EditStoryApi } from '../slices/stories/EditStory/routes';
import { api as DeleteStoryApi } from '../slices/stories/DeleteStory/routes';
import { api as StoryListApi } from '../slices/stories/StoryList/routes';
import { api as AddPageApi } from '../slices/stories/AddPage/routes';
import { api as RemovePageApi } from '../slices/stories/RemovePage/routes';
import { api as ReorderPagesApi } from '../slices/stories/ReorderPages/routes';

// Workers have no file system to discover slices from at runtime, so every
// slice registers itself here. The build skills add one import and one entry
// per slice; nothing else in this file changes.

// HTTP routes: each slice's routes.ts (build-state-change, build-state-view).
export const sliceApis: WebApiSetup[] = [
  AddStoryApi(),
  ViewStoryApi(),
  EditStoryApi(),
  DeleteStoryApi(),
  StoryListApi(),
  AddPageApi(),
  RemovePageApi(),
  ReorderPagesApi(),
];

// Automation reactors: each slice's processor.ts (build-automation). Each entry
// is the reactor's options; src/common/processors.ts creates the reactors inside
// a handler, because Workers forbid generating random values (a processor's
// instance id) at module load.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const sliceProcessors: SQLiteReactorOptions<any>[] = [
];
