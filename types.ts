import { sceneOptions, outfitOptions } from './constants';

export interface UploadedImage {
  base64: string;
  mimeType: string;
}

export interface GeneratedImage {
  id: number;
  url: string | null;
  title: string;
  prompt: string | null;
  status: 'idle' | 'loading' | 'success' | 'error';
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
