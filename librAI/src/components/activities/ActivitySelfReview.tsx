import React, { useState, useRef } from 'react';

interface SelfReviewCriteria {
  id: string;
  text: string;
  checked: boolean;
}

interface ActivitySelfReviewProps {
  letters: string[];
  instructions: string[];
  criteria: string[];
  onComplete?: () => void;
}

export const ActivitySelfReview: React.FC<ActivitySelfReviewProps> = ({
  letters,
  instructions,
  criteria,
  onComplete
}) => {
  const [currentLetterIndex, setCurrentLetterIndex] = useState(0);
  const [isRecording, setIsRecording] = useState(false);
  const [hasRecorded, setHasRecorded] = useState(false);
  const [showComparison, setShowComparison] = useState(false);
  const [selfEvaluation, setSelfEvaluation] = useState<SelfReviewCriteria[]>([]);
  const [completedLetters, setCompletedLetters] = useState<Set<string>>(new Set());
  
  const videoRef = useRef<HTMLVideoElement>(null);
  const recordedVideoRef = useRef<HTMLVideoElement>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunks = useRef<Blob[]>([]);

  const currentLetter = letters[currentLetterIndex];
  const isLastLetter = currentLetterIndex === letters.length - 1;
  const progress = ((completedLetters.size) / letters.length) * 100;

  React.useEffect(() => {
    // Inicializar critérios de autoavaliação
    setSelfEvaluation(
      criteria.map((criterion, index) => ({
        id: `criteria-${index}`,
        text: criterion,
        checked: false
      }))
    );
  }, [criteria]);

  React.useEffect(() => {
    // Inicializar câmera
    initializeCamera();
    
    return () => {
      if (videoRef.current?.srcObject) {
        const stream = videoRef.current.srcObject as MediaStream;
        stream.getTracks().forEach(track => track.stop());
      }
    };
  }, []);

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
    }
  };

  const startRecording = () => {
    if (!videoRef.current?.srcObject) return;
    
    const stream = videoRef.current.srcObject as MediaStream;
    mediaRecorderRef.current = new MediaRecorder(stream, {
      mimeType: 'video/webm'
    });
    
    recordedChunks.current = [];
    
    mediaRecorderRef.current.ondataavailable = (event) => {
      if (event.data.size > 0) {
        recordedChunks.current.push(event.data);
      }
    };
    
    mediaRecorderRef.current.onstop = () => {
      const blob = new Blob(recordedChunks.current, { type: 'video/webm' });
      const url = URL.createObjectURL(blob);
      
      if (recordedVideoRef.current) {
        recordedVideoRef.current.src = url;
      }
      
      setHasRecorded(true);
      setShowComparison(true);
    };
    
    mediaRecorderRef.current.start();
    setIsRecording(true);
    
    // Parar automaticamente após 5 segundos
    setTimeout(() => {
      if (mediaRecorderRef.current?.state === 'recording') {
        stopRecording();
      }
    }, 5000);
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current?.state === 'recording') {
      mediaRecorderRef.current.stop();
    }
    setIsRecording(false);
  };

  const handleCriteriaChange = (criteriaId: string, checked: boolean) => {
    setSelfEvaluation(prev => 
      prev.map(item => 
        item.id === criteriaId ? { ...item, checked } : item
      )
    );
  };

  const submitEvaluation = () => {
    const checkedCount = selfEvaluation.filter(item => item.checked).length;
    const totalCount = selfEvaluation.length;
    const score = (checkedCount / totalCount) * 100;
    
    // Marcar como completado
    setCompletedLetters(prev => new Set([...prev, currentLetter]));
    
    // Feedback baseado na autoavaliação
    let message = '';
    if (score === 100) {
      message = '🎉 Perfeito! Seu sinal está excelente!';
    } else if (score >= 75) {
      message = '🌟 Muito bem! Apenas pequenos ajustes!';
    } else if (score >= 50) {
      message = '👍 Bom trabalho! Continue praticando!';
    } else {
      message = '💪 Continue tentando! Vamos melhorar juntos!';
    }
    
    alert(message);
    
    // Avançar para próxima letra ou finalizar
    if (isLastLetter) {
      onComplete?.();
    } else {
      nextLetter();
    }
  };

  const nextLetter = () => {
    setCurrentLetterIndex(prev => prev + 1);
    setHasRecorded(false);
    setShowComparison(false);
    setSelfEvaluation(
      criteria.map((criterion, index) => ({
        id: `criteria-${index}`,
        text: criterion,
        checked: false
      }))
    );
  };

  const retryRecording = () => {
    setHasRecorded(false);
    setShowComparison(false);
    setSelfEvaluation(
      criteria.map((criterion, index) => ({
        id: `criteria-${index}`,
        text: criterion,
        checked: false
      }))
    );
  };

  const getGifUrl = (letter: string) => {
    return `/gifs_letras_libras/letra_${letter}.gif`;
  };

  if (completedLetters.size === letters.length) {
    return (
      <div className="max-w-4xl mx-auto p-6 bg-gradient-to-br from-green-50 to-emerald-100 rounded-xl">
        <div className="text-center">
          <h2 className="text-3xl font-bold text-green-800 mb-4">🎉 Autoavaliação Concluída!</h2>
          <div className="text-6xl mb-4">📹</div>
          <p className="text-xl text-green-700 mb-4">
            Você avaliou todos os {letters.length} sinais!
          </p>
          <p className="text-lg text-green-600 mb-6">
            A autoavaliação é uma ferramenta poderosa para melhorar seus sinais!
          </p>

          <button
            onClick={onComplete}
            className="px-6 py-3 bg-green-500 text-white rounded-lg hover:bg-green-600 transition-colors font-semibold"
          >
            ✅ Continuar
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto p-6 bg-gradient-to-br from-indigo-50 to-purple-100 rounded-xl">
      {/* Header */}
      <div className="text-center mb-6">
        <h2 className="text-3xl font-bold text-indigo-800 mb-2">📹 Compare seu sinal</h2>
        <p className="text-lg text-indigo-600 mb-4">
          Letra {currentLetter} - {currentLetterIndex + 1} de {letters.length}
        </p>
        
        {/* Barra de progresso */}
        <div className="w-full bg-gray-200 rounded-full h-3 mb-4">
          <div 
            className="bg-indigo-500 h-3 rounded-full transition-all duration-500"
            style={{ width: `${progress}%` }}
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
        {/* Lado esquerdo - Modelo oficial */}
        <div className="bg-white rounded-lg p-6 shadow-md">
          <h3 className="text-xl font-semibold text-indigo-800 text-center mb-4">
            🎯 Modelo Oficial - Letra {currentLetter}
          </h3>
          
          <div className="bg-gray-100 rounded-lg p-4 text-center">
            <img
              src={getGifUrl(currentLetter)}
              alt={`Modelo oficial da letra ${currentLetter}`}
              className="w-64 h-64 object-contain mx-auto"
              onError={(e) => {
                const target = e.target as HTMLImageElement;
                target.src = `data:image/svg+xml;base64,${btoa(`
                  <svg width="256" height="256" xmlns="http://www.w3.org/2000/svg">
                    <rect width="100%" height="100%" fill="#f3f4f6"/>
                    <text x="50%" y="45%" font-family="Arial" font-size="24" fill="#6b7280" text-anchor="middle" dy="0.3em">
                      Modelo Oficial
                    </text>
                    <text x="50%" y="65%" font-family="Arial" font-size="18" fill="#6b7280" text-anchor="middle" dy="0.3em">
                      Letra ${currentLetter}
                    </text>
                  </svg>
                `)}`;
              }}
            />
            <p className="text-sm text-gray-600 mt-2">
              Observe a execução correta do sinal
            </p>
          </div>
        </div>

        {/* Lado direito - Sua gravação */}
        <div className="bg-white rounded-lg p-6 shadow-md">
          <h3 className="text-xl font-semibold text-indigo-800 text-center mb-4">
            📱 Sua Execução - Letra {currentLetter}
          </h3>
          
          {!showComparison ? (
            <div className="space-y-4">
              {/* Preview da câmera */}
              <div className="bg-gray-100 rounded-lg p-4 text-center">
                <video
                  ref={videoRef}
                  autoPlay
                  muted
                  playsInline
                  className="w-64 h-64 object-cover mx-auto rounded-lg bg-black"
                />
              </div>
              
              {/* Controles de gravação */}
              <div className="text-center space-y-2">
                {!isRecording && !hasRecorded && (
                  <button
                    onClick={startRecording}
                    className="px-6 py-3 bg-red-500 text-white rounded-lg hover:bg-red-600 transition-colors font-semibold"
                  >
                    🔴 Gravar Sinal
                  </button>
                )}
                
                {isRecording && (
                  <div>
                    <button
                      onClick={stopRecording}
                      className="px-6 py-3 bg-gray-500 text-white rounded-lg hover:bg-gray-600 transition-colors font-semibold mb-2"
                    >
                      ⏹️ Parar Gravação
                    </button>
                    <p className="text-sm text-gray-600">
                      Gravando... (máx. 5 segundos)
                    </p>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Vídeo gravado */}
              <div className="bg-gray-100 rounded-lg p-4 text-center">
                <video
                  ref={recordedVideoRef}
                  controls
                  loop
                  className="w-64 h-64 object-cover mx-auto rounded-lg bg-black"
                />
              </div>
              
              <div className="text-center">
                <button
                  onClick={retryRecording}
                  className="px-4 py-2 bg-gray-500 text-white rounded-lg hover:bg-gray-600 transition-colors text-sm"
                >
                  🔄 Gravar Novamente
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Autoavaliação */}
      {showComparison && (
        <div className="mt-8 bg-white rounded-lg p-6 shadow-md">
          <h3 className="text-xl font-semibold text-gray-800 mb-4">🤔 Avalie seu sinal:</h3>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
            {selfEvaluation.map((criterion) => (
              <label
                key={criterion.id}
                className="flex items-center space-x-3 p-3 rounded-lg border hover:bg-gray-50 cursor-pointer"
              >
                <input
                  type="checkbox"
                  checked={criterion.checked}
                  onChange={(e) => handleCriteriaChange(criterion.id, e.target.checked)}
                  className="w-5 h-5 text-indigo-600 rounded focus:ring-indigo-500"
                />
                <span className="text-gray-700">{criterion.text}</span>
              </label>
            ))}
          </div>
          
          <div className="text-center">
            <button
              onClick={submitEvaluation}
              disabled={selfEvaluation.filter(item => item.checked).length === 0}
              className="px-6 py-3 bg-indigo-500 text-white rounded-lg hover:bg-indigo-600 transition-colors font-semibold disabled:opacity-50 disabled:cursor-not-allowed"
            >
              ✅ Enviar Avaliação
            </button>
          </div>
          
          <p className="text-sm text-gray-500 text-center mt-2">
            Marque os critérios que você considera que seu sinal atendeu
          </p>
        </div>
      )}
    </div>
  );
};