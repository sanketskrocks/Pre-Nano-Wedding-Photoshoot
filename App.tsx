import React, { useState, useEffect, useCallback } from 'react';
import { Header } from './components/Header';
import { InputPanel } from './components/InputPanel';
import { OutputPanel } from './components/OutputPanel';
import { MessageBox } from './components/MessageBox';
import { ImagePreviewModal } from './components/ImagePreviewModal';
import { UploadedImage, GeneratedImage, Message, Scene, SceneKey, OutfitKey } from './types';
import { generateSingleImageApi } from './services/geminiService';
import { sceneOptions, outfitOptions } from './constants';

// Extend the Window interface to include lucide
declare global {
  interface Window {
    lucide: {
      createIcons: () => void;
    };
  }
}

const App: React.FC = () => {
  const [uploadedImage, setUploadedImage] = useState<UploadedImage | null>(null);
  const [selectedScene, setSelectedScene] = useState<SceneKey | ''>('');
  const [selectedOutfit, setSelectedOutfit] = useState<OutfitKey | ''>('');
  const [generatedImages, setGeneratedImages] = useState<GeneratedImage[]>([]);
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [message, setMessage] = useState<Message | null>(null);
  const [previewImageUrl, setPreviewImageUrl] = useState<string | null>(null);

  useEffect(() => {
    if (window.lucide) {
      window.lucide.createIcons();
    }
  });

  const showMessage = (text: string, type: 'info' | 'success' | 'error', duration: number = 3000) => {
    setMessage({ text, type });
    // This will be cleared by the MessageBox component itself
  };

  const handleImageUpload = (image: UploadedImage | null) => {
    setUploadedImage(image);
  };

  const getRandomPose = (sceneKey: SceneKey, usedIndices: number[]): { description: string; title: string, index: number } => {
    const scene: Scene = sceneOptions[sceneKey];
    const focusList = scene.poseFocus;
    let availableIndices = focusList.map((_, i) => i).filter(i => !usedIndices.includes(i));

    if (availableIndices.length === 0) {
      availableIndices = focusList.map((_, i) => i);
    }

    const randomIndex = availableIndices[Math.floor(Math.random() * availableIndices.length)];
    const fullDescription = focusList[randomIndex];
    const title = fullDescription.split(':')[0].trim();
    
    return {
      description: fullDescription,
      title: title,
      index: randomIndex
    };
  };

  const processSingleGeneration = async (imageState: GeneratedImage): Promise<GeneratedImage> => {
    try {
        if (!uploadedImage) throw new Error("Reference image is missing.");
        const imageUrl = await generateSingleImageApi(imageState.prompt!, [uploadedImage]);
        showMessage(`Variation ${imageState.id} generated!`, 'success', 2000);
        return { ...imageState, url: imageUrl, status: 'success' };
    } catch (error) {
        console.error(`Generation failed for image ${imageState.id}:`, error);
        const errorMessage = error instanceof Error ? error.message : "An unknown error occurred.";
        showMessage(`Variation ${imageState.id} failed: ${errorMessage}`, 'error', 4000);
        return { ...imageState, status: 'error' };
    }
  }

  const handleGeneratePhotoshoot = useCallback(async () => {
    if (!selectedScene) {
      showMessage("Please select a scene.", 'error');
      return;
    }
    if (!selectedOutfit) {
        showMessage("Please select an outfit.", 'error');
        return;
    }
    if (!uploadedImage) {
        showMessage("Please upload a reference photo.", 'error');
        return;
    }

    setIsGenerating(true);
    
    const scene: Scene = sceneOptions[selectedScene];
    const outfit = outfitOptions[selectedOutfit];

    const aesthetic_instructions = `
        **PHOTO MANDATE (Cinematic Quality):** Generate a cohesive photoshoot collection. The emotional tone must be **lively, sweet, romantic, and intensely candid**, capturing genuine joy and deep connection. The style must mimic **cinematic storytelling** and **top fashion influencers**. Ensure the images look like professional, top-tier pre-wedding photos with dynamic action and genuine feeling.
        **CRITICAL LOCK (Same Filter/Light/Mood):** The color tone, mood, filter, and cinematic lighting setup (based on the selected style: **${scene.styleLock}**) must be **ABSOLUTELY IDENTICAL and LOCKED** across all four images, simulating a single photographer's session with fixed camera settings (premium full-frame sensor, 85mm prime lens).
        **SCENE:** ${scene.scene}
        **OUTFIT (MUST BE IDENTICAL IN ALL SHOTS):** ${outfit.description}.
    `;

    let usedPoseIndices: number[] = [];
    const initialImages: GeneratedImage[] = Array.from({ length: 4 }, (_, i) => {
        const { description, title, index } = getRandomPose(selectedScene, usedPoseIndices);
        usedPoseIndices.push(index);
        const finalPrompt = `${aesthetic_instructions} The couple is having a pre-wedding photoshoot. Create a photorealistic 9:16 image that captures: ${description}`;
        return {
            id: i + 1,
            url: null,
            title: `${i + 1}. ${title}`,
            prompt: finalPrompt,
            status: 'loading',
        };
    });

    setGeneratedImages(initialImages);

    const generationPromises = initialImages.map(imageState => processSingleGeneration(imageState));
    const results = await Promise.all(generationPromises);
    setGeneratedImages(results);

    setIsGenerating(false);
  }, [selectedScene, selectedOutfit, uploadedImage]);

  const handleRegenerateSingleImage = useCallback(async (id: number) => {
      const imageToRegen = generatedImages.find(img => img.id === id);
      if (!imageToRegen || !imageToRegen.prompt) {
          showMessage("Cannot regenerate: no prompt found.", 'error');
          return;
      }
      
      setIsGenerating(true);
      setGeneratedImages(prev => prev.map(img => img.id === id ? { ...img, status: 'loading', url: null } : img));

      const result = await processSingleGeneration(imageToRegen);
      
      setGeneratedImages(prev => prev.map(img => img.id === id ? result : img));
      setIsGenerating(false);
  }, [generatedImages, uploadedImage]);


  return (
    <div className="min-h-screen p-4 sm:p-8">
      {message && <MessageBox message={message.text} type={message.type} onDismiss={() => setMessage(null)} />}
      {previewImageUrl && <ImagePreviewModal imageUrl={previewImageUrl} onClose={() => setPreviewImageUrl(null)} />}
      <div className="max-w-4xl mx-auto bg-white p-6 md:p-10 rounded-3xl shadow-2xl border border-pink-100">
        <Header />
        <main className="flex flex-col lg:flex-row gap-8">
          <InputPanel
            onImageUpload={handleImageUpload}
            selectedScene={selectedScene}
            onSceneChange={setSelectedScene}
            selectedOutfit={selectedOutfit}
            onOutfitChange={setSelectedOutfit}
            onGenerate={handleGeneratePhotoshoot}
            isGenerating={isGenerating}
            uploadedImage={uploadedImage}
            showMessage={showMessage}
          />
          <OutputPanel
            images={generatedImages}
            onRegenerate={handleRegenerateSingleImage}
            onPreview={setPreviewImageUrl}
            isGenerating={isGenerating}
          />
        </main>
      </div>
    </div>
  );
};

export default App;