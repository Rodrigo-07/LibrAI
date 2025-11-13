import React, { useState, useRef } from 'react';

interface MatchItem {
  letter: string;
  word: string;
  image: string;
  emoji: string;
  description: string;
}

interface ActivityMatchImageLetterProps {
  items: MatchItem[];
  onComplete?: () => void;
}

interface DraggedItem {
  type: 'animal' | 'letter';
  data: MatchItem | string;
  index: number;
}

export const ActivityMatchImageLetter: React.FC<ActivityMatchImageLetterProps> = ({
  items,
  onComplete
}) => {
  const [matches, setMatches] = useState<Record<string, MatchItem>>({});
  const [draggedItem, setDraggedItem] = useState<DraggedItem | null>(null);
  const [completedItems, setCompletedItems] = useState<Set<string>>(new Set());
  const [showFeedback, setShowFeedback] = useState<string | null>(null);
  
  const draggedRef = useRef<HTMLDivElement>(null);

  const handleDragStart = (e: React.DragEvent, type: 'animal' | 'letter', data: MatchItem | string, index: number) => {
    setDraggedItem({ type, data, index });
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
  };

  const handleDrop = (e: React.DragEvent, targetLetter: string) => {
    e.preventDefault();
    
    if (!draggedItem) return;

    const sourceItem = draggedItem.type === 'animal' 
      ? draggedItem.data as MatchItem 
      : items.find(item => item.letter === draggedItem.data);

    if (!sourceItem) return;

    // Verificar se é a correspondência correta
    if (sourceItem.letter === targetLetter) {
      setMatches(prev => ({ ...prev, [targetLetter]: sourceItem }));
      setCompletedItems(prev => new Set([...prev, targetLetter]));
      setShowFeedback(`✅ Correto! ${sourceItem.emoji} ${sourceItem.word} começa com ${targetLetter}!`);
      
      setTimeout(() => setShowFeedback(null), 2000);
      
      // Verificar se completou todas
      if (completedItems.size + 1 === items.length) {
        setTimeout(() => onComplete?.(), 1500);
      }
    } else {
      setShowFeedback(`❌ Ops! ${sourceItem.word} não começa com ${targetLetter}. Tente novamente!`);
      setTimeout(() => setShowFeedback(null), 2000);
    }

    setDraggedItem(null);
  };

  const handleRemoveMatch = (letter: string) => {
    setMatches(prev => {
      const newMatches = { ...prev };
      delete newMatches[letter];
      return newMatches;
    });
    setCompletedItems(prev => {
      const newSet = new Set(prev);
      newSet.delete(letter);
      return newSet;
    });
  };

  const getGifUrl = (letter: string) => {
    return `/gifs_letras_libras/letra_${letter}.gif`;
  };

  const progress = (completedItems.size / items.length) * 100;
  const isComplete = completedItems.size === items.length;

  if (isComplete) {
    return (
      <div className="max-w-4xl mx-auto p-6 bg-gradient-to-br from-green-50 to-emerald-100 rounded-xl">
        <div className="text-center">
          <h2 className="text-3xl font-bold text-green-800 mb-4">🎉 Parabéns!</h2>
          <div className="text-6xl mb-4">🔗</div>
          <p className="text-xl text-green-700 mb-4">
            Você associou todas as imagens corretamente!
          </p>
          <p className="text-lg text-green-600 mb-6">
            Agora você conhece a conexão entre os animais e suas letras iniciais!
          </p>
          
          {/* Resumo das associações */}
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4 mb-6">
            {items.map((item) => (
              <div key={item.letter} className="bg-white rounded-lg p-3 shadow-sm">
                <div className="text-2xl mb-1">{item.emoji}</div>
                <div className="text-sm font-semibold">{item.letter} → {item.word}</div>
              </div>
            ))}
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
    <div className="max-w-6xl mx-auto p-6 bg-gradient-to-br from-purple-50 to-pink-100 rounded-xl">
      {/* Header */}
      <div className="text-center mb-6">
        <h2 className="text-3xl font-bold text-purple-800 mb-2">🔗 Imagem → Letra → Sinal</h2>
        <p className="text-lg text-purple-600 mb-4">
          Arraste cada animal até a letra correta e veja o sinal!
        </p>
        
        {/* Barra de progresso */}
        <div className="w-full bg-gray-200 rounded-full h-3 mb-4">
          <div 
            className="bg-purple-500 h-3 rounded-full transition-all duration-500"
            style={{ width: `${progress}%` }}
          ></div>
        </div>
        <p className="text-sm text-gray-600">
          {completedItems.size} de {items.length} associações corretas
        </p>
      </div>

      {/* Feedback */}
      {showFeedback && (
        <div className="mb-6 p-4 bg-white border-l-4 border-blue-500 rounded-lg shadow-sm">
          <p className="text-center font-semibold">{showFeedback}</p>
        </div>
      )}

      {/* Instruções */}
      <div className="bg-white rounded-lg p-4 mb-6 shadow-sm">
        <h3 className="font-semibold text-gray-800 mb-2">📋 Como jogar:</h3>
        <ul className="text-sm text-gray-700 space-y-1">
          <li>1. Arraste um animal da área de animais</li>
          <li>2. Solte na letra correspondente (primeira letra do nome)</li>
          <li>3. Veja o sinal de Libras aparecer quando acertar!</li>
          <li>4. Complete todas as associações para continuar</li>
        </ul>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Área dos animais */}
        <div className="space-y-4">
          <h3 className="text-xl font-semibold text-purple-800 text-center">🐾 Animais da Fazenda</h3>
          <div className="grid grid-cols-2 gap-4">
            {items.map((item, index) => {
              const isUsed = Object.values(matches).some(match => match.letter === item.letter);
              
              return (
                <div
                  key={item.letter}
                  draggable={!isUsed}
                  onDragStart={(e) => handleDragStart(e, 'animal', item, index)}
                  className={`
                    bg-white rounded-lg p-4 shadow-md text-center transition-all duration-300
                    ${isUsed 
                      ? 'opacity-50 grayscale cursor-not-allowed' 
                      : 'hover:scale-105 hover:shadow-lg cursor-grab active:cursor-grabbing'
                    }
                  `}
                >
                  <div className="text-4xl mb-2">{item.emoji}</div>
                  <img
                    src={item.image}
                    alt={item.word}
                    className="w-16 h-16 object-contain mx-auto mb-2"
                    onError={(e) => {
                      const target = e.target as HTMLImageElement;
                      target.style.display = 'none';
                    }}
                  />
                  <h4 className="font-semibold text-gray-800">{item.word}</h4>
                  <p className="text-xs text-gray-600">{item.description}</p>
                </div>
              );
            })}
          </div>
        </div>

        {/* Área das letras e sinais */}
        <div className="space-y-4">
          <h3 className="text-xl font-semibold text-purple-800 text-center">✋ Letras e Sinais</h3>
          <div className="grid grid-cols-2 gap-4">
            {items.map((item) => {
              const match = matches[item.letter];
              const isCompleted = completedItems.has(item.letter);

              return (
                <div
                  key={item.letter}
                  onDragOver={handleDragOver}
                  onDrop={(e) => handleDrop(e, item.letter)}
                  className={`
                    bg-white rounded-lg p-4 shadow-md text-center min-h-[200px] 
                    border-2 border-dashed transition-all duration-300
                    ${match 
                      ? 'border-green-500 bg-green-50' 
                      : 'border-gray-300 hover:border-purple-400'
                    }
                  `}
                >
                  {/* Letra */}
                  <div className="text-4xl font-bold text-purple-600 mb-2">
                    {item.letter}
                  </div>

                  {/* Área de drop ou match */}
                  {match ? (
                    <div className="space-y-2">
                      {/* Animal associado */}
                      <div className="bg-white rounded-lg p-2 border border-green-300">
                        <div className="text-2xl">{match.emoji}</div>
                        <div className="text-sm font-semibold">{match.word}</div>
                      </div>

                      {/* GIF do sinal */}
                      <div className="bg-gray-100 rounded-lg p-2">
                        <img
                          src={getGifUrl(item.letter)}
                          alt={`Sinal da letra ${item.letter}`}
                          className="w-20 h-20 object-contain mx-auto"
                          onError={(e) => {
                            const target = e.target as HTMLImageElement;
                            target.src = `data:image/svg+xml;base64,${btoa(`
                              <svg width="80" height="80" xmlns="http://www.w3.org/2000/svg">
                                <rect width="100%" height="100%" fill="#f3f4f6"/>
                                <text x="50%" y="50%" font-family="Arial" font-size="12" fill="#6b7280" text-anchor="middle" dy="0.3em">
                                  Sinal ${item.letter}
                                </text>
                              </svg>
                            `)}`;
                          }}
                        />
                      </div>

                      {/* Botão para remover */}
                      <button
                        onClick={() => handleRemoveMatch(item.letter)}
                        className="text-xs text-gray-500 hover:text-red-500"
                      >
                        🔄 Trocar
                      </button>
                    </div>
                  ) : (
                    <div className="flex-1 flex items-center justify-center h-32 border-2 border-dashed border-gray-300 rounded-lg">
                      <p className="text-gray-400 text-sm">
                        Arraste um animal aqui
                      </p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};