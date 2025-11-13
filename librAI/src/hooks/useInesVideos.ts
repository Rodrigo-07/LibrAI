import { useState, useEffect, useCallback } from 'react';
import { inesApi, InesVideoResponse } from '../services/signApi/inesApi';

interface UseInesVideosState {
  videos: InesVideoResponse[];
  loading: boolean;
  error: string | null;
}

export const useInesVideos = (letters?: string[]) => {
  const [state, setState] = useState<UseInesVideosState>({
    videos: [],
    loading: false,
    error: null
  });

  const loadLetterVideo = useCallback(async (letter: string) => {
    setState(prev => ({ ...prev, loading: true, error: null }));
    
    try {
      const video = await inesApi.getLetterVideo(letter);
      setState(prev => ({
        ...prev,
        videos: [video],
        loading: false
      }));
      return video;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Erro ao carregar vídeo';
      setState(prev => ({
        ...prev,
        loading: false,
        error: errorMessage
      }));
      throw error;
    }
  }, []);

  const loadMultipleVideos = useCallback(async (letterList: string[]) => {
    setState(prev => ({ ...prev, loading: true, error: null }));
    
    try {
      const videos = await inesApi.getMultipleLetterVideos(letterList);
      setState(prev => ({
        ...prev,
        videos,
        loading: false
      }));
      return videos;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Erro ao carregar vídeos';
      setState(prev => ({
        ...prev,
        loading: false,
        error: errorMessage
      }));
      throw error;
    }
  }, []);

  const loadWordVideo = useCallback(async (word: string) => {
    setState(prev => ({ ...prev, loading: true, error: null }));
    
    try {
      const video = await inesApi.getWordVideo(word);
      setState(prev => ({
        ...prev,
        videos: [video],
        loading: false
      }));
      return video;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Erro ao carregar vídeo da palavra';
      setState(prev => ({
        ...prev,
        loading: false,
        error: errorMessage
      }));
      throw error;
    }
  }, []);

  const getVideoUrl = useCallback((letter: string) => {
    return inesApi.getVideoUrl(letter);
  }, []);

  // Carrega automaticamente se letras forem fornecidas
  useEffect(() => {
    if (letters && letters.length > 0) {
      loadMultipleVideos(letters);
    }
  }, [letters, loadMultipleVideos]);

  return {
    ...state,
    loadLetterVideo,
    loadMultipleVideos,
    loadWordVideo,
    getVideoUrl
  };
};