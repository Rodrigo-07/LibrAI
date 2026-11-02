import {Easing} from 'remotion';
import {loadFont as loadFredoka} from '@remotion/google-fonts/Fredoka';
import {loadFont as loadPoppins} from '@remotion/google-fonts/Poppins';

export const COLORS = {
  blue: '#1D458D', // azul institucional (PDF)
  yellow: '#F5BE3A', // amarelo (PDF)
  blueLight: '#1C77C3', // azul claro: o PDF repete #1d458d; tom amostrado do swatch/fundo das páginas
  cream: '#F5F1F1', // off-white do fundo
  blueDeep: '#12295A', // variação tonal escura do azul institucional
  white: '#FFFFFF',
};

export const fredoka = loadFredoka('normal', {weights: ['500', '600', '700'], subsets: ['latin', 'latin-ext']}).fontFamily;
export const poppins = loadPoppins('normal', {weights: ['400', '500', '600'], subsets: ['latin', 'latin-ext']}).fontFamily;

export const FPS = 30;
export const W = 1920;
export const H = 1080;
export const sec = (s: number) => Math.round(s * FPS);

export const easeOut = Easing.bezier(0.16, 1, 0.3, 1);
export const easeInOut = Easing.bezier(0.65, 0, 0.35, 1);
export const easeSoft = Easing.bezier(0.33, 1, 0.68, 1);

// Marcos do storyboard (segundos)
export const T = {s1: 0, s2: 10, s3: 20, s4: 35, s5: 47, s6: 65, s7: 75, s8: 83, end: 90};
export const OVERLAP = 20; // frames em que a cena anterior permanece sob a revelação da seguinte
