import type { CoverageId } from '@/lib/coverage';
import type { ShapeId } from './shape-data';
import { SymCake, SymCelebration, SymDiamond, SymPerson } from './icons';

/** Every service has a shape, a colour and an icon of its own, the same wherever it appears. The four colours are of one family (tonesOf in m3-scheme.ts), so none stands out. The shape turns into `to` under the pointer. */
export const SIGNATURE: Record<CoverageId, { shape: ShapeId; to: ShapeId; tone: 'tone-1' | 'tone-2' | 'tone-3' | 'tone-4'; icon: typeof SymDiamond }> = {
  bodas: { shape: 'clover4', to: 'cookie4', tone: 'tone-1', icon: SymDiamond },
  xv: { shape: 'cookie12', to: 'clover8', tone: 'tone-2', icon: SymCake },
  eventos: { shape: 'gem', to: 'cookie7', tone: 'tone-3', icon: SymCelebration },
  retratos: { shape: 'arch', to: 'pill', tone: 'tone-4', icon: SymPerson },
};
