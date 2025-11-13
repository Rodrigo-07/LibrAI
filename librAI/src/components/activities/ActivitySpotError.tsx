import React, { useState } from 'react';

interface ErrorOption {
  letter: string;
  isCorrect: boolean;
  error?: string;
}

interface ErrorChallenge {
  correctLetter: string;
  incorrectExecution: string;
  options: ErrorOption[];
}

interface ActivitySpotErrorProps {
  challenges: ErrorChallenge[];
  onComplete?: () => void;
}

export const ActivitySpotError: React.FC<ActivitySpotErrorProps> = ({
  challenges,
  onComplete
}) => {
  const [currentChallengeIndex, setCurrentChallengeIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState<ErrorOption | null>(null);
  const [showFeedback, setShowFeedback] = useState(false);
  const [score, setScore] = useState(0);
  const [answeredChallenges, setAnsweredChallenges] = useState<Set<number>>(new Set());

  const currentChallenge = challenges[currentChallengeIndex];
  const isLastChallenge = currentChallengeIndex === challenges.length - 1;
  const isAnswered = answeredChallenges.has(currentChallengeIndex);
  const progress = ((currentChallengeIndex + 1) / challenges.length) * 100;

  const handleOptionSelect = (option: ErrorOption) => {
    if (isAnswered) return;
    
    setSelectedOption(option);
    setShowFeedback(true);
    
    if (option.isCorrect) {
      setScore(prev => prev + 1);
    }
    
    setAnsweredChallenges(prev => new Set([...prev, currentChallengeIndex]));
    
    // Auto avançar após 3 segundos
    setTimeout(() => {
      if (isLastChallenge) {
        onComplete?.();
      } else {
        nextChallenge();
      }
    }, 3000);
  };

  const nextChallenge = () => {
    setCurrentChallengeIndex(prev => prev + 1);
    setSelectedOption(null);
    setShowFeedback(false);
  };

  const getGifUrl = (letter: string) => {
    return `/gifs_letras_libras/letra_${letter}.gif`;
  };

  const getScoreMessage = () => {
    const percentage = (score / challenges.length) * 100;
    if (percentage === 100) return "🎉 Excelente! Você tem um olho clínico!";
    if (percentage >= 80) return "🌟 Muito bem! Você identifica bem os erros!";
    if (percentage >= 60) return "👍 Bom trabalho! Continue observando!";
    return "💪 Continue praticando! A observação melhora com o tempo!";
  };

  if (currentChallengeIndex >= challenges.length) {
    return (
      <div className="max-w-2xl mx-auto p-6 bg-gradient-to-br from-green-50 to-emerald-100 rounded-xl">
        <div className="text-center">
          <h2 className="text-3xl font-bold text-green-800 mb-4">Análise Concluída!</h2>
          <div className="text-6xl mb-4">🔍</div>
          <p className="text-xl text-green-700 mb-4">
            Você identificou {score} de {challenges.length} execuções corretas
          </p>
          <p className="text-lg text-green-600 mb-6">{getScoreMessage()}</p>
          
          <div className="bg-white rounded-lg p-4 mb-6">
            <div className="flex justify-between items-center">
              <span className="text-gray-600">Precisão:</span>
              <span className="text-2xl font-bold text-green-600">
                {Math.round((score / challenges.length) * 100)}%
              </span>
            </div>
          </div>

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
    <div className="max-w-4xl mx-auto p-6 bg-gradient-to-br from-orange-50 to-red-100 rounded-xl">
      {/* Header */}
      <div className="text-center mb-6">
        <h2 className="text-3xl font-bold text-orange-800 mb-2">🔍 Qual está errado?</h2>
        <p className="text-lg text-orange-600 mb-4">
          Desafio {currentChallengeIndex + 1} de {challenges.length}
        </p>
        
        {/* Barra de progresso */}
        <div className="w-full bg-gray-200 rounded-full h-3 mb-4">
          <div 
            className="bg-orange-500 h-3 rounded-full transition-all duration-500"
            style={{ width: `${progress}%` }}
          ></div>
        </div>
      </div>

      {/* Instruções */}
      <div className="bg-white rounded-lg p-4 mb-6 shadow-sm">
        <h3 className="font-semibold text-gray-800 mb-2">📋 Missão:</h3>
        <div className="text-sm text-gray-700 space-y-1">
          <p><strong>Letra:</strong> {currentChallenge.correctLetter}</p>
          <p><strong>Problema identificado:</strong> {currentChallenge.incorrectExecution}</p>
          <p><strong>Sua tarefa:</strong> Compare as execuções abaixo e identifique qual está <span className="text-red-600 font-semibold">correta</span>!</p>
        </div>
      </div>

      {/* Comparação de execuções */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {currentChallenge.options.map((option, index) => (
          <div
            key={index}
            onClick={() => handleOptionSelect(option)}
            className={`
              bg-white rounded-lg p-6 shadow-md cursor-pointer transition-all duration-300
              ${isAnswered
                ? selectedOption === option
                  ? option.isCorrect
                    ? 'bg-green-100 border-2 border-green-500 transform scale-105'
                    : 'bg-red-100 border-2 border-red-500'
                  : option.isCorrect && selectedOption && !selectedOption.isCorrect
                    ? 'bg-green-50 border-2 border-green-300'
                    : 'bg-gray-50 border border-gray-200'
                : 'hover:bg-gray-50 hover:shadow-lg hover:transform hover:scale-102 border-2 border-transparent hover:border-orange-200'
              }
              ${!isAnswered ? 'cursor-pointer' : 'cursor-default'}
            `}
          >
            <div className="text-center">
              <h3 className="text-xl font-semibold text-gray-800 mb-4">
                Execução {String.fromCharCode(65 + index)}
              </h3>
              
              {/* GIF do sinal */}
              <div className="bg-gray-100 rounded-lg p-4 mb-4">
                <img
                  src={getGifUrl(option.letter)}
                  alt={`Execução ${String.fromCharCode(65 + index)} da letra ${option.letter}`}
                  className="w-32 h-32 object-contain mx-auto"
                  onError={(e) => {
                    const target = e.target as HTMLImageElement;
                    target.src = `data:image/svg+xml;base64,${btoa(`
                      <svg width="128" height="128" xmlns="http://www.w3.org/2000/svg">
                        <rect width="100%" height="100%" fill="#f3f4f6"/>
                        <text x="50%" y="45%" font-family="Arial" font-size="16" fill="#6b7280" text-anchor="middle" dy="0.3em">
                          Execução ${String.fromCharCode(65 + index)}
                        </text>
                        <text x="50%" y="65%" font-family="Arial" font-size="12" fill="#6b7280" text-anchor="middle" dy="0.3em">
                          Letra ${option.letter}
                        </text>
                      </svg>
                    `)}`;
                  }}
                />
              </div>

              {/* Status da execução */}
              <div className={`
                p-3 rounded-lg text-sm font-medium
                ${option.isCorrect 
                  ? 'bg-green-50 text-green-700 border border-green-200' 
                  : 'bg-red-50 text-red-700 border border-red-200'
                }
              `}>
                {option.isCorrect ? (
                  <div>
                    <div className="text-green-600 text-lg mb-1">✅</div>
                    <p>Execução correta</p>
                  </div>
                ) : (
                  <div>
                    <div className="text-red-600 text-lg mb-1">❌</div>
                    <p>Execução incorreta</p>
                    {option.error && (
                      <p className="text-xs mt-1 opacity-75">{option.error}</p>
                    )}
                  </div>
                )}
              </div>

              {/* Feedback após resposta */}
              {isAnswered && selectedOption === option && (
                <div className="mt-4 p-3 rounded-lg">
                  {option.isCorrect ? (
                    <div className="text-green-600">
                      <div className="text-2xl mb-2">🎯</div>
                      <p className="font-semibold">Perfeito!</p>
                      <p className="text-sm">Você identificou a execução correta!</p>
                    </div>
                  ) : (
                    <div className="text-red-600">
                      <div className="text-2xl mb-2">🤔</div>
                      <p className="font-semibold">Não é essa!</p>
                      <p className="text-sm">Esta execução tem o problema: {option.error}</p>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Dicas de análise */}
      {!showFeedback && (
        <div className="mt-6 bg-yellow-50 border border-yellow-200 rounded-lg p-4">
          <h4 className="font-semibold text-yellow-800 mb-2">🧠 Dicas de Análise:</h4>
          <ul className="text-sm text-yellow-700 space-y-1">
            <li>• Observe a <strong>configuração dos dedos</strong></li>
            <li>• Verifique a <strong>orientação da palma</strong></li>
            <li>• Analise a <strong>posição da mão</strong> (altura e distância)</li>
            <li>• Compare com o que você sabe sobre a letra {currentChallenge.correctLetter}</li>
          </ul>
        </div>
      )}

      {/* Score atual */}
      <div className="text-center text-gray-600 text-sm mt-4">
        Acertos: {score} / {currentChallengeIndex + 1}
      </div>
    </div>
  );
};