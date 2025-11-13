import React, { useState } from 'react';
import { InesVideoPlayer } from '../components/activities/InesVideoPlayer';
import { InesVideosActivity } from '../components/activities/InesVideosActivity';
import { useInesVideos } from '../hooks/useInesVideos';

export const ExemploInesPage: React.FC = () => {
  const [selectedLetter, setSelectedLetter] = useState('A');
  const [mode, setMode] = useState<'single' | 'multiple' | 'activity'>('single');
  
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
  const { loadLetterVideo, loadWordVideo, getVideoUrl } = useInesVideos();

  const handleTestVideo = async () => {
    try {
      const video = await loadLetterVideo('A');
      console.log('Teste do vídeo da letra A:', video);
      alert(`Vídeo da letra A: ${video.available ? 'Disponível' : 'Não disponível'}`);
    } catch (error) {
      console.error('Erro no teste:', error);
      alert('Erro ao testar o vídeo');
    }
  };

  const handleTestWord = async () => {
    try {
      const video = await loadWordVideo('casa');
      console.log('Teste do vídeo da palavra "casa":', video);
      alert(`Vídeo da palavra "casa": ${video.available ? 'Disponível' : 'Não disponível'}`);
    } catch (error) {
      console.error('Erro no teste:', error);
      alert('Erro ao testar o vídeo da palavra');
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 p-8">
      <div className="max-w-6xl mx-auto">
        <h1 className="text-4xl font-bold text-center mb-8 text-blue-800">
          🎥 Exemplo - Dicionário INES de Libras
        </h1>

        {/* Controls */}
        <div className="bg-white rounded-lg p-6 mb-8 shadow-md">
          <h2 className="text-xl font-semibold mb-4">Controles de Teste</h2>
          
          <div className="flex flex-wrap gap-4 mb-4">
            <button
              onClick={() => setMode('single')}
              className={`px-4 py-2 rounded-lg ${
                mode === 'single' ? 'bg-blue-500 text-white' : 'bg-gray-200 text-gray-700'
              }`}
            >
              Vídeo Individual
            </button>
            <button
              onClick={() => setMode('multiple')}
              className={`px-4 py-2 rounded-lg ${
                mode === 'multiple' ? 'bg-blue-500 text-white' : 'bg-gray-200 text-gray-700'
              }`}
            >
              Múltiplos Vídeos
            </button>
            <button
              onClick={() => setMode('activity')}
              className={`px-4 py-2 rounded-lg ${
                mode === 'activity' ? 'bg-blue-500 text-white' : 'bg-gray-200 text-gray-700'
              }`}
            >
              Atividade Completa
            </button>
          </div>

          <div className="flex flex-wrap gap-2 mb-4">
            <button
              onClick={handleTestVideo}
              className="px-4 py-2 bg-green-500 text-white rounded-lg hover:bg-green-600"
            >
              🧪 Testar Letra A
            </button>
            <button
              onClick={handleTestWord}
              className="px-4 py-2 bg-purple-500 text-white rounded-lg hover:bg-purple-600"
            >
              🧪 Testar Palavra "casa"
            </button>
          </div>

          {mode === 'single' && (
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Selecionar Letra:
              </label>
              <select
                value={selectedLetter}
                onChange={(e) => setSelectedLetter(e.target.value)}
                className="border border-gray-300 rounded-md px-3 py-2"
              >
                {alphabet.map((letter) => (
                  <option key={letter} value={letter}>
                    {letter}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {/* Content */}
        <div className="bg-white rounded-lg p-6 shadow-md">
          {mode === 'single' && (
            <div>
              <h3 className="text-lg font-semibold mb-4">
                Vídeo da Letra {selectedLetter}
              </h3>
              <InesVideoPlayer
                letter={selectedLetter}
                onVideoLoad={(available) => 
                  console.log(`Letra ${selectedLetter}: ${available ? 'Disponível' : 'Não disponível'}`)
                }
                onError={(error) => console.error('Erro no vídeo:', error)}
              />
            </div>
          )}

          {mode === 'multiple' && (
            <div>
              <h3 className="text-lg font-semibold mb-4">
                Vídeos das Letras A-E
              </h3>
              <InesVideoPlayer
                letters={['A', 'B', 'C', 'D', 'E']}
                onVideoLoad={(available) => 
                  console.log(`Vídeos A-E: ${available ? 'Alguns disponíveis' : 'Nenhum disponível'}`)
                }
                onError={(error) => console.error('Erro nos vídeos:', error)}
              />
            </div>
          )}

          {mode === 'activity' && (
            <div>
              <InesVideosActivity
                letters={['A', 'B', 'C', 'D', 'E']}
                title="Vídeos INES - Letras da Fazenda"
                subtitle="Aprenda os sinais corretos das letras A-E"
                instructions={[
                  "1. Assista ao vídeo de cada letra",
                  "2. Observe a configuração da mão",
                  "3. Preste atenção na posição e movimento",
                  "4. Pratique junto com o vídeo"
                ]}
                onComplete={() => alert('Atividade concluída! 🎉')}
              />
            </div>
          )}
        </div>

        {/* Info */}
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-6 mt-8">
          <h3 className="font-semibold text-blue-800 mb-2">📋 Informações da Implementação</h3>
          <div className="text-blue-700 text-sm space-y-2">
            <p><strong>URL Base:</strong> https://dicionario.ines.gov.br/public/media/palavras/videos</p>
            <p><strong>Padrão da URL:</strong> {'{letra}'}Sm_Prog001.mp4 (exemplo: aSm_Prog001.mp4)</p>
            <p><strong>Funcionalidades:</strong></p>
            <ul className="ml-4 list-disc">
              <li>Requisições GET para verificar disponibilidade dos vídeos</li>
              <li>Carregamento individual ou em lote</li>
              <li>Componentes React reutilizáveis</li>
              <li>Hook customizado para gerenciamento de estado</li>
              <li>Atividades interativas integradas</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
};