import type { ReadEvent } from '@event-driven-io/emmett';
import {
  pongoMultiStreamProjection,
  type SQLiteReadEventMetadata,
} from '@event-driven-io/emmett-sqlite';
import { pongoSchema } from '@event-driven-io/pongo';
import type {
  PageAdded,
  PageRemoved,
  StoryAdded,
  StoryDeleted,
  StoryEdited,
} from '../StoriesEvents';

// One document per entry of the read model's `stories` list; storyId is the list entry's idAttribute.
// GET /api/query/storylist-collection returns the documents as the `stories` list.
export type StoryListReadModel = {
  _id: string;
  storyId: string;
  title: string;
  author: string;
  ageRange: string;
  // Assumption: optional, because Story Added carries coverImageUrl / readingTimeMinutes as optional.
  coverImageUrl?: string;
  pageCount: number;
  readingTimeMinutes?: number;
  addedAt: Date;
};

export const storyListCollection = pongoSchema.collection<StoryListReadModel>('storyList');

// Story Edited is not an inbound board edge yet, but the spec "Edited story shows its new values in Story List" uses it.
export type StoryListEvents = StoryAdded | StoryEdited | StoryDeleted | PageAdded | PageRemoved;

// Copies only the keys an event actually carries, so absent optional fields stay absent.
const definedOnly = <T extends object>(values: T): Partial<T> =>
  Object.fromEntries(Object.entries(values).filter(([, value]) => value !== undefined)) as Partial<T>;

// Pure function: returns the new document, or null to delete it.
export const evolve = (
  document: StoryListReadModel | null,
  { type, data }: ReadEvent<StoryListEvents, SQLiteReadEventMetadata>,
): StoryListReadModel | null => {
  switch (type) {
    case 'StoryAdded':
      return {
        _id: data.storyId,
        storyId: data.storyId,
        title: data.title,
        author: data.author,
        ageRange: data.ageRange,
        ...definedOnly({ coverImageUrl: data.coverImageUrl }),
        // Assumption: a story without Page Added events has pageCount 0.
        pageCount: document?.pageCount ?? 0,
        ...definedOnly({ readingTimeMinutes: data.readingTimeMinutes }),
        addedAt: data.addedAt,
      };
    case 'StoryEdited':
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
      return null;
    case 'PageAdded':
      if (document === null) return null;
      return { ...document, pageCount: document.pageCount + 1 };
    case 'PageRemoved':
      if (document === null) return null;
      return { ...document, pageCount: Math.max(0, document.pageCount - 1) };
    default:
      return document;
  }
};

export const storyListProjection = pongoMultiStreamProjection({
  collectionName: storyListCollection.tableName,
  collectionOptions: { definition: storyListCollection },
  getDocumentId: (event) => event.data.storyId,
  evolve,
  canHandle: ['StoryAdded', 'StoryEdited', 'StoryDeleted', 'PageAdded', 'PageRemoved'],
});
