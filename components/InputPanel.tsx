import React from 'react';
import { ImageUploader } from './ImageUploader';
import { SceneSelector } from './ConceptSelector';
import { OutfitSelector } from './OutfitSelector';
import { Spinner } from './Spinner';
import { UploadedImage, SceneKey, OutfitKey, Message } from '../types';

interface InputPanelProps {
  onImageUpload: (image: UploadedImage | null) => void;
  selectedScene: SceneKey | '';
  onSceneChange: (value: SceneKey | '') => void;
  selectedOutfit: OutfitKey | '';
  onOutfitChange: (value: OutfitKey | '') => void;
  onGenerate: () => void;
  isGenerating: boolean;
  uploadedImage: UploadedImage | null;
  showMessage: (text: string, type: Message['type'], duration?: number) => void;
}

export const InputPanel: React.FC<InputPanelProps> = ({
  onImageUpload,
  selectedScene,
  onSceneChange,
  selectedOutfit,
  onOutfitChange,
  onGenerate,
  isGenerating,
  uploadedImage,
  showMessage,
}) => {
  const isReady = uploadedImage !== null && selectedScene !== '' && selectedOutfit !== '';
  
  return (
    <div className="lg:w-1/2 space-y-6">
      <ImageUploader onImageUpload={onImageUpload} showMessage={showMessage} />
      <SceneSelector selectedScene={selectedScene} onSceneChange={onSceneChange} />
      <OutfitSelector selectedOutfit={selectedOutfit} onOutfitChange={onOutfitChange} />
      <button
        onClick={onGenerate}
        className="w-full flex items-center justify-center bg-pink-600 text-white font-bold py-3 rounded-xl hover:bg-pink-700 transition duration-200 shadow-lg shadow-pink-200 disabled:opacity-50 disabled:cursor-not-allowed"
        disabled={!isReady || isGenerating}
      >
        {isGenerating ? (
          <>
            <Spinner />
            <span className="ml-3">Generating your cinematic photoshoot...</span>
          </>
        ) : (
          <>
            <span>Generate 4 Randomized Photoshoot Variations ✨</span>
          </>
        )}
      </button>
    </div>
  );
};
