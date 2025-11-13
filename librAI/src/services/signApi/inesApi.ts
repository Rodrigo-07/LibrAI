export interface InesVideoResponse {
  letter: string;
  word: string;
  videoUrl: string;
  available: boolean;
}

export interface InesApiError {
  message: string;
  status: number;
}

class InesApiService {
  private baseUrl = 'https://dicionario.ines.gov.br/public/media/palavras/videos';

  /**
   * Busca o vídeo de uma letra específica no dicionário INES
   * @param letter Letra do alfabeto (A-Z)
   * @returns Promise com informações do vídeo ou erro
   */
  async getLetterVideo(letter: string): Promise<InesVideoResponse> {
    const normalizedLetter = letter.toUpperCase();
    
    if (!this.isValidLetter(normalizedLetter)) {
      throw new Error('Letra inválida. Use apenas A-Z.');
    }

    const videoUrl = `${this.baseUrl}/${normalizedLetter.toLowerCase()}Sm_Prog001.mp4`;
    
    try {
      // Verifica se o vídeo existe fazendo uma requisição HEAD
      const response = await fetch(videoUrl, { method: 'HEAD' });
      
      return {
        letter: normalizedLetter,
        word: `Letra ${normalizedLetter}`,
        videoUrl: videoUrl,
        available: response.ok
      };
    } catch (error) {
      console.warn(`Erro ao verificar vídeo da letra ${normalizedLetter}:`, error);
      
      return {
        letter: normalizedLetter,
        word: `Letra ${normalizedLetter}`,
        videoUrl: videoUrl,
        available: false
      };
    }
  }

  /**
   * Busca vídeos para múltiplas letras
   * @param letters Array de letras
   * @returns Promise com array de informações dos vídeos
   */
  async getMultipleLetterVideos(letters: string[]): Promise<InesVideoResponse[]> {
    const requests = letters.map(letter => 
      this.getLetterVideo(letter).catch(error => ({
        letter: letter.toUpperCase(),
        word: `Letra ${letter.toUpperCase()}`,
        videoUrl: '',
        available: false
      }))
    );

    return Promise.all(requests);
  }

  /**
   * Busca vídeo de uma palavra específica (se disponível)
   * @param word Palavra para buscar
   * @returns Promise com informações do vídeo
   */
  async getWordVideo(word: string): Promise<InesVideoResponse> {
    const normalizedWord = word.toLowerCase().trim();
    const videoUrl = `${this.baseUrl}/${normalizedWord}_Prog001.mp4`;
    
    try {
      const response = await fetch(videoUrl, { method: 'HEAD' });
      
      return {
        letter: word.charAt(0).toUpperCase(),
        word: word,
        videoUrl: videoUrl,
        available: response.ok
      };
    } catch (error) {
      console.warn(`Erro ao verificar vídeo da palavra ${word}:`, error);
      
      return {
        letter: word.charAt(0).toUpperCase(),
        word: word,
        videoUrl: videoUrl,
        available: false
      };
    }
  }

  /**
   * Verifica se uma letra é válida (A-Z)
   */
  private isValidLetter(letter: string): boolean {
    return /^[A-Z]$/.test(letter);
  }

  /**
   * Gera URL do vídeo sem verificar disponibilidade
   * @param letter Letra do alfabeto
   * @returns URL do vídeo
   */
  getVideoUrl(letter: string): string {
    const normalizedLetter = letter.toLowerCase();
    return `${this.baseUrl}/${normalizedLetter}Sm_Prog001.mp4`;
  }
}

// Singleton do serviço
export const inesApi = new InesApiService();