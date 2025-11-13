import React, { useState, useEffect } from "react";

interface Animal {
  letter: string;
  name: string;
  emoji: string;
  gifPath: string;
  sound?: string;
  curiosity: string;
}

interface Props {
  onComplete: () => void;
}

const farmAnimals: Animal[] = [
  {
    letter: "A",
    name: "Abelha",
    emoji: "🐝",
    gifPath: "/gifs_letras_libras/letra_A.gif",
    curiosity: "As abelhas fazem o delicioso mel que adoça nossa vida! 🍯"
  },
  {
    letter: "B",
    name: "Boi",
    emoji: "🐂",
    gifPath: "/gifs_letras_libras/letra_B.gif",
    curiosity: "O boi é um animal muito forte que ajuda na fazenda! 💪"
  },
  {
    letter: "C",
    name: "Cavalo",
    emoji: "🐴",
    gifPath: "/gifs_letras_libras/letra_C.gif",
    curiosity: "Os cavalos podem correr até 70 km/h! São super rápidos! 🏃‍♂️"
  },
  {
    letter: "D",
    name: "Dinossauro",
    emoji: "🦕",
    gifPath: "/gifs_letras_libras/letra_D.gif",
    curiosity: "Alguns dinossauros eram gigantes, outros pequenos como galinhas! 🦴"
  },
  {
    letter: "E",
    name: "Elefante",
    emoji: "🐘",
    gifPath: "/gifs_letras_libras/letra_E.gif",
    curiosity: "Os elefantes nunca esquecem e são muito inteligentes! 🧠"
  }
];

export function ActivityVideoIntro({ onComplete }: Props) {
  const [currentAnimal, setCurrentAnimal] = useState(0);
  const [showGif, setShowGif] = useState(false);
  const [showCuriosity, setShowCuriosity] = useState(false);
  const [completedAnimals, setCompletedAnimals] = useState<boolean[]>(new Array(5).fill(false));

  const animal = farmAnimals[currentAnimal];

  const handleStartLesson = () => {
    setShowGif(true);
    setTimeout(() => {
      setShowCuriosity(true);
    }, 2000);
  };

  const handleNextAnimal = () => {
    const newCompleted = [...completedAnimals];
    newCompleted[currentAnimal] = true;
    setCompletedAnimals(newCompleted);
    
    setShowGif(false);
    setShowCuriosity(false);
    
    if (currentAnimal < farmAnimals.length - 1) {
      setCurrentAnimal(currentAnimal + 1);
    } else {
      // Todos os animais foram vistos
      setTimeout(() => {
        onComplete();
      }, 1000);
    }
  };

  const handlePreviousAnimal = () => {
    if (currentAnimal > 0) {
      setShowGif(false);
      setShowCuriosity(false);
      setCurrentAnimal(currentAnimal - 1);
    }
  };

  const handleJumpToAnimal = (index: number) => {
    setShowGif(false);
    setShowCuriosity(false);
    setCurrentAnimal(index);
  };

  const isLastAnimal = currentAnimal === farmAnimals.length - 1;
  const allCompleted = completedAnimals.every(completed => completed);

  return (
    <div className="min-h-screen bg-gradient-to-br from-green-100 via-yellow-50 to-orange-100 p-4">
      {/* Header com Progresso */}
      <div className="max-w-4xl mx-auto mb-6">
        <div className="bg-white rounded-2xl shadow-lg p-4">
          <div className="flex items-center justify-between mb-4">
            <h1 className="text-2xl font-bold text-green-800">
              🐄 Explorando a Fazenda
            </h1>
            <div className="text-sm text-gray-600">
              {currentAnimal + 1} de {farmAnimals.length}
            </div>
          </div>
          
          {/* Barra de progresso com animais */}
          <div className="flex gap-2 justify-center">
            {farmAnimals.map((animal, index) => (
              <button
                key={animal.letter}
                onClick={() => handleJumpToAnimal(index)}
                className={`w-12 h-12 rounded-full flex items-center justify-center text-xl transition-all duration-300 ${
                  index === currentAnimal
                    ? 'bg-green-500 text-white scale-110 shadow-lg'
                    : completedAnimals[index]
                    ? 'bg-green-200 text-green-800 hover:bg-green-300'
                    : 'bg-gray-200 text-gray-500 hover:bg-gray-300'
                }`}
              >
                {completedAnimals[index] ? '✅' : animal.emoji}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Conteúdo Principal */}
      <div className="max-w-4xl mx-auto">
        <div className="bg-white rounded-3xl shadow-xl overflow-hidden">
          {/* Seção do Animal */}
          <div className="bg-gradient-to-r from-green-400 to-green-600 p-8 text-center text-white">
            <div className="text-8xl mb-4">{animal.emoji}</div>
            <h2 className="text-4xl font-bold mb-2">
              Letra {animal.letter} - {animal.name}
            </h2>
            <p className="text-xl opacity-90">
              Vamos aprender o sinal da letra <strong>{animal.letter}</strong>!
            </p>
          </div>

          {/* Área de Conteúdo */}
          <div className="p-8">
            {!showGif ? (
              /* Tela inicial */
              <div className="text-center py-12">
                <div className="text-6xl mb-6">{animal.emoji}</div>
                <h3 className="text-3xl font-bold text-gray-800 mb-4">
                  Conheça a letra <span className="text-green-600">{animal.letter}</span>
                </h3>
                <p className="text-lg text-gray-600 mb-8">
                  {animal.name} começa com a letra {animal.letter}. 
                  Clique no botão para ver como fazer o sinal!
                </p>
                
                <button
                  onClick={handleStartLesson}
                  className="bg-gradient-to-r from-green-500 to-green-600 hover:from-green-600 hover:to-green-700 text-white font-bold py-4 px-8 rounded-2xl text-xl transform hover:scale-105 transition-all duration-300 shadow-lg"
                >
                  🎯 Ver o sinal da letra {animal.letter}
                </button>
              </div>
            ) : (
              /* Tela com GIF e curiosidade */
              <div className="grid md:grid-cols-2 gap-8 items-center">
                {/* GIF do sinal */}
                <div className="text-center">
                  <div className="bg-gray-100 rounded-2xl p-6 mb-4">
                    <img
                      src={animal.gifPath}
                      alt={`Sinal da letra ${animal.letter}`}
                      className="w-full max-w-sm mx-auto rounded-xl"
                      style={{ aspectRatio: '1/1', objectFit: 'cover' }}
                    />
                  </div>
                  <p className="text-lg font-semibold text-gray-700">
                    Sinal da letra <span className="text-green-600 text-2xl">{animal.letter}</span>
                  </p>
                  <p className="text-sm text-gray-500">
                    Pratique fazendo este movimento com suas mãos!
                  </p>
                </div>

                {/* Informações do animal */}
                <div className="space-y-6">
                  <div className="bg-green-50 rounded-2xl p-6 border-2 border-green-200">
                    <div className="flex items-center gap-3 mb-3">
                      <span className="text-3xl">{animal.emoji}</span>
                      <h4 className="text-2xl font-bold text-green-800">
                        {animal.name}
                      </h4>
                    </div>
                    <p className="text-lg text-gray-700">
                      <strong>{animal.name}</strong> começa com a letra <strong className="text-green-600">{animal.letter}</strong>
                    </p>
                  </div>

                  {showCuriosity && (
                    <div className="bg-yellow-50 rounded-2xl p-6 border-2 border-yellow-200 animate-fadeIn">
                      <div className="flex items-start gap-3">
                        <span className="text-2xl">💡</span>
                        <div>
                          <h5 className="font-bold text-yellow-800 mb-2">Você sabia?</h5>
                          <p className="text-yellow-700">{animal.curiosity}</p>
                        </div>
                      </div>
                    </div>
                  )}

                  {showCuriosity && (
                    <div className="flex gap-3">
                      {currentAnimal > 0 && (
                        <button
                          onClick={handlePreviousAnimal}
                          className="flex-1 bg-gray-200 hover:bg-gray-300 text-gray-700 font-semibold py-3 px-6 rounded-xl transition-colors"
                        >
                          ← Anterior
                        </button>
                      )}
                      <button
                        onClick={handleNextAnimal}
                        className="flex-1 bg-gradient-to-r from-green-500 to-green-600 hover:from-green-600 hover:to-green-700 text-white font-bold py-3 px-6 rounded-xl transition-all duration-300 transform hover:scale-105"
                      >
                        {isLastAnimal ? '🎉 Finalizar!' : `Próximo: ${farmAnimals[currentAnimal + 1]?.name} →`}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Resumo final */}
          {allCompleted && (
            <div className="bg-green-100 border-t-4 border-green-500 p-6 text-center">
              <div className="text-4xl mb-3">🎉</div>
              <h3 className="text-xl font-bold text-green-800 mb-2">
                Parabéns! Você conheceu todos os animais da fazenda!
              </h3>
              <p className="text-green-700">
                Agora você sabe os sinais das letras A, B, C, D e E. 
                Que tal treinar com atividades interativas?
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// Adicionar animação CSS
const style = document.createElement('style');
style.textContent = `
  @keyframes fadeIn {
    from { opacity: 0; transform: translateY(10px); }
    to { opacity: 1; transform: translateY(0); }
  }
  .animate-fadeIn {
    animation: fadeIn 0.5s ease-out;
  }
`;
document.head.appendChild(style);