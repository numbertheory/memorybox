export const MAX_TITLE_LENGTH = 250;
export const MAX_DESCRIPTION_LENGTH = 2000;
export const MAX_TAGS_PER_PHOTO = 25;
export const MAX_TAG_LENGTH = 64;
export const MAX_FILES_PER_UPLOAD = 64;
export const PAGE_SIZE = 25;

export interface Photo {
  id: number;
  uid: string;
  title: string;
  description: string;
  original_filename: string;
  content_type: string;
  size_bytes: number;
  width: number;
  height: number;
  tags: string[];
  image_url: string;
  thumb_url: string;
  show_url: string;
  created_at: string;
  updated_at: string;
}

export interface PaginatedPhotos {
  items: Photo[];
  total: number;
  page: number;
  limit: number;
  total_pages: number;
}

export interface TagCount {
  name: string;
  count: number;
}

export type SearchScope = 'all' | 'title' | 'description' | 'tags';

export interface AppSettings {
  theme: string;
  preferred_light_theme: string;
  preferred_dark_theme: string;
  search_layout: 'grid' | 'full';
  show_filenames: boolean;
  confirm_delete: boolean;
  reduced_motion: boolean;
}
