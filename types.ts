import { sceneOptions, outfitOptions } from './constants';

/** Generation modes. Face-matched is the default and the point of the app. */
export type GenerationMode = 'face' | 'concept' | 'preview';

/** Who is in the photo — stated by the user, never guessed by a model. */
export type CoupleType = 'woman-man' | 'woman-woman' | 'man-man';

export interface GeneratedImage {
  id: number;
  url: string | null;
  title: string;
  prompt: string | null;
  status: 'idle' | 'loading' | 'success' | 'error';
  /** Live progress line while loading (queue position, countdown, …). */
  statusText?: string;
  /** Staged progress 0-100 while loading (queued/generating/downloading). */
  progress?: number;
  /** User-facing error message when status is 'error'. */
  error?: string;
  seed?: number;
}

export interface Message {
  text: string;
  type: 'info' | 'success' | 'error';
}

export type SceneKey = keyof typeof sceneOptions;
export type OutfitKey = keyof typeof outfitOptions;

export interface Scene {
    scene: string;
    styleLock: string;
    description: string;
    poseFocus: string[];
}

export interface Outfit {
    name: string;
    description: string;
}
