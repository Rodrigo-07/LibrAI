import { TrailConfig } from "./types";

// FASE 1: FAZENDA (A-E) - TEMÁTICA: ANIMAIS DA FAZENDA
export const fazendaTrail: TrailConfig = {
  id: "fazenda-a-e",
  name: "Fase 1 - Fazenda",
  theme: "FARM",
  type: "ALPHABET",
  mascot: {
    name: "Bidu",
    img: "/mascots/cow.png",
    color: "#8b4513"
  },
  letters: ["A", "B", "C", "D", "E"],
  stages: [
    // ==================== EXPLORAR ====================
    {
      id: "explore",
      name: "Explorar",
      mode: "EXPLORE",
      activities: [
        {
          id: "video-intro-a-e",
          title: "🎥 Conheça os animais da fazenda",
          description: "Assista ao vídeo e descubra as letras A-E com animais da fazenda!",
          bloomLevel: "REMEMBER",
          type: "VIDEO_INTRO",
          payload: {
            videoUrl: "/videos/fazenda-a-e.mp4",
            letters: ["A", "B", "C", "D", "E"],
            animals: [
              { letter: "A", name: "Abelha", emoji: "🐝" },
              { letter: "B", name: "Boi", emoji: "🐂" },
              { letter: "C", name: "Cavalo", emoji: "🐴" },
              { letter: "D", name: "Dinossauro", emoji: "🦕" },
              { letter: "E", name: "Elefante", emoji: "🐘" }
            ]
          }
        }
      ]
    },
    
    // ==================== TREINAR ====================
    {
      id: "train",
      name: "Treinar",
      mode: "TRAIN",
      activities: [
        // ========== 1. LEMBRAR (Remember) ==========
        {
          id: "videos-ines-fazenda",
          title: "🎥 Vídeos INES - Letras da Fazenda",
          description: "Assista aos vídeos oficiais do dicionário INES para cada letra!",
          bloomLevel: "REMEMBER",
          type: "INES_VIDEOS",
          payload: {
            letters: ["A", "B", "C", "D", "E"],
            title: "Vídeos Oficiais - Dicionário INES",
            subtitle: "Aprenda os sinais corretos das letras A-E",
            instructions: [
              "1. Assista ao vídeo de cada letra",
              "2. Observe a configuração da mão",
              "3. Preste atenção na posição e movimento",
              "4. Pratique junto com o vídeo"
            ],
            autoPlay: false,
            showControls: true
          }
        },

        {
          id: "quiz-qual-sinal",
          title: "🎯 Qual sinal é esse?",
          description: "Veja o sinal e escolha a letra correta!",
          bloomLevel: "REMEMBER",
          type: "QUIZ_RECOGNIZE_SIGN",
          payload: {
            letters: ["A", "B", "C", "D", "E"],
            questions: [
              {
                correctLetter: "A",
                options: ["A", "B", "C"],
                hint: "Pense na Abelha! 🐝"
              },
              {
                correctLetter: "B",
                options: ["A", "B", "D"],
                hint: "Pense no Boi! 🐂"
              },
              {
                correctLetter: "C",
                options: ["C", "E", "B"],
                hint: "Pense no Cavalo! 🐴"
              },
              {
                correctLetter: "D",
                options: ["D", "C", "A"],
                hint: "Pense no Dinossauro! 🦕"
              },
              {
                correctLetter: "E",
                options: ["E", "C", "D"],
                hint: "Pense no Elefante! 🐘"
              }
            ]
          }
        },

        // ========== 2. COMPREENDER (Understand) ==========
        {
          id: "associe-imagem-letra-sinal",
          title: "🔗 Imagem → Letra → Sinal",
          description: "Arraste cada animal até a letra correta e veja o sinal!",
          bloomLevel: "UNDERSTAND",
          type: "MATCH_IMAGE_LETTER",
          payload: {
            items: [
              { 
                letter: "A", 
                word: "Abelha", 
                image: "https://storage.needpix.com/rsynced_images/bee-159821_1280.png",
                emoji: "🐝",
                description: "Animal pequeno que faz mel"
              },
              { 
                letter: "B", 
                word: "Boi", 
                image: "https://static.vecteezy.com/system/resources/previews/024/093/295/non_2x/ox-with-ai-generated-free-png.png",
                emoji: "🐂",
                description: "Animal grande da fazenda"
              },
              { 
                letter: "C", 
                word: "Cavalo", 
                image: "https://i.pinimg.com/736x/05/d6/c4/05d6c4309429cb9cb320a26d072488dc.jpg",
                emoji: "🐴",
                description: "Animal que galopa"
              },
              { 
                letter: "D", 
                word: "Dinossauro", 
                image: "https://static.vecteezy.com/system/resources/previews/024/095/551/non_2x/dinosaur-with-ai-generated-free-png.png",
                emoji: "🦕",
                description: "Animal pré-histórico gigante"
              },
              { 
                letter: "E", 
                word: "Elefante", 
                image: "https://static.vecteezy.com/system/resources/previews/024/093/373/non_2x/elephant-with-ai-generated-free-png.png",
                emoji: "🐘",
                description: "Animal com tromba grande"
              }
            ]
          }
        },

        // ========== 3. APLICAR (Apply) ==========
        {
          id: "mostre-o-sinal",
          title: "✋ Mostre o sinal!",
          description: "Use a câmera para fazer o sinal da primeira letra de cada animal!",
          bloomLevel: "APPLY",
          type: "SIGN_LETTER",
          payload: {
            cards: [
              { 
                word: "Abelha", 
                img: "https://storage.needpix.com/rsynced_images/bee-159821_1280.png",
                emoji: "🐝",
                hint: "Mostre a letra A!"
              },
              { 
                word: "Boi", 
                img: "https://static.vecteezy.com/system/resources/previews/024/093/295/non_2x/ox-with-ai-generated-free-png.png",
                emoji: "🐂",
                hint: "Mostre a letra B!"
              },
              { 
                word: "Cavalo", 
                img: "https://i.pinimg.com/736x/05/d6/c4/05d6c4309429cb9cb320a26d072488dc.jpg",
                emoji: "🐴",
                hint: "Mostre a letra C!"
              },
              { 
                word: "Dinossauro", 
                img: "https://static.vecteezy.com/system/resources/previews/024/095/551/non_2x/dinosaur-with-ai-generated-free-png.png",
                emoji: "🦕",
                hint: "Mostre a letra D!"
              },
              { 
                word: "Elefante", 
                img: "https://static.vecteezy.com/system/resources/previews/024/093/373/non_2x/elephant-with-ai-generated-free-png.png",
                emoji: "🐘",
                hint: "Mostre a letra E!"
              }
            ]
          }
        },

        // ========== 4. ANALISAR (Analyze) ==========
        {
          id: "identifique-o-erro",
          title: "🔍 Qual está errado?",
          description: "Observe os sinais e identifique qual está incorreto!",
          bloomLevel: "ANALYZE",
          type: "SPOT_ERROR",
          payload: {
            challenges: [
              {
                correctLetter: "A",
                incorrectExecution: "Dedos muito abertos (deveria ser fechado)",
                options: [
                  { letter: "A", isCorrect: true },
                  { letter: "A", isCorrect: false, error: "Dedos abertos demais" }
                ]
              },
              {
                correctLetter: "C",
                incorrectExecution: "Mão virada para baixo (deveria ser lateral)",
                options: [
                  { letter: "C", isCorrect: true },
                  { letter: "C", isCorrect: false, error: "Orientação da palma errada" }
                ]
              },
              {
                correctLetter: "E",
                incorrectExecution: "Dedos não totalmente dobrados",
                options: [
                  { letter: "E", isCorrect: true },
                  { letter: "E", isCorrect: false, error: "Dedos semi-abertos" }
                ]
              }
            ]
          }
        },

        // ========== 5. AVALIAR (Evaluate) ==========
        {
          id: "compare-seu-sinal",
          title: "📹 Compare seu sinal",
          description: "Grave seu sinal e compare com o modelo correto!",
          bloomLevel: "EVALUATE",
          type: "SELF_REVIEW",
          payload: {
            letters: ["A", "B", "C", "D", "E"],
            instructions: [
              "1. Veja o sinal modelo",
              "2. Grave você fazendo o mesmo sinal",
              "3. Compare lado a lado",
              "4. Avalie: está igual? O que pode melhorar?"
            ],
            criteria: [
              "✓ Configuração da mão correta",
              "✓ Posição da mão (altura e distância)",
              "✓ Orientação da palma",
              "✓ Movimento (se houver)"
            ]
          }
        },

        // ========== 6. CRIAR (Create) ==========
        {
          id: "soletre-palavras",
          title: "🎨 Soletre os animais!",
          description: "Forme o nome completo dos animais usando os sinais!",
          bloomLevel: "CREATE",
          type: "SPELL_WORD",
          payload: {
            words: [
              { 
                word: "BODE", 
                image: "https://static.vecteezy.com/system/resources/previews/022/825/925/non_2x/cute-goat-cartoon-free-png.png",
                emoji: "🐐",
                letters: ["B", "O", "D", "E"]
              },
              { 
                word: "BODE", 
                image: "https://static.vecteezy.com/system/resources/previews/022/825/925/non_2x/cute-goat-cartoon-free-png.png",
                emoji: "🐐",
                letters: ["B", "O", "D", "E"]
              },
              { 
                word: "CABE", 
                image: "https://static.vecteezy.com/system/resources/previews/024/093/295/non_2x/ox-with-ai-generated-free-png.png",
                emoji: "🐂",
                letters: ["C", "A", "B", "E"],
                hint: "Letra C + A + B + E = ?"
              }
            ],
            instructions: [
              "1. Veja a imagem do animal",
              "2. Faça o sinal de cada letra em sequência",
              "3. A IA vai validar cada letra",
              "4. Complete a palavra para ganhar estrelas! ⭐"
            ]
          }
        }
      ]
    }
  ]
};

// FASE 2: FEIRA (F-J) - TEMÁTICA: FRUTAS E ALIMENTOS
export const feiraTrail: TrailConfig = {
  id: "feira-f-j",
  name: "Fase 2 - Feira",
  theme: "FAIR",
  type: "ALPHABET",
  mascot: {
    name: "Frutinha",
    img: "/mascots/fruit.png",
    color: "#ff6347"
  },
  letters: ["F", "G", "H", "I", "J"],
  stages: [
    {
      id: "explore",
      name: "Explorar",
      mode: "EXPLORE",
      activities: [
        {
          id: "video-intro-f-j",
          title: "🎥 Frutas e sabores da feira",
          description: "Conheça as letras F-J com alimentos deliciosos!",
          bloomLevel: "REMEMBER",
          type: "VIDEO_INTRO",
          payload: {
            videoUrl: "/videos/feira-f-j.mp4",
            letters: ["F", "G", "H", "I", "J"]
          }
        }
      ]
    },
    {
      id: "train",
      name: "Treinar",
      mode: "TRAIN",
      activities: [
        {
          id: "faca-o-sinal-feira",
          title: "✋ Sinais da feira",
          description: "Mostre os sinais das letras dos alimentos.",
          bloomLevel: "APPLY",
          type: "SIGN_LETTER",
          payload: {
            cards: [
              { word: "Figo", img: "https://purepng.com/public/uploads/large/purepng.com-figfigficusedible-fruitnutritious-1701527940623il12y.png" },
              { word: "Goiaba", img: "https://static.vecteezy.com/system/resources/previews/029/752/755/non_2x/guava-fruit-transparent-background-free-png.png" },
              { word: "Hortelã", img: "https://static.vecteezy.com/system/resources/previews/027/216/726/non_2x/mint-leaves-isolated-free-png.png" },
              { word: "Inhame", img: "https://www.pngall.com/wp-content/uploads/15/Yam-PNG-Image.png" },
              { word: "Jabuticaba", img: "https://static.vecteezy.com/system/resources/previews/029/752/826/non_2x/jabuticaba-fruit-transparent-background-free-png.png" }
            ]
          }
        }
      ]
    }
  ]
};

// FASE 3: CIDADE (K-O)
export const cidadeTrail: TrailConfig = {
  id: "cidade-k-o",
  name: "Fase 3 - Cidade",
  theme: "CITY",
  type: "ALPHABET",
  mascot: {
    name: "Urbano",
    img: "/mascots/car.png",
    color: "#4169e1"
  },
  letters: ["K", "L", "M", "N", "O"],
  stages: [
    {
      id: "explore",
      name: "Explorar",
      mode: "EXPLORE",
      activities: [
        {
          id: "video-intro-k-o",
          title: "🎥 Letras da cidade",
          description: "Explore as letras K-O com elementos urbanos.",
          bloomLevel: "REMEMBER",
          type: "VIDEO_INTRO",
          payload: {
            videoUrl: "/videos/cidade-k-o.mp4",
            letters: ["K", "L", "M", "N", "O"]
          }
        }
      ]
    },
    {
      id: "train",
      name: "Treinar",
      mode: "TRAIN",
      activities: [
        {
          id: "faca-o-sinal-cidade",
          title: "✋ Sinais da cidade",
          description: "Mostre os sinais das letras dos lugares da cidade.",
          bloomLevel: "APPLY",
          type: "SIGN_LETTER",
          payload: {
            cards: [
              { word: "Lápis", img: "https://img.freepik.com/vetores-gratis/estilo-liso-redondo-do-lapis_78370-7571.jpg" },
              { word: "Mesa", img: "https://png.pngtree.com/png-vector/20230902/ourmid/pngtree-table-cartoon-png-image_9906849.png" },
              { word: "Notebook", img: "https://static.vecteezy.com/system/resources/previews/027/179/391/non_2x/laptop-with-ai-generated-free-png.png" },
              { word: "Óculos", img: "https://static.vecteezy.com/system/resources/thumbnails/027/144/770/small_2x/eyeglasses-isolated-on-transparent-background-free-png.png" }
            ]
          }
        }
      ]
    }
  ]
};

// FASE 4: FLORESTA (P-T)
export const florestaTrail: TrailConfig = {
  id: "floresta-p-t",
  name: "Fase 4 - Floresta",
  theme: "FOREST",
  type: "ALPHABET",
  mascot: {
    name: "Verde",
    img: "/mascots/tree.png",
    color: "#228b22"
  },
  letters: ["P", "Q", "R", "S", "T"],
  stages: [
    {
      id: "explore",
      name: "Explorar",
      mode: "EXPLORE",
      activities: [
        {
          id: "video-intro-p-t",
          title: "🎥 Letras da floresta",
          description: "Descubra as letras P-T com animais e plantas.",
          bloomLevel: "REMEMBER",
          type: "VIDEO_INTRO",
          payload: {
            videoUrl: "/videos/floresta-p-t.mp4",
            letters: ["P", "Q", "R", "S", "T"]
          }
        }
      ]
    },
    {
      id: "train",
      name: "Treinar",
      mode: "TRAIN",
      activities: [
        {
          id: "faca-o-sinal-floresta",
          title: "✋ Sinais da floresta",
          description: "Mostre os sinais das letras dos animais.",
          bloomLevel: "APPLY",
          type: "SIGN_LETTER",
          payload: {
            cards: [
              { word: "Pássaro", img: "https://static.vecteezy.com/system/resources/previews/024/095/803/non_2x/bird-with-ai-generated-free-png.png" },
              { word: "Sapo", img: "https://png.pngtree.com/png-vector/20231108/ourmid/pngtree-frog-cartoon-animal-png-image_10445170.png" },
              { word: "Tartaruga", img: "https://static.vecteezy.com/system/resources/previews/022/825/812/non_2x/cute-turtle-cartoon-free-png.png" }
            ]
          }
        }
      ]
    }
  ]
};

// FASE 5: ESCOLA (U-Z)
export const escolaTrail: TrailConfig = {
  id: "escola-u-z",
  name: "Fase 5 - Escola",
  theme: "SCHOOL",
  type: "ALPHABET",
  mascot: {
    name: "Sapiente",
    img: "/mascots/owl.png",
    color: "#ffa500"
  },
  letters: ["U", "V", "W", "X", "Y", "Z"],
  stages: [
    {
      id: "explore",
      name: "Explorar",
      mode: "EXPLORE",
      activities: [
        {
          id: "video-intro-u-z",
          title: "🎥 Últimas letras do alfabeto",
          description: "Complete o alfabeto com as letras U-Z.",
          bloomLevel: "REMEMBER",
          type: "VIDEO_INTRO",
          payload: {
            videoUrl: "/videos/escola-u-z.mp4",
            letters: ["U", "V", "W", "X", "Y", "Z"]
          }
        }
      ]
    },
    {
      id: "train",
      name: "Treinar",
      mode: "TRAIN",
      activities: [
        {
          id: "faca-o-sinal-escola",
          title: "✋ Complete o alfabeto!",
          description: "Mostre os sinais das últimas letras.",
          bloomLevel: "APPLY",
          type: "SIGN_LETTER",
          payload: {
            cards: [
              { word: "Uva", img: "https://static.vecteezy.com/system/resources/previews/027/216/490/non_2x/grapes-fruit-isolated-free-png.png" },
              { word: "Violão", img: "https://static.vecteezy.com/system/resources/previews/021/665/090/non_2x/acoustic-guitar-isolated-free-png.png" },
              { word: "Xícara", img: "https://static.vecteezy.com/system/resources/previews/009/384/620/non_2x/cup-clipart-design-illustration-free-png.png" },
              { word: "Zebra", img: "https://static.vecteezy.com/system/resources/previews/024/095/488/non_2x/zebra-with-ai-generated-free-png.png" }
            ]
          }
        }
      ]
    }
  ]
};

// Exportar todas as trilhas em ordem
export const alphabetTrails: TrailConfig[] = [
  fazendaTrail,
  feiraTrail,
  cidadeTrail,
  florestaTrail,
  escolaTrail
];
