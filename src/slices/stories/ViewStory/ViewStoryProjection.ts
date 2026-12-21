import type { ReadEvent } from '@event-driven-io/emmett';
import {
  pongoMultiStreamProjection,
  type SQLiteReadEventMetadata,
} from '@event-driven-io/emmett-sqlite';
import { pongoSchema } from '@event-driven-io/pongo';
import type {
  PageAdded,
  PageRemoved,
  PagesReordered,
  StoryAdded,
  StoryDeleted,
  StoryEdited,
} from '../StoriesEvents';

export type ViewStoryPage = {
  pageId: string;
  text: string;
  // Assumption: optional, because Page Added's illustrationUrl is optional.
  illustrationUrl?: string;
};

// One document per story; storyId is the read model's only idAttribute.
export type ViewStoryReadModel = {
  _id: string;
  storyId: string;
  title: string;
  author: string;
  ageRange: string;
  pages: ViewStoryPage[];
  // Assumption: optional, because Story Added carries coverImageUrl / readingTimeMinutes as optional.
  coverImageUrl?: string;
  readingTimeMinutes?: number;
  addedAt: Date;
};

export const viewStoryCollection = pongoSchema.collection<ViewStoryReadModel>('viewStory');

export type ViewStoryEvents =
  | StoryAdded
  | StoryEdited
  | StoryDeleted
  | PageAdded
  | PageRemoved
  | PagesReordered;

// Copies only the keys an event actually carries, so absent optional fields stay absent.
const definedOnly = <T extends object>(values: T): Partial<T> =>
  Object.fromEntries(Object.entries(values).filter(([, value]) => value !== undefined)) as Partial<T>;

// Pure function: returns the new document, or null to delete it.
export const evolve = (
  document: ViewStoryReadModel | null,
  { type, data }: ReadEvent<ViewStoryEvents, SQLiteReadEventMetadata>,
): ViewStoryReadModel | null => {
  switch (type) {
    case 'StoryAdded':
      return {
        _id: data.storyId,
        storyId: data.storyId,
        title: data.title,
        author: data.author,
        ageRange: data.ageRange,
        // Keeps pages if a replay ever delivers Page Added first; normally Story Added comes first.
        pages: document?.pages ?? [],
        ...definedOnly({
          coverImageUrl: data.coverImageUrl,
          readingTimeMinutes: data.readingTimeMinutes,
        }),
        addedAt: data.addedAt,
      };
    case 'StoryEdited':
      // Story Edited → View Story is used by the spec "story edited updates reading time" (board edge still missing).
      if (document === null) return null;
      return {
        ...document,
        ...definedOnly({
          title: data.title,
          author: data.author,
          ageRange: data.ageRange,
          coverImageUrl: data.coverImageUrl,
          readingTimeMinutes: data.readingTimeMinutes,
        }),
      };
    case 'StoryDeleted':
      // View Story is a single-story view: a deleted story is not found.
      return null;
    case 'PageAdded':
      if (document === null) return null;
      return {
        ...document,
        pages: [
          ...document.pages.filter((page) => page.pageId !== data.pageId),
          {
            pageId: data.pageId,
            text: data.text,
            ...definedOnly({ illustrationUrl: data.illustrationUrl }),
          },
        ],
      };
    case 'PageRemoved':
      if (document === null) return null;
      return { ...document, pages: document.pages.filter((page) => page.pageId !== data.pageId) };
    case 'PagesReordered': {
      if (document === null) return null;
      const byId = new Map(document.pages.map((page) => [page.pageId, page]));
      const ordered = data.pageIds
        .map((pageId) => byId.get(pageId))
        .filter((page): page is ViewStoryPage => page !== undefined);
      // Assumption: pages missing from pageIds keep their relative order at the end rather than being dropped.
      const rest = document.pages.filter((page) => !data.pageIds.includes(page.pageId));
      return { ...document, pages: [...ordered, ...rest] };
    }
    default:
      return document;
  }
};

export const viewStoryProjection = pongoMultiStreamProjection({
  collectionName: viewStoryCollection.tableName,
  collectionOptions: { definition: viewStoryCollection },
  getDocumentId: (event) => event.data.storyId,
  evolve,
  canHandle: ['StoryAdded', 'StoryEdited', 'StoryDeleted', 'PageAdded', 'PageRemoved', 'PagesReordered'],
});
