import React from 'react';
import { useInesVideos } from '../../hooks/useInesVideos';

interface InesVideoPlayerProps {
  letter?: string;
  word?: string;
  letters?: string[];
  autoPlay?: boolean;
  showControls?: boolean;
  className?: string;
  onVideoLoad?: (available: boolean) => void;
  onError?: (error: string) => void;
}

export const InesVideoPlayer: React.FC<InesVideoPlayerProps> = ({
  letter,
  word,
  letters,
  autoPlay = false,
  showControls = true,
  className = "",
  onVideoLoad,
  onError
}) => {
  const { videos, loading, error, loadLetterVideo, loadWordVideo, getVideoUrl } = useInesVideos(letters);

  React.useEffect(() => {
    if (letter && !letters) {
      loadLetterVideo(letter).then(video => {
        onVideoLoad?.(video.available);
      }).catch(err => {
        onError?.(err.message);
      });
    } else if (word && !letters) {
      loadWordVideo(word).then(video => {
        onVideoLoad?.(video.available);
      }).catch(err => {
        onError?.(err.message);
      });
    }
  }, [letter, word, letters, loadLetterVideo, loadWordVideo, onVideoLoad, onError]);

  React.useEffect(() => {
    if (error) {
      onError?.(error);
    }
  }, [error, onError]);

  React.useEffect(() => {
    if (videos.length > 0) {
      const available = videos.some(v => v.available);
      onVideoLoad?.(available);
    }
  }, [videos, onVideoLoad]);

  if (loading) {
    return (
      <div className={`flex items-center justify-center p-4 ${className}`}>
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500"></div>
        <span className="ml-2 text-gray-600">Carregando vídeo...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className={`bg-red-50 border border-red-200 rounded-lg p-4 ${className}`}>
        <div className="flex items-center">
          <svg className="w-5 h-5 text-red-500 mr-2" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
          </svg>
          <span className="text-red-700 text-sm">{error}</span>
        </div>
      </div>
    );
  }

  // Se não há vídeos carregados mas temos uma letra, gera a URL diretamente
  if (videos.length === 0 && letter) {
    const videoUrl = getVideoUrl(letter);
    return (
      <div className={`bg-white rounded-lg shadow-md overflow-hidden ${className}`}>
        <div className="bg-blue-500 text-white p-3">
          <h3 className="font-semibold">Letra {letter.toUpperCase()}</h3>
          <p className="text-sm opacity-90">Dicionário INES de Libras</p>
        </div>
        <div className="p-4">
          <video
            src={videoUrl}
            controls={showControls}
            autoPlay={autoPlay}
            className="w-full h-auto rounded"
            onError={() => onError?.(`Vídeo não disponível para a letra ${letter}`)}
          />
        </div>
      </div>
    );
  }

  return (
    <div className={`space-y-4 ${className}`}>
      {videos.map((video, index) => (
        <div key={`${video.letter}-${index}`} className="bg-white rounded-lg shadow-md overflow-hidden">
          <div className="bg-blue-500 text-white p-3">
            <h3 className="font-semibold">{video.word}</h3>
            <p className="text-sm opacity-90">Dicionário INES de Libras</p>
          </div>
          <div className="p-4">
            {video.available ? (
              <video
                src={video.videoUrl}
                controls={showControls}
                autoPlay={autoPlay}
                className="w-full h-auto rounded"
                onError={() => onError?.(`Erro ao carregar vídeo: ${video.word}`)}
              />
            ) : (
              <div className="flex items-center justify-center bg-gray-100 rounded h-40">
                <div className="text-center text-gray-500">
                  <svg className="w-12 h-12 mx-auto mb-2" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M4 3a2 2 0 00-2 2v10a2 2 0 002 2h12a2 2 0 002-2V5a2 2 0 00-2-2H4zm12 12H4l4-8 3 6 2-4 3 6z" clipRule="evenodd" />
                  </svg>
                  <p className="text-sm">Vídeo não disponível</p>
                  <p className="text-xs">Letra {video.letter}</p>
                </div>
              </div>
            )}
          </div>
        </div>
      ))}
    </div>
  );
};