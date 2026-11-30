import type { Gesture } from './types';

export function gestureText(g: Gesture): string {
  const parts: string[] = [];
  if (g.lower > 0) parts.push(`拨上下珠×${g.lower}`);
  if (g.lower < 0) parts.push(`拨去下珠×${-g.lower}`);
  if (g.upper > 0) parts.push(`拨上上珠×${g.upper}`);
  if (g.upper < 0) parts.push(`拨去上珠×${-g.upper}`);
  return `第${g.rod + 1}档 ` + parts.join('，');
}
