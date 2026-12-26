import React, { useState, useCallback } from 'react';
import { UploadedImage, Message } from '../types';
import { Spinner } from './Spinner';
import { Icon } from './Icon';

interface ImageUploaderProps {
  onImageUpload: (image: UploadedImage | null) => void;
  showMessage: (text: string, type: Message['type'], duration?: number) => void;
}

const getBase64Image = (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => {
      const base64 = (reader.result as string).split(',')[1];
      resolve(base64);
    };
    reader.onerror = error => reject(error);
  });
};

const UploadSlot: React.FC<{
  onImageUpload: (image: UploadedImage | null) => void;
  showMessage: (text: string, type: Message['type'], duration?: number) => void;
}> = ({ onImageUpload, showMessage }) => {
  const [preview, setPreview] = useState<string | null>(null);
  const [isDraggingOver, setIsDraggingOver] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);

  const processFile = useCallback(async (file: File | null) => {
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      showMessage("Please upload a valid image file.", 'error');
      return;
    }
    
    setIsProcessing(true);
    try {
      const objectUrl = URL.createObjectURL(file);
      setPreview(objectUrl);
      const base64 = await getBase64Image(file);
      onImageUpload({ base64, mimeType: file.type });
    } catch (error) {
      console.error("Failed to process image:", error);
      showMessage("Failed to process image.", 'error');
      onImageUpload(null);
    } finally {
      setIsProcessing(false);
    }
  }, [onImageUpload, showMessage]);

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    processFile(event.target.files?.[0] ?? null);
  };
  
  const handleDragOver = (e: React.DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
  };
  
  const handleDragEnter = (e: React.DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    setIsDraggingOver(true);
  };

  const handleDragLeave = (e: React.DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    setIsDraggingOver(false);
  };

  const handleDrop = (e: React.DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    setIsDraggingOver(false);
    processFile(e.dataTransfer.files?.[0] ?? null);
  };

  const id = `imageUpload`;

  const borderStyle = isDraggingOver ? 'border-pink-600 bg-pink-100' : 'border-pink-500 hover:bg-pink-50';

  return (
    <label 
      htmlFor={id} 
      className={`upload-area text-pink-600 group w-full relative cursor-pointer flex items-center justify-center p-2 h-28 border-2 border-dashed rounded-xl transition-colors focus-within:ring-2 focus-within:ring-pink-500 focus-within:ring-offset-2 ${borderStyle}`}
      onDragOver={handleDragOver}
      onDragEnter={handleDragEnter}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      <input
        type="file"
        id={id}
        accept="image/*"
        onChange={handleFileChange}
        className="sr-only"
        disabled={isProcessing}
        aria-label="Upload a reference photo of the couple"
      />
      {preview && !isProcessing && (
        <img src={preview} alt={`Preview`} className="w-full h-full object-cover rounded-lg" />
      )}
      {!preview && !isProcessing && (
        <div className="text-center">
          <Icon name="image-plus" className="mx-auto mb-1 h-6 w-6" />
          <p className="text-sm font-medium group-hover:underline">Upload Couple's Photo</p>
        </div>
      )}
      {isProcessing && (
          <Spinner />
      )}
    </label>
  );
};

export const ImageUploader: React.FC<ImageUploaderProps> = ({ onImageUpload, showMessage }) => {
  return (
    <div className="bg-pink-50 p-6 rounded-xl shadow-inner border border-pink-200">
      <h2 className="text-xl font-semibold text-gray-800 mb-4">1. Couple's Primary Reference (One Photo)</h2>
      <div className="flex flex-wrap items-center gap-4 mb-4">
        <UploadSlot onImageUpload={onImageUpload} showMessage={showMessage} />
      </div>
      <p className="text-sm text-pink-500 mt-1 text-center">
        <strong>For best results:</strong> Upload a clear, high-quality photo of the couple. This is the definitive facial blueprint.
      </p>
    </div>
  );
};
