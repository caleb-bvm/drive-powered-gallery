import type { CoverageId } from '@/lib/coverage';
import type { ShapeId } from './shape-data';
import { SymCake, SymCelebration, SymDiamond, SymPerson } from './icons';

/** Every service has a shape, a colour and an icon of its own, the same wherever it appears. The shape turns into `to` under the pointer. */
export const SIGNATURE: Record<CoverageId, { shape: ShapeId; to: ShapeId; tone: 'primary' | 'secondary' | 'tertiary' | 'high'; icon: typeof SymDiamond }> = {
  bodas: { shape: 'clover4', to: 'cookie4', tone: 'primary', icon: SymDiamond },
  xv: { shape: 'cookie12', to: 'clover8', tone: 'tertiary', icon: SymCake },
  eventos: { shape: 'gem', to: 'cookie7', tone: 'secondary', icon: SymCelebration },
  retratos: { shape: 'arch', to: 'pill', tone: 'high', icon: SymPerson },
};
