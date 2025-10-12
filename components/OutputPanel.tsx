
import React from 'react';
import { ImageGrid } from './ImageGrid';
import { GeneratedImage } from '../types';

interface OutputPanelProps {
  images: GeneratedImage[];
  onRegenerate: (id: number) => void;
  onPreview: (url: string) => void;
  isGenerating: boolean;
}

const Placeholder: React.FC = () => (
    <div className="text-gray-500 text-center flex-grow flex flex-col justify-center items-center h-full">
        <i data-lucide="camera" className="w-10 h-10 mx-auto mb-2"></i>
        <p>Your 4 AI generated images will appear here.</p>
    </div>
);

export const OutputPanel: React.FC<OutputPanelProps> = ({ images, onRegenerate, onPreview, isGenerating }) => {
  return (
    <div className="lg:w-1/2 p-6 rounded-xl bg-gray-900 shadow-2xl flex flex-col min-h-[30rem] lg:min-h-0">
      <h2 className="text-xl font-semibold text-white text-center mb-6">Output Results</h2>
      <div className="flex-grow flex flex-col">
        {images.length === 0 ? (
          <Placeholder />
        ) : (
          <ImageGrid images={images} onRegenerate={onRegenerate} onPreview={onPreview} isGenerating={isGenerating} />
        )}
      </div>
    </div>
  );
};