import type { Event } from '@event-driven-io/emmett';

type CommonMeta = {
  correlation_id?: string;
  causation_id?: string;
  userId?: string;
};

export type StoryAdded = Event<
  'StoryAdded',
  {
    storyId: string;
    title: string;
    author: string;
    ageRange: string;
    coverImageUrl?: string;
    readingTimeMinutes?: number;
    addedAt: Date;
  },
  CommonMeta
>;

export type PageAdded = Event<
  'PageAdded',
  {
    storyId: string;
    pageId: string;
    text: string;
    // Assumption: optional, because the Add Story command's pages[].illustrationUrl is optional.
    illustrationUrl?: string;
    addedAt: Date;
  },
  CommonMeta
>;

export type StoryEdited = Event<
  'StoryEdited',
  {
    storyId: string;
    // Assumption: non-id fields optional — the View Story spec "story edited updates reading time" carries only readingTimeMinutes.
    title?: string;
    author?: string;
    ageRange?: string;
    coverImageUrl?: string;
    readingTimeMinutes?: number;
    editedAt: Date;
  },
  CommonMeta
>;

export type StoryDeleted = Event<
  'StoryDeleted',
  {
    storyId: string;
    deletedAt: Date;
  },
  CommonMeta
>;

export type PageRemoved = Event<
  'PageRemoved',
  {
    storyId: string;
    pageId: string;
    removedAt: Date;
  },
  CommonMeta
>;

export type PagesReordered = Event<
  'PagesReordered',
  {
    storyId: string;
    pageIds: string[];
    reorderedAt: Date;
  },
  CommonMeta
>;

export type StoriesEvents =
  | StoryAdded
  | PageAdded
  | StoryEdited
  | StoryDeleted
  | PageRemoved
  | PagesReordered;
