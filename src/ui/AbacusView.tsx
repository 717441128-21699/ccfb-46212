import type { Abacus as AbacusState, Gesture } from '../core/types';
import { ROD_COUNT } from '../core/abacus';

interface Props {
  abacus: AbacusState;
  unitRod: number;
  /** 玩家当前应操作的档（提示高亮），-1 不高亮 */
  hintRod?: number;
  onGesture: (g: Gesture) => void;
  /** 是否锁定（电脑演示/复盘只读时） */
  locked?: boolean;
}

const W = 1080;
const H = 420;
const MARGIN_X = 40;
const ROD_GAP = (W - MARGIN_X * 2) / (ROD_COUNT - 1);
const BEAM_Y = 210; // 横梁
const TOP_Y = 36;
const BOTTOM_Y = H - 36;
const UPPER_GAP = 46; // 上珠间距
const LOWER_GAP = 34; // 下珠间距
const BEAD_RX = 15;
const BEAD_RY = 11;

function rodX(rod: number): number {
  return MARGIN_X + rod * ROD_GAP;
}

/** 第 idx 颗靠梁上珠（0=最靠近梁）的中心 y */
function upperBeadY(idx: number): number {
  return BEAM_Y - 26 - idx * UPPER_GAP;
}
/** 第 idx 颗靠梁下珠（0=最靠近梁）的中心 y */
function lowerBeadY(idx: number): number {
  return BEAM_Y + 26 + idx * LOWER_GAP;
}
/** 第 idx 颗离梁（靠框）上珠的中心 y */
function upperRestY(idx: number, active: number): number {
  return TOP_Y + (1 - active + idx) * UPPER_GAP - 8;
}
function lowerRestY(idx: number, active: number): number {
  return BOTTOM_Y - (4 - active - idx) * LOWER_GAP + 4;
}

export function AbacusView({ abacus, unitRod, hintRod = -1, onGesture, locked = false }: Props) {
  const clickLower = (rod: number, beadActive: boolean) => {
    if (locked) return;
    if (beadActive) {
      // 点靠梁下珠：拨去一颗
      if (abacus.lower[rod] > 0) onGesture({ rod, lower: -1, upper: 0 });
    } else if (abacus.lower[rod] < 4) {
      // 点离梁下珠：拨上一颗靠梁（下珠至多 4 颗靠梁）
      onGesture({ rod, lower: 1, upper: 0 });
    }
  };
  const clickUpper = (rod: number) => {
    if (locked) return;
    const active = abacus.upper[rod];
    if (active === 0) onGesture({ rod, lower: 0, upper: 1 }); // 拨下一颗顶珠靠梁
    else onGesture({ rod, lower: 0, upper: -1 }); // 拨回
  };

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="abacus-svg"
      role="img"
      aria-label="上二下五算盘"
    >
      {/* 外框 */}
      <rect x={12} y={12} width={W - 24} height={H - 24} rx={10} className="frame" />
      {/* 横梁 */}
      <rect x={12} y={BEAM_Y - 9} width={W - 24} height={18} className="beam" />

      {Array.from({ length: ROD_COUNT }, (_, rod) => {
        const x = rodX(rod);
        const lowerActive = abacus.lower[rod];
        const upperActive = abacus.upper[rod];
        const isHint = rod === hintRod;
        return (
          <g key={rod}>
            {/* 档杆 */}
            <line x1={x} y1={TOP_Y - 6} x2={x} y2={BOTTOM_Y + 6} className="rod" />
            {/* 个位标记 */}
            {rod === unitRod && <circle cx={x} cy={BEAM_Y} r={4} className="unit-dot" />}
            {isHint && <rect x={x - 22} y={20} width={44} height={H - 40} rx={8} className="hint-zone" />}

            {/* 上珠 2 颗 */}
            {[0, 1].map((i) => {
              const active = i < upperActive;
              const y = active ? upperBeadY(i) : upperRestY(i, upperActive);
              return (
                <ellipse
                  key={`u${i}`}
                  cx={x}
                  cy={y}
                  rx={BEAD_RX}
                  ry={BEAD_RY}
                  className={`bead bead-upper ${active ? 'bead-active' : ''}`}
                  onClick={() => clickUpper(rod)}
                >
                  <title>{`第${rod + 1}档 上珠：点击${upperActive === 0 ? '拨下靠梁（+5）' : '拨回离梁（-5）'}`}</title>
                </ellipse>
              );
            })}

            {/* 下珠 5 颗（最多 4 颗靠梁，第 5 颗常驻底框） */}
            {[0, 1, 2, 3, 4].map((i) => {
              const active = i < lowerActive;
              const y = active ? lowerBeadY(i) : lowerRestY(i, lowerActive);
              return (
                <ellipse
                  key={`l${i}`}
                  cx={x}
                  cy={y}
                  rx={BEAD_RX - 1}
                  ry={BEAD_RY - 1}
                  className={`bead bead-lower ${active ? 'bead-active' : ''}`}
                  onClick={() => clickLower(rod, active)}
                >
                  <title>
                    {active
                      ? `第${rod + 1}档 靠梁下珠：点击拨去（-1）`
                      : `第${rod + 1}档 离梁下珠：点击拨上靠梁（+1）`}
                  </title>
                </ellipse>
              );
            })}

            {/* 档号 */}
            <text x={x} y={H - 16} textAnchor="middle" className="rod-label">
              {rod + 1}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
