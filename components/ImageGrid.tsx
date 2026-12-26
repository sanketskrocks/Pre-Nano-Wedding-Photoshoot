
import React from 'react';
import { ImageCard } from './ImageCard';
import { GeneratedImage } from '../types';

interface ImageGridProps {
  images: GeneratedImage[];
  onRegenerate: (id: number) => void;
  onPreview: (url: string) => void;
  isGenerating: boolean;
}

export const ImageGrid: React.FC<ImageGridProps> = ({ images, onRegenerate, onPreview, isGenerating }) => {
  return (
    <div className="grid grid-cols-2 gap-3 sm:gap-4">
      {images.map((image) => (
        <ImageCard 
          key={image.id} 
          image={image} 
          onRegenerate={onRegenerate}
          onPreview={onPreview}
          isGenerating={isGenerating}
        />
      ))}
    </div>
  );
};