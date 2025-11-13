import React, { useState, useEffect } from 'react';

interface QuizQuestion {
  correctLetter: string;
  options: string[];
  hint: string;
}

interface ActivityQuizRecognizeSignProps {
  letters: string[];
  questions: QuizQuestion[];
  onComplete?: () => void;
}

export const ActivityQuizRecognizeSign: React.FC<ActivityQuizRecognizeSignProps> = ({
  letters,
  questions,
  onComplete
}) => {
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [selectedAnswer, setSelectedAnswer] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  const [showFeedback, setShowFeedback] = useState(false);
  const [answeredQuestions, setAnsweredQuestions] = useState<Set<number>>(new Set());

  const currentQuestion = questions[currentQuestionIndex];
  const isLastQuestion = currentQuestionIndex === questions.length - 1;
  const isAnswered = answeredQuestions.has(currentQuestionIndex);
  const progress = ((currentQuestionIndex + 1) / questions.length) * 100;

  const handleAnswerSelect = (letter: string) => {
    if (isAnswered) return;
    
    setSelectedAnswer(letter);
    setShowFeedback(true);
    
    const isCorrect = letter === currentQuestion.correctLetter;
    if (isCorrect) {
      setScore(prev => prev + 1);
    }
    
    setAnsweredQuestions(prev => new Set([...prev, currentQuestionIndex]));
    
    // Auto avançar após 2 segundos
    setTimeout(() => {
      if (isLastQuestion) {
        onComplete?.();
      } else {
        nextQuestion();
      }
    }, 2000);
  };

  const nextQuestion = () => {
    setCurrentQuestionIndex(prev => prev + 1);
    setSelectedAnswer(null);
    setShowFeedback(false);
  };

  const getGifUrl = (letter: string) => {
    return `/gifs_letras_libras/letra_${letter}.gif`;
  };

  const getScoreMessage = () => {
    const percentage = (score / questions.length) * 100;
    if (percentage === 100) return "🎉 Perfeito! Você reconhece todos os sinais!";
    if (percentage >= 80) return "🌟 Muito bem! Você está indo ótimo!";
    if (percentage >= 60) return "👍 Bom trabalho! Continue praticando!";
    return "💪 Continue tentando! A prática leva à perfeição!";
  };

  if (currentQuestionIndex >= questions.length) {
    return (
      <div className="max-w-2xl mx-auto p-6 bg-gradient-to-br from-green-50 to-emerald-100 rounded-xl">
        <div className="text-center">
          <h2 className="text-3xl font-bold text-green-800 mb-4">Quiz Concluído!</h2>
          <div className="text-6xl mb-4">🎯</div>
          <p className="text-xl text-green-700 mb-4">
            Você acertou {score} de {questions.length} perguntas
          </p>
          <p className="text-lg text-green-600 mb-6">{getScoreMessage()}</p>
          
          <div className="bg-white rounded-lg p-4 mb-6">
            <div className="flex justify-between items-center">
              <span className="text-gray-600">Pontuação:</span>
              <span className="text-2xl font-bold text-green-600">
                {Math.round((score / questions.length) * 100)}%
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
    <div className="max-w-4xl mx-auto p-6 bg-gradient-to-br from-blue-50 to-indigo-100 rounded-xl">
      {/* Header com progresso */}
      <div className="text-center mb-6">
        <h2 className="text-3xl font-bold text-blue-800 mb-2">🎯 Qual sinal é esse?</h2>
        <p className="text-lg text-blue-600 mb-4">
          Pergunta {currentQuestionIndex + 1} de {questions.length}
        </p>
        
        {/* Barra de progresso */}
        <div className="w-full bg-gray-200 rounded-full h-3 mb-4">
          <div 
            className="bg-blue-500 h-3 rounded-full transition-all duration-500"
            style={{ width: `${progress}%` }}
          ></div>
        </div>
      </div>

      {/* Pergunta */}
      <div className="bg-white rounded-lg p-6 mb-6 shadow-md">
        <div className="text-center mb-6">
          <h3 className="text-xl font-semibold text-gray-800 mb-4">
            Observe o sinal e escolha a letra correta:
          </h3>
          
          {/* GIF do sinal */}
          <div className="bg-gray-100 rounded-lg p-6 inline-block">
            <img
              src={getGifUrl(currentQuestion.correctLetter)}
              alt={`Sinal da letra ${currentQuestion.correctLetter}`}
              className="w-48 h-48 object-contain mx-auto"
              onError={(e) => {
                const target = e.target as HTMLImageElement;
                target.src = `data:image/svg+xml;base64,${btoa(`
                  <svg width="192" height="192" xmlns="http://www.w3.org/2000/svg">
                    <rect width="100%" height="100%" fill="#f3f4f6"/>
                    <text x="50%" y="50%" font-family="Arial" font-size="24" fill="#6b7280" text-anchor="middle" dy="0.3em">
                      Sinal ${currentQuestion.correctLetter}
                    </text>
                  </svg>
                `)}`;
              }}
            />
          </div>
        </div>

        {/* Opções de resposta */}
        <div className="grid grid-cols-3 gap-4 max-w-md mx-auto">
          {currentQuestion.options.map((letter) => (
            <button
              key={letter}
              onClick={() => handleAnswerSelect(letter)}
              disabled={isAnswered}
              className={`
                p-4 rounded-lg text-xl font-bold transition-all duration-300
                ${isAnswered
                  ? letter === currentQuestion.correctLetter
                    ? 'bg-green-500 text-white transform scale-105'
                    : letter === selectedAnswer
                    ? 'bg-red-500 text-white'
                    : 'bg-gray-200 text-gray-400'
                  : 'bg-blue-100 text-blue-800 hover:bg-blue-200 hover:transform hover:scale-105'
                }
                ${!isAnswered ? 'cursor-pointer' : 'cursor-default'}
              `}
            >
              {letter}
            </button>
          ))}
        </div>

        {/* Feedback */}
        {showFeedback && (
          <div className="mt-6 text-center">
            {selectedAnswer === currentQuestion.correctLetter ? (
              <div className="text-green-600">
                <div className="text-4xl mb-2">✅</div>
                <p className="text-lg font-semibold">Correto! Muito bem!</p>
                <p className="text-sm mt-1">{currentQuestion.hint}</p>
              </div>
            ) : (
              <div className="text-red-600">
                <div className="text-4xl mb-2">❌</div>
                <p className="text-lg font-semibold">
                  Ops! A resposta correta é: {currentQuestion.correctLetter}
                </p>
                <p className="text-sm mt-1">{currentQuestion.hint}</p>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Dica */}
      {!showFeedback && (
        <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 text-center">
          <div className="text-yellow-600">
            <span className="text-sm">💡 Dica: {currentQuestion.hint}</span>
          </div>
        </div>
      )}

      {/* Score atual */}
      <div className="text-center text-gray-600 text-sm">
        Pontuação atual: {score} / {currentQuestionIndex + 1}
      </div>
    </div>
  );
};