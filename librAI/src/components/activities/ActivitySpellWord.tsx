import React, { useState, useRef, useEffect } from 'react';

interface SpellWord {
  word: string;
  image: string;
  emoji: string;
  letters: string[];
  hint?: string;
}

interface ActivitySpellWordProps {
  words: SpellWord[];
  instructions: string[];
  onComplete?: () => void;
}

interface LetterAttempt {
  letter: string;
  status: 'pending' | 'recording' | 'success' | 'retry';
  attempts: number;
}

export const ActivitySpellWord: React.FC<ActivitySpellWordProps> = ({
  words,
  instructions,
  onComplete
}) => {
  const [currentWordIndex, setCurrentWordIndex] = useState(0);
  const [currentLetterIndex, setCurrentLetterIndex] = useState(0);
  const [letterAttempts, setLetterAttempts] = useState<LetterAttempt[]>([]);
  const [isRecording, setIsRecording] = useState(false);
  const [showFeedback, setShowFeedback] = useState<string | null>(null);
  const [completedWords, setCompletedWords] = useState<Set<string>>(new Set());
  const [countdown, setCountdown] = useState<number | null>(null);
  
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wsRef = useRef<WebSocket | null>(null);

  const currentWord = words[currentWordIndex];
  const currentLetter = currentWord.letters[currentLetterIndex];
  const currentAttempt = letterAttempts[currentLetterIndex];
  const isLastWord = currentWordIndex === words.length - 1;
  const isLastLetter = currentLetterIndex === currentWord.letters.length - 1;
  const wordProgress = (currentLetterIndex / currentWord.letters.length) * 100;
  const totalProgress = ((completedWords.size + (currentLetterIndex / currentWord.letters.length)) / words.length) * 100;

  useEffect(() => {
    initializeLetterAttempts();
    initializeCamera();
    initializeWebSocket();
    
    return () => {
      if (videoRef.current?.srcObject) {
        const stream = videoRef.current.srcObject as MediaStream;
        stream.getTracks().forEach(track => track.stop());
      }
      wsRef.current?.close();
    };
  }, [currentWord]);

  const initializeLetterAttempts = () => {
    setLetterAttempts(
      currentWord.letters.map(letter => ({
        letter,
        status: 'pending',
        attempts: 0
      }))
    );
  };

  const initializeCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ 
        video: { width: 640, height: 480 }, 
        audio: false 
      });
      
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
    } catch (error) {
      console.error('Erro ao acessar câmera:', error);
      setShowFeedback('❌ Erro ao acessar a câmera. Verifique as permissões.');
    }
  };

  const initializeWebSocket = () => {
    try {
      wsRef.current = new WebSocket('ws://localhost:8000/ws');
      
      wsRef.current.onmessage = (event) => {
        const data = JSON.parse(event.data);
        handleSignRecognition(data);
      };
      
      wsRef.current.onerror = (error) => {
        console.error('Erro no WebSocket:', error);
      };
    } catch (error) {
      console.error('Erro ao conectar WebSocket:', error);
    }
  };

  const handleSignRecognition = (data: any) => {
    const recognizedLetter = data.prediction || data.letter;
    
    if (recognizedLetter === currentLetter) {
      // Acertou a letra
      updateLetterStatus(currentLetterIndex, 'success');
      setShowFeedback(`✅ Perfeito! Letra ${currentLetter} reconhecida!`);
      
      setTimeout(() => {
        if (isLastLetter) {
          completeWord();
        } else {
          nextLetter();
        }
      }, 1500);
    } else {
      // Errou a letra
      const newAttempts = currentAttempt.attempts + 1;
      updateLetterAttempts(currentLetterIndex, newAttempts);
      
      if (newAttempts >= 3) {
        setShowFeedback(`🤔 Vamos ver o modelo da letra ${currentLetter} novamente.`);
        setTimeout(() => {
          showLetterModel();
        }, 1500);
      } else {
        setShowFeedback(`❌ Tente novamente! Você fez o sinal da letra ${recognizedLetter || 'desconhecida'}, mas precisamos de ${currentLetter}.`);
      }
    }
    
    setIsRecording(false);
  };

  const updateLetterStatus = (index: number, status: LetterAttempt['status']) => {
    setLetterAttempts(prev => 
      prev.map((attempt, i) => 
        i === index ? { ...attempt, status } : attempt
      )
    );
  };

  const updateLetterAttempts = (index: number, attempts: number) => {
    setLetterAttempts(prev => 
      prev.map((attempt, i) => 
        i === index ? { ...attempt, attempts, status: 'retry' } : attempt
      )
    );
  };

  const showLetterModel = () => {
    // Simular showing do modelo - na prática seria um modal ou overlay
    setShowFeedback(`👀 Observe bem o sinal da letra ${currentLetter}:`);
    setTimeout(() => {
      setShowFeedback(`💪 Agora tente fazer o sinal da letra ${currentLetter}!`);
      updateLetterStatus(currentLetterIndex, 'pending');
    }, 3000);
  };

  const startRecording = () => {
    if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) {
      setShowFeedback('❌ Conexão com o sistema de reconhecimento não disponível.');
      return;
    }

    setIsRecording(true);
    updateLetterStatus(currentLetterIndex, 'recording');
    setShowFeedback(`🎥 Gravando... Faça o sinal da letra ${currentLetter}!`);
    
    // Countdown
    setCountdown(3);
    const countdownInterval = setInterval(() => {
      setCountdown(prev => {
        if (prev === 1) {
          clearInterval(countdownInterval);
          captureFrame();
          return null;
        }
        return prev ? prev - 1 : null;
      });
    }, 1000);
  };

  const captureFrame = () => {
    if (!videoRef.current || !canvasRef.current) return;
    
    const canvas = canvasRef.current;
    const context = canvas.getContext('2d');
    
    if (context) {
      canvas.width = videoRef.current.videoWidth;
      canvas.height = videoRef.current.videoHeight;
      context.drawImage(videoRef.current, 0, 0);
      
      // Enviar frame para análise
      canvas.toBlob((blob) => {
        if (blob && wsRef.current?.readyState === WebSocket.OPEN) {
          const reader = new FileReader();
          reader.onload = () => {
            wsRef.current?.send(JSON.stringify({
              type: 'analyze_frame',
              image: reader.result,
              expected_letter: currentLetter
            }));
          };
          reader.readAsDataURL(blob);
        }
      });
    }
  };

  const nextLetter = () => {
    setCurrentLetterIndex(prev => prev + 1);
    setShowFeedback(`🎯 Próxima letra: ${currentWord.letters[currentLetterIndex + 1]}`);
    setTimeout(() => setShowFeedback(null), 2000);
  };

  const completeWord = () => {
    setCompletedWords(prev => new Set([...prev, currentWord.word]));
    setShowFeedback(`🎉 Parabéns! Você soletrou "${currentWord.word}" corretamente!`);
    
    setTimeout(() => {
      if (isLastWord) {
        onComplete?.();
      } else {
        nextWord();
      }
    }, 3000);
  };

  const nextWord = () => {
    setCurrentWordIndex(prev => prev + 1);
    setCurrentLetterIndex(0);
    setShowFeedback(null);
  };

  const retryLetter = () => {
    updateLetterStatus(currentLetterIndex, 'pending');
    updateLetterAttempts(currentLetterIndex, 0);
    setShowFeedback(null);
  };

  const getGifUrl = (letter: string) => {
    return `/gifs_letras_libras/letra_${letter}.gif`;
  };

  if (completedWords.size === words.length) {
    return (
      <div className="max-w-4xl mx-auto p-6 bg-gradient-to-br from-yellow-50 to-orange-100 rounded-xl">
        <div className="text-center">
          <h2 className="text-3xl font-bold text-yellow-800 mb-4">🎉 Missão Cumprida!</h2>
          <div className="text-6xl mb-4">🎨</div>
          <p className="text-xl text-yellow-700 mb-4">
            Você soletrou todas as {words.length} palavras!
          </p>
          <p className="text-lg text-yellow-600 mb-6">
            Agora você sabe criar palavras completas em Libras!
          </p>
          
          {/* Palavras completadas */}
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4 mb-6">
            {words.map((word) => (
              <div key={word.word} className="bg-white rounded-lg p-3 shadow-sm">
                <div className="text-2xl mb-1">{word.emoji}</div>
                <div className="text-sm font-semibold">{word.word}</div>
                <div className="text-xs text-gray-500">
                  {word.letters.join(' → ')}
                </div>
              </div>
            ))}
          </div>

          <button
            onClick={onComplete}
            className="px-6 py-3 bg-yellow-500 text-white rounded-lg hover:bg-yellow-600 transition-colors font-semibold"
          >
            ✅ Continuar
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto p-6 bg-gradient-to-br from-yellow-50 to-amber-100 rounded-xl">
      {/* Header */}
      <div className="text-center mb-6">
        <h2 className="text-3xl font-bold text-yellow-800 mb-2">🎨 Soletre os animais!</h2>
        <p className="text-lg text-yellow-600 mb-4">
          Palavra {currentWordIndex + 1} de {words.length}: {currentWord.word}
        </p>
        
        {/* Progresso total */}
        <div className="w-full bg-gray-200 rounded-full h-2 mb-2">
          <div 
            className="bg-yellow-500 h-2 rounded-full transition-all duration-500"
            style={{ width: `${totalProgress}%` }}
          ></div>
        </div>
        
        {/* Progresso da palavra atual */}
        <div className="w-full bg-gray-200 rounded-full h-3 mb-4">
          <div 
            className="bg-amber-500 h-3 rounded-full transition-all duration-500"
            style={{ width: `${wordProgress}%` }}
          ></div>
        </div>
      </div>

      {/* Instruções */}
      <div className="bg-white rounded-lg p-4 mb-6 shadow-sm">
        <h3 className="font-semibold text-gray-800 mb-2">📋 Instruções:</h3>
        <ul className="text-sm text-gray-700 space-y-1">
          {instructions.map((instruction, index) => (
            <li key={index}>{instruction}</li>
          ))}
        </ul>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Lado esquerdo - Palavra e progresso */}
        <div className="space-y-6">
          {/* Imagem da palavra */}
          <div className="bg-white rounded-lg p-6 shadow-md text-center">
            <div className="text-4xl mb-2">{currentWord.emoji}</div>
            <img
              src={currentWord.image}
              alt={currentWord.word}
              className="w-32 h-32 object-contain mx-auto mb-4"
              onError={(e) => {
                const target = e.target as HTMLImageElement;
                target.style.display = 'none';
              }}
            />
            <h3 className="text-2xl font-bold text-gray-800 mb-2">{currentWord.word}</h3>
            {currentWord.hint && (
              <p className="text-sm text-gray-600">{currentWord.hint}</p>
            )}
          </div>

          {/* Progresso das letras */}
          <div className="bg-white rounded-lg p-6 shadow-md">
            <h4 className="font-semibold text-gray-800 mb-4">Progresso da palavra:</h4>
            <div className="flex flex-wrap gap-2">
              {letterAttempts.map((attempt, index) => (
                <div
                  key={index}
                  className={`
                    w-12 h-12 rounded-lg flex items-center justify-center text-lg font-bold border-2 transition-all
                    ${attempt.status === 'success'
                      ? 'bg-green-100 border-green-500 text-green-700'
                      : attempt.status === 'recording'
                      ? 'bg-blue-100 border-blue-500 text-blue-700 animate-pulse'
                      : attempt.status === 'retry'
                      ? 'bg-red-100 border-red-500 text-red-700'
                      : index === currentLetterIndex
                      ? 'bg-yellow-100 border-yellow-500 text-yellow-700'
                      : 'bg-gray-100 border-gray-300 text-gray-500'
                    }
                  `}
                >
                  {attempt.letter}
                  {attempt.status === 'success' && (
                    <span className="absolute -top-1 -right-1 text-xs">✓</span>
                  )}
                </div>
              ))}
            </div>
            
            {currentAttempt && currentAttempt.attempts > 0 && (
              <p className="text-sm text-gray-600 mt-2">
                Tentativas da letra {currentLetter}: {currentAttempt.attempts}/3
              </p>
            )}
          </div>
        </div>

        {/* Lado direito - Câmera e controles */}
        <div className="space-y-6">
          {/* Modelo da letra atual */}
          <div className="bg-white rounded-lg p-6 shadow-md">
            <h4 className="font-semibold text-gray-800 text-center mb-4">
              🎯 Sinal da Letra {currentLetter}
            </h4>
            <div className="bg-gray-100 rounded-lg p-4 text-center">
              <img
                src={getGifUrl(currentLetter)}
                alt={`Sinal da letra ${currentLetter}`}
                className="w-32 h-32 object-contain mx-auto"
                onError={(e) => {
                  const target = e.target as HTMLImageElement;
                  target.src = `data:image/svg+xml;base64,${btoa(`
                    <svg width="128" height="128" xmlns="http://www.w3.org/2000/svg">
                      <rect width="100%" height="100%" fill="#f3f4f6"/>
                      <text x="50%" y="50%" font-family="Arial" font-size="24" fill="#6b7280" text-anchor="middle" dy="0.3em">
                        ${currentLetter}
                      </text>
                    </svg>
                  `)}`;
                }}
              />
            </div>
          </div>

          {/* Área da câmera */}
          <div className="bg-white rounded-lg p-6 shadow-md">
            <h4 className="font-semibold text-gray-800 text-center mb-4">
              📱 Sua Execução
            </h4>
            
            <div className="bg-gray-100 rounded-lg p-4 text-center relative">
              <video
                ref={videoRef}
                autoPlay
                muted
                playsInline
                className="w-full max-w-xs h-48 object-cover mx-auto rounded-lg bg-black"
              />
              
              {countdown !== null && (
                <div className="absolute inset-0 flex items-center justify-center bg-black bg-opacity-50 rounded-lg">
                  <div className="text-6xl font-bold text-white">{countdown}</div>
                </div>
              )}
            </div>
            
            {/* Controles */}
            <div className="text-center mt-4 space-y-2">
              {!isRecording && currentAttempt?.status !== 'recording' && (
                <button
                  onClick={startRecording}
                  className="px-6 py-3 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors font-semibold"
                >
                  ✋ Fazer Sinal da Letra {currentLetter}
                </button>
              )}
              
              {currentAttempt?.status === 'retry' && (
                <button
                  onClick={retryLetter}
                  className="px-4 py-2 bg-gray-500 text-white rounded-lg hover:bg-gray-600 transition-colors text-sm"
                >
                  🔄 Tentar Novamente
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Feedback */}
      {showFeedback && (
        <div className="mt-6 p-4 bg-white border-l-4 border-blue-500 rounded-lg shadow-sm">
          <p className="text-center font-semibold">{showFeedback}</p>
        </div>
      )}

      {/* Canvas oculto para captura */}
      <canvas ref={canvasRef} className="hidden" />
    </div>
  );
};