import type { Focus } from '@/lib/content-types';

export interface GPhoto {
  id: string;
  name: string;
  chapterId: string | null;
  w: number;
  h: number;
  size: number;
  /** ISO time the photo was taken, if known */
  takenAt: string | null;
  /** The point to keep when its frame crops it */
  focus?: Focus;
  sm: string;
  lg: string;
}

export interface GalleryData {
  name: string;
  eventType: string;
  /** Category name in the visitor's language. */
  eventLabel: string;
  eventDate: string | null;
  place: string;
  expiresAt: string;
  role: 'client' | 'guest';
  allowZip: boolean;
  chapters: { id: string; name: string }[];
  photos: GPhoto[];
  favourites: string[];
}
