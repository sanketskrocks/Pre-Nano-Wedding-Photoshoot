import { sceneOptions, outfitOptions } from './constants';

/** Generation modes. Face-matched is the default and the point of the app. */
export type GenerationMode = 'face' | 'concept' | 'preview';

export interface GeneratedImage {
  id: number;
  url: string | null;
  title: string;
  prompt: string | null;
  status: 'idle' | 'loading' | 'success' | 'error';
  /** Live progress line while loading (queue position, countdown, …). */
  statusText?: string;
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
