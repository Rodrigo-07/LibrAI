import React, { useState } from 'react';
import { InesVideoPlayer } from './InesVideoPlayer';

interface InesVideosActivityProps {
  letters: string[];
  title: string;
  subtitle: string;
  instructions: string[];
  autoPlay?: boolean;
  showControls?: boolean;
  onComplete?: () => void;
}

export const InesVideosActivity: React.FC<InesVideosActivityProps> = ({
  letters,
  title,
  subtitle,
  instructions,
  autoPlay = false,
  showControls = true,
  onComplete
}) => {
  const [currentLetterIndex, setCurrentLetterIndex] = useState(0);
  const [watchedVideos, setWatchedVideos] = useState<Set<string>>(new Set());
  const [showingAll, setShowingAll] = useState(false);

  const currentLetter = letters[currentLetterIndex];
  const allWatched = watchedVideos.size === letters.length;

  const handleVideoLoad = (letter: string, available: boolean) => {
    if (available) {
      console.log(`Vídeo da letra ${letter} carregado com sucesso`);
    }
  };

  const handleVideoEnd = () => {
    setWatchedVideos(prev => new Set([...prev, currentLetter]));
    
    if (currentLetterIndex < letters.length - 1) {
      setTimeout(() => {
        setCurrentLetterIndex(prev => prev + 1);
      }, 1000);
    } else if (allWatched) {
      onComplete?.();
    }
  };

  const handleLetterClick = (letter: string, index: number) => {
    setCurrentLetterIndex(index);
  };

  const toggleShowAll = () => {
    setShowingAll(!showingAll);
  };

  return (
    <div className="max-w-4xl mx-auto p-6 bg-gradient-to-br from-blue-50 to-indigo-100 rounded-xl">
      {/* Header */}
      <div className="text-center mb-6">
        <h2 className="text-3xl font-bold text-blue-800 mb-2">{title}</h2>
        <p className="text-lg text-blue-600 mb-4">{subtitle}</p>
        
        {/* Progress */}
        <div className="flex items-center justify-center space-x-2 mb-4">
          <span className="text-sm text-gray-600">Progresso:</span>
          <div className="flex space-x-1">
            {letters.map((letter, index) => (
              <button
                key={letter}
                onClick={() => handleLetterClick(letter, index)}
                className={`w-8 h-8 rounded-full text-sm font-bold transition-all ${
                  watchedVideos.has(letter)
                    ? 'bg-green-500 text-white'
                    : currentLetterIndex === index
                    ? 'bg-blue-500 text-white'
                    : 'bg-gray-200 text-gray-600 hover:bg-gray-300'
                }`}
              >
                {letter}
              </button>
            ))}
          </div>
          <span className="text-sm text-gray-600">
            {watchedVideos.size}/{letters.length}
          </span>
        </div>
      </div>

      {/* Instructions */}
      <div className="bg-white rounded-lg p-4 mb-6 shadow-sm">
        <h3 className="font-semibold text-gray-800 mb-2">📋 Instruções:</h3>
        <ul className="space-y-1">
          {instructions.map((instruction, index) => (
            <li key={index} className="text-gray-700 text-sm">
              {instruction}
            </li>
          ))}
        </ul>
      </div>

      {/* Controls */}
      <div className="flex justify-center mb-6 space-x-4">
        <button
          onClick={toggleShowAll}
          className="px-4 py-2 bg-indigo-500 text-white rounded-lg hover:bg-indigo-600 transition-colors"
        >
          {showingAll ? 'Ver um por vez' : 'Ver todos os vídeos'}
        </button>
        
        {allWatched && (
          <button
            onClick={onComplete}
            className="px-6 py-2 bg-green-500 text-white rounded-lg hover:bg-green-600 transition-colors font-semibold"
          >
            ✅ Finalizar Atividade
          </button>
        )}
      </div>

      {/* Video Display */}
      <div className="space-y-6">
        {showingAll ? (
          // Mostrar todos os vídeos
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {letters.map((letter) => (
              <div key={letter} className="relative">
                <InesVideoPlayer
                  letter={letter}
                  autoPlay={false}
                  showControls={showControls}
                  onVideoLoad={(available) => handleVideoLoad(letter, available)}
                  className="h-full"
                />
                {watchedVideos.has(letter) && (
                  <div className="absolute top-2 right-2">
                    <div className="bg-green-500 text-white rounded-full w-6 h-6 flex items-center justify-center text-xs">
                      ✓
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        ) : (
          // Mostrar vídeo atual
          <div className="max-w-2xl mx-auto">
            <div className="text-center mb-4">
              <h3 className="text-xl font-semibold text-gray-800">
                Letra {currentLetter}
                {watchedVideos.has(currentLetter) && (
                  <span className="ml-2 text-green-500">✓</span>
                )}
              </h3>
              <p className="text-gray-600">
                Vídeo {currentLetterIndex + 1} de {letters.length}
              </p>
            </div>

            <InesVideoPlayer
              letter={currentLetter}
              autoPlay={autoPlay}
              showControls={showControls}
              onVideoLoad={(available) => handleVideoLoad(currentLetter, available)}
            />

            {/* Navigation */}
            <div className="flex justify-between mt-4">
              <button
                onClick={() => setCurrentLetterIndex(Math.max(0, currentLetterIndex - 1))}
                disabled={currentLetterIndex === 0}
                className="px-4 py-2 bg-gray-300 text-gray-700 rounded-lg hover:bg-gray-400 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                ← Anterior
              </button>

              <button
                onClick={handleVideoEnd}
                className="px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600"
              >
                Marcar como assistido
              </button>

              <button
                onClick={() => setCurrentLetterIndex(Math.min(letters.length - 1, currentLetterIndex + 1))}
                disabled={currentLetterIndex === letters.length - 1}
                className="px-4 py-2 bg-gray-300 text-gray-700 rounded-lg hover:bg-gray-400 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Próximo →
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Completion Message */}
      {allWatched && (
        <div className="mt-6 p-4 bg-green-50 border border-green-200 rounded-lg text-center">
          <div className="text-green-800">
            <h4 className="font-semibold mb-2">🎉 Parabéns!</h4>
            <p>Você assistiu a todos os vídeos das letras {letters.join(', ')}!</p>
            <p className="text-sm mt-1">
              Agora você conhece os sinais oficiais do dicionário INES.
            </p>
          </div>
        </div>
      )}
    </div>
  );
};