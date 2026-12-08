import React, { useEffect, useRef, useState } from 'react';
import { Check, Palette, RotateCcw, UserCheck, X } from 'lucide-react';
import {
  CapeStyleId,
  DEFAULT_PLAYER_APPEARANCE,
  FaceAccessoryId,
  FacialHairStyleId,
  HairStyleId,
  HatStyleId,
  PlayerAppearance,
} from '../game/types';

interface CharacterEditorModalProps {
  appearance: PlayerAppearance;
  onSave: (next: PlayerAppearance) => void;
  onClose?: () => void;
  embedded?: boolean;
}

const HAIR_STYLES: { id: HairStyleId; label: string }[] = [
  { id: 'short', label: 'Короткая' },
  { id: 'spiky', label: 'Ежик' },
  { id: 'long', label: 'Длинная' },
  { id: 'bob', label: 'Каре' },
  { id: 'mohawk', label: 'Ирокез' },
  { id: 'bald', label: 'Без волос' },
];

const HAT_STYLES: { id: HatStyleId; label: string }[] = [
  { id: 'none', label: 'Нет' },
  { id: 'cap', label: 'Кепка' },
  { id: 'beanie', label: 'Шапка' },
  { id: 'bandana', label: 'Бандана' },
  { id: 'straw', label: 'Соломенная' },
  { id: 'crown', label: 'Корона' },
  { id: 'viking', label: 'Викинг' },
  { id: 'wizard', label: 'Шляпа мага' },
  { id: 'ushanka', label: 'Ушанка' },
  { id: 'hood', label: 'Капюшон' },
];

const FACE_ACCESSORIES: { id: FaceAccessoryId; label: string }[] = [
  { id: 'none', label: 'Нет' },
  { id: 'glasses', label: 'Очки' },
  { id: 'shades', label: 'Тёмные' },
  { id: 'visor', label: 'Визор' },
  { id: 'mask', label: 'Маска' },
  { id: 'eyepatch', label: 'Повязка' },
  { id: 'monocle', label: 'Монокль' },
  { id: 'scar', label: 'Шрам' },
];

const CAPE_STYLES: { id: CapeStyleId; label: string }[] = [
  { id: 'none', label: 'Нет' },
  { id: 'short', label: 'Короткий' },
  { id: 'royal', label: 'Длинный' },
  { id: 'tattered', label: 'Рваный' },
  { id: 'scarf', label: 'Шарф' },
  { id: 'wings', label: 'Крылья' },
  { id: 'quiver', label: 'Колчан' },
];

const FACIAL_HAIR_STYLES: { id: FacialHairStyleId; label: string }[] = [
  { id: 'none', label: 'Нет' },
  { id: 'stubble', label: 'Щетина' },
  { id: 'mustache', label: 'Усы' },
  { id: 'goatee', label: 'Эспаньолка' },
  { id: 'beard', label: 'Борода' },
  { id: 'viking', label: 'Длинная' },
];

const SKIN_SWATCHES = ['#f5d0b5', '#eab88f', '#d49a6a', '#a66e43', '#6b4226', '#cbd5e1'];
const HAIR_SWATCHES = ['#4b311c', '#1c1917', '#b45309', '#facc15', '#991b1b', '#e2e8f0', '#7c3aed'];
const EYE_SWATCHES = ['#1f2937', '#2563eb', '#16a34a', '#7c3aed', '#b45309', '#dc2626'];
const CLOTH_SWATCHES = ['#2d6a4f', '#1d4ed8', '#b91c1c', '#7c2d12', '#6d28d9', '#334155', '#d97706', '#e2e8f0'];

export const CharacterEditorModal: React.FC<CharacterEditorModalProps> = ({
  appearance,
  onSave,
  onClose,
  embedded = false,
}) => {
  const [draft, setDraft] = useState<PlayerAppearance>(() => ({
    ...DEFAULT_PLAYER_APPEARANCE,
    ...appearance,
  }));
  const [viewAngle, setViewAngle] = useState<'front' | 'side' | 'back'>('front');
  const [savedToast, setSavedToast] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    setDraft({ ...DEFAULT_PLAYER_APPEARANCE, ...appearance });
  }, [appearance]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf = 0;
    const draw = (time: number) => {
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      const bg = ctx.createRadialGradient(w / 2, h * 0.48, 20, w / 2, h * 0.5, w * 0.72);
      bg.addColorStop(0, 'rgba(16, 185, 129, 0.14)');
      bg.addColorStop(1, 'rgba(9, 9, 11, 0.94)');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.beginPath();
      ctx.ellipse(w / 2, h - 24, 44, 10, 0, 0, Math.PI * 2);
      ctx.fill();

      const bob = Math.sin(time * 0.003) * 2.2;
      const cx = w / 2;
      const baseY = h - 30 + bob;

      const hatStyle = draft.hatStyle || 'none';
      const hatColor = draft.hatColor || '#92400e';
      const faceAcc = draft.faceAccessory || 'none';
      const faceAccColor = draft.faceAccessoryColor || '#18181b';
      const capeStyle = draft.capeStyle || 'none';
      const capeColor = draft.capeColor || '#991b1b';
      const facialHair = draft.facialHairStyle || 'none';

      const drawBox = (x: number, y: number, bw: number, bh: number, fill: string, shade = 0.12) => {
        ctx.fillStyle = fill;
        ctx.fillRect(Math.round(x), Math.round(y), Math.round(bw), Math.round(bh));
        ctx.fillStyle = `rgba(0,0,0,${shade})`;
        ctx.fillRect(
          Math.round(x + bw - Math.max(3, bw * 0.14)),
          Math.round(y),
          Math.max(3, bw * 0.14),
          Math.round(bh),
        );
        ctx.strokeStyle = 'rgba(0,0,0,0.28)';
        ctx.lineWidth = 1;
        ctx.strokeRect(Math.round(x) + 0.5, Math.round(y) + 0.5, Math.round(bw) - 1, Math.round(bh) - 1);
      };

      const drawHatFrontOrBack = (hx: number, hy: number, isBack: boolean) => {
        if (hatStyle === 'cap') {
          drawBox(hx - 2, hy - 7, 44, 14, hatColor);
          if (!isBack) drawBox(hx - 2, hy + 3, 44, 5, '#18181b');
        } else if (hatStyle === 'beanie') {
          drawBox(hx - 2, hy - 9, 44, 17, hatColor);
          drawBox(cx - 5, hy - 14, 10, 6, '#e2e8f0');
        } else if (hatStyle === 'bandana') {
          drawBox(hx - 2, hy + 2, 44, 10, hatColor);
          if (isBack) drawBox(cx - 4, hy + 10, 8, 12, hatColor);
        } else if (hatStyle === 'straw') {
          drawBox(hx - 10, hy + 1, 60, 6, hatColor);
          drawBox(hx - 1, hy - 10, 42, 12, hatColor);
          drawBox(hx - 1, hy - 2, 42, 4, '#991b1b');
        } else if (hatStyle === 'crown') {
          drawBox(hx - 1, hy - 3, 42, 8, '#facc15');
          drawBox(hx + 2, hy - 11, 7, 9, '#facc15');
          drawBox(cx - 4, hy - 13, 8, 11, '#facc15');
          drawBox(hx + 31, hy - 11, 7, 9, '#facc15');
          drawBox(cx - 2, hy - 9, 4, 4, '#ef4444');
        } else if (hatStyle === 'viking') {
          drawBox(hx - 2, hy - 6, 44, 14, '#71717a');
          if (!isBack) drawBox(cx - 3, hy - 6, 6, 14, '#52525b');
          drawBox(hx - 10, hy - 13, 8, 11, '#f8fafc');
          drawBox(hx + 42, hy - 13, 8, 11, '#f8fafc');
        } else if (hatStyle === 'wizard') {
          drawBox(hx - 10, hy + 1, 60, 6, hatColor);
          drawBox(hx + 4, hy - 8, 32, 10, hatColor);
          drawBox(hx + 10, hy - 16, 20, 9, hatColor);
          drawBox(hx + 15, hy - 22, 10, 7, hatColor);
          drawBox(hx + 4, hy - 2, 32, 3, '#facc15');
        } else if (hatStyle === 'ushanka') {
          drawBox(hx - 2, hy - 8, 44, 16, hatColor);
          if (!isBack) drawBox(hx + 5, hy - 2, 30, 10, '#d4d4d8');
          drawBox(hx - 6, hy + 5, 8, 20, hatColor);
          drawBox(hx + 38, hy + 5, 8, 20, hatColor);
        } else if (hatStyle === 'hood') {
          drawBox(hx - 4, hy - 5, 48, 14, hatColor);
          drawBox(hx - 4, hy + 7, 8, 34, hatColor);
          drawBox(hx + 36, hy + 7, 8, 34, hatColor);
          if (isBack) drawBox(hx - 2, hy - 2, 44, 42, hatColor);
        }
      };

      const drawBackAccessoryFrontOrBack = (isBack: boolean) => {
        if (capeStyle === 'none') return;
        if (capeStyle === 'wings') {
          const flutter = Math.sin(time * 0.005) * 3;
          drawBox(cx - 56, baseY - 130 + flutter, 30, 56, capeColor, 0.18);
          drawBox(cx + 26, baseY - 130 - flutter, 30, 56, capeColor, 0.18);
          return;
        }
        if (capeStyle === 'scarf') {
          drawBox(cx - 26, baseY - 132, 52, 11, capeColor, 0.12);
          if (isBack) {
            drawBox(cx + 6, baseY - 122, 12, 32, capeColor, 0.16);
          } else {
            drawBox(cx - 18, baseY - 122, 11, 24, capeColor, 0.12);
          }
          return;
        }
        if (capeStyle === 'quiver') {
          if (isBack) {
            drawBox(cx + 2, baseY - 124, 14, 42, capeColor, 0.2);
            drawBox(cx + 5, baseY - 134, 3, 12, '#d4d4d8');
            drawBox(cx + 10, baseY - 136, 3, 14, '#f8fafc');
          } else {
            drawBox(cx + 12, baseY - 134, 8, 14, capeColor, 0.25);
          }
          return;
        }
        const capeH = capeStyle === 'short' ? 54 : capeStyle === 'tattered' ? 76 : 92;
        drawBox(cx - 27, baseY - 128, 54, capeH, capeColor, isBack ? 0.14 : 0.28);
        if (isBack && capeStyle === 'tattered') {
          ctx.fillStyle = '#09090b';
          ctx.fillRect(cx - 14, baseY - 128 + capeH - 10, 8, 12);
          ctx.fillRect(cx + 6, baseY - 128 + capeH - 12, 8, 14);
        }
      };

      if (viewAngle === 'front' || viewAngle === 'back') {
        if (viewAngle === 'front') drawBackAccessoryFrontOrBack(false);

        // Legs + Boots
        drawBox(cx - 22, baseY - 22, 20, 22, draft.shoesColor);
        drawBox(cx + 2, baseY - 22, 20, 22, draft.shoesColor);
        drawBox(cx - 22, baseY - 68, 20, 46, draft.pantsColor);
        drawBox(cx + 2, baseY - 68, 20, 46, draft.pantsColor);

        // Torso + Belt
        drawBox(cx - 24, baseY - 128, 48, 60, draft.shirtColor);
        drawBox(cx - 25, baseY - 76, 50, 9, '#5c3a1e');

        if (viewAngle === 'back') drawBackAccessoryFrontOrBack(true);

        // Arms
        drawBox(cx - 42, baseY - 128, 16, 30, draft.shirtColor);
        drawBox(cx - 42, baseY - 98, 16, 26, draft.skinColor);
        drawBox(cx + 26, baseY - 128, 16, 30, draft.shirtColor);
        drawBox(cx + 26, baseY - 98, 16, 26, draft.skinColor);

        if (viewAngle === 'front' && draft.hairStyle === 'long') {
          drawBox(cx - 22, baseY - 170, 44, 52, draft.hairColor, 0.22);
        }

        const hx = cx - 20;
        const hy = baseY - 170;
        drawBox(hx, hy, 40, 40, draft.skinColor);

        if (viewAngle === 'front') {
          ctx.fillStyle = '#f8fafc';
          ctx.fillRect(cx - 12, hy + 16, 8, 6);
          ctx.fillRect(cx + 4, hy + 16, 8, 6);
          ctx.fillStyle = draft.eyeColor;
          ctx.fillRect(cx - 10, hy + 17, 5, 5);
          ctx.fillRect(cx + 6, hy + 17, 5, 5);
          ctx.fillStyle = 'rgba(0,0,0,0.22)';
          ctx.fillRect(cx - 5, hy + 29, 10, 2);

          if (facialHair === 'mustache') {
            drawBox(cx - 9, hy + 24, 18, 4, draft.hairColor);
          } else if (facialHair === 'goatee') {
            drawBox(cx - 8, hy + 24, 16, 4, draft.hairColor);
            drawBox(cx - 5, hy + 31, 10, 9, draft.hairColor);
          } else if (facialHair === 'beard') {
            drawBox(cx - 14, hy + 24, 28, 17, draft.hairColor);
          } else if (facialHair === 'stubble') {
            ctx.fillStyle = 'rgba(24,24,27,0.22)';
            ctx.fillRect(cx - 14, hy + 25, 28, 15);
          } else if (facialHair === 'viking') {
            drawBox(cx - 15, hy + 23, 30, 17, draft.hairColor);
            drawBox(cx - 6, hy + 39, 12, 11, draft.hairColor);
          }

          if (faceAcc === 'glasses') {
            ctx.strokeStyle = faceAccColor;
            ctx.lineWidth = 2;
            ctx.strokeRect(cx - 14, hy + 14, 11, 9);
            ctx.strokeRect(cx + 3, hy + 14, 11, 9);
            ctx.fillStyle = faceAccColor;
            ctx.fillRect(cx - 3, hy + 17, 6, 2);
          } else if (faceAcc === 'shades') {
            drawBox(cx - 15, hy + 14, 13, 9, faceAccColor);
            drawBox(cx + 2, hy + 14, 13, 9, faceAccColor);
            ctx.fillStyle = faceAccColor;
            ctx.fillRect(cx - 2, hy + 16, 4, 3);
          } else if (faceAcc === 'visor') {
            drawBox(hx + 2, hy + 13, 36, 9, '#38bdf8');
          } else if (faceAcc === 'mask') {
            drawBox(hx + 1, hy + 24, 38, 15, faceAccColor);
          } else if (faceAcc === 'eyepatch') {
            ctx.strokeStyle = '#18181b';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(hx, hy + 10);
            ctx.lineTo(hx + 40, hy + 24);
            ctx.stroke();
            drawBox(cx - 14, hy + 14, 12, 9, faceAccColor);
          } else if (faceAcc === 'monocle') {
            ctx.strokeStyle = '#facc15';
            ctx.lineWidth = 2;
            ctx.strokeRect(cx + 3, hy + 14, 11, 10);
            ctx.fillStyle = 'rgba(186,230,253,0.3)';
            ctx.fillRect(cx + 4, hy + 15, 9, 8);
          } else if (faceAcc === 'scar') {
            ctx.strokeStyle = '#991b1b';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(cx + 5, hy + 11);
            ctx.lineTo(cx + 11, hy + 27);
            ctx.stroke();
          }

          if (draft.hairStyle === 'short') {
            drawBox(hx - 1, hy - 3, 42, 12, draft.hairColor);
          } else if (draft.hairStyle === 'spiky') {
            drawBox(hx - 1, hy - 2, 42, 11, draft.hairColor);
            drawBox(cx - 17, hy - 11, 9, 10, draft.hairColor);
            drawBox(cx - 4, hy - 14, 9, 13, draft.hairColor);
            drawBox(cx + 9, hy - 10, 9, 9, draft.hairColor);
          } else if (draft.hairStyle === 'long') {
            drawBox(hx - 1, hy - 3, 42, 12, draft.hairColor);
            drawBox(hx - 3, hy + 8, 7, 36, draft.hairColor);
            drawBox(hx + 36, hy + 8, 7, 36, draft.hairColor);
          } else if (draft.hairStyle === 'bob') {
            drawBox(hx - 2, hy - 3, 44, 12, draft.hairColor);
            drawBox(hx - 3, hy + 8, 7, 26, draft.hairColor);
            drawBox(hx + 36, hy + 8, 7, 26, draft.hairColor);
          } else if (draft.hairStyle === 'mohawk') {
            drawBox(cx - 6, hy - 14, 12, 16, draft.hairColor);
          }
          drawHatFrontOrBack(hx, hy, false);
          if (capeStyle === 'scarf') {
            drawBox(cx - 25, baseY - 132, 50, 9, capeColor, 0.1);
            drawBox(cx - 18, baseY - 123, 11, 20, capeColor, 0.12);
          }
        } else {
          if (draft.hairStyle === 'short') {
            drawBox(hx - 1, hy - 3, 42, 30, draft.hairColor);
          } else if (draft.hairStyle === 'spiky') {
            drawBox(hx - 1, hy - 2, 42, 26, draft.hairColor);
            drawBox(cx - 16, hy - 11, 9, 10, draft.hairColor);
            drawBox(cx - 4, hy - 14, 9, 13, draft.hairColor);
            drawBox(cx + 8, hy - 10, 9, 9, draft.hairColor);
          } else if (draft.hairStyle === 'long') {
            drawBox(hx - 2, hy - 3, 44, 62, draft.hairColor);
          } else if (draft.hairStyle === 'bob') {
            drawBox(hx - 2, hy - 3, 44, 38, draft.hairColor);
          } else if (draft.hairStyle === 'mohawk') {
            drawBox(cx - 6, hy - 14, 12, 42, draft.hairColor);
          }
          drawHatFrontOrBack(hx, hy, true);
        }
      } else {
        // Side view
        if (capeStyle === 'wings') {
          drawBox(cx - 32, baseY - 128, 22, 54, capeColor, 0.18);
        } else if (capeStyle === 'quiver') {
          drawBox(cx - 20, baseY - 124, 11, 40, capeColor, 0.2);
          drawBox(cx - 16, baseY - 134, 4, 12, '#e2e8f0');
        } else if (capeStyle === 'scarf') {
          drawBox(cx - 16, baseY - 132, 32, 10, capeColor, 0.12);
          drawBox(cx - 24, baseY - 126, 12, 24, capeColor, 0.18);
        } else if (capeStyle !== 'none') {
          const capeH = capeStyle === 'short' ? 54 : capeStyle === 'tattered' ? 76 : 90;
          drawBox(cx - 21, baseY - 128, 12, capeH, capeColor, 0.2);
        }

        drawBox(cx - 11, baseY - 22, 24, 22, draft.shoesColor);
        drawBox(cx - 11, baseY - 68, 22, 46, draft.pantsColor);
        drawBox(cx - 13, baseY - 128, 26, 60, draft.shirtColor);
        drawBox(cx - 14, baseY - 76, 28, 9, '#5c3a1e');

        const hx = cx - 20;
        const hy = baseY - 170;
        drawBox(hx, hy, 40, 40, draft.skinColor);
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(hx + 30, hy + 16, 7, 6);
        ctx.fillStyle = draft.eyeColor;
        ctx.fillRect(hx + 32, hy + 17, 5, 5);

        if (facialHair === 'beard' || facialHair === 'viking') {
          drawBox(hx + 24, hy + 24, 17, facialHair === 'viking' ? 23 : 17, draft.hairColor);
        } else if (facialHair === 'mustache' || facialHair === 'goatee') {
          drawBox(hx + 31, hy + 24, 10, 4, draft.hairColor);
        }

        if (faceAcc === 'glasses' || faceAcc === 'shades' || faceAcc === 'eyepatch') {
          drawBox(hx + 12, hy + 15, 29, 7, faceAccColor);
        } else if (faceAcc === 'visor') {
          drawBox(hx + 18, hy + 13, 24, 9, '#38bdf8');
        } else if (faceAcc === 'mask') {
          drawBox(hx + 14, hy + 24, 27, 15, faceAccColor);
        } else if (faceAcc === 'monocle') {
          drawBox(hx + 30, hy + 14, 10, 10, '#facc15');
        } else if (faceAcc === 'scar') {
          drawBox(hx + 32, hy + 12, 3, 15, '#991b1b');
        }

        if (draft.hairStyle === 'short') {
          drawBox(hx - 1, hy - 3, 42, 12, draft.hairColor);
          drawBox(hx - 1, hy + 8, 14, 20, draft.hairColor);
        } else if (draft.hairStyle === 'spiky') {
          drawBox(hx - 1, hy - 2, 42, 11, draft.hairColor);
          drawBox(hx + 2, hy - 11, 10, 10, draft.hairColor);
          drawBox(hx + 16, hy - 14, 10, 13, draft.hairColor);
          drawBox(hx + 28, hy - 9, 10, 9, draft.hairColor);
        } else if (draft.hairStyle === 'long') {
          drawBox(hx - 1, hy - 3, 42, 12, draft.hairColor);
          drawBox(hx - 2, hy + 8, 16, 50, draft.hairColor);
        } else if (draft.hairStyle === 'bob') {
          drawBox(hx - 1, hy - 3, 42, 12, draft.hairColor);
          drawBox(hx - 2, hy + 8, 22, 28, draft.hairColor);
        } else if (draft.hairStyle === 'mohawk') {
          drawBox(hx + 2, hy - 14, 34, 14, draft.hairColor);
          drawBox(hx - 2, hy - 6, 10, 32, draft.hairColor);
        }

        if (hatStyle === 'cap') {
          drawBox(hx - 2, hy - 7, 44, 13, hatColor);
          drawBox(hx + 34, hy + 2, 14, 4, '#18181b');
        } else if (hatStyle === 'beanie') {
          drawBox(hx - 2, hy - 9, 44, 17, hatColor);
          drawBox(cx - 5, hy - 14, 10, 6, '#e2e8f0');
        } else if (hatStyle === 'bandana') {
          drawBox(hx - 2, hy + 2, 44, 10, hatColor);
        } else if (hatStyle === 'straw') {
          drawBox(hx - 10, hy + 1, 60, 6, hatColor);
          drawBox(hx - 1, hy - 10, 42, 12, hatColor);
        } else if (hatStyle === 'crown') {
          drawBox(hx - 1, hy - 3, 42, 8, '#facc15');
          drawBox(hx + 6, hy - 11, 8, 9, '#facc15');
          drawBox(hx + 24, hy - 11, 8, 9, '#facc15');
        } else if (hatStyle === 'viking') {
          drawBox(hx - 2, hy - 6, 44, 14, '#71717a');
          drawBox(cx - 4, hy - 14, 8, 12, '#f8fafc');
        } else if (hatStyle === 'wizard') {
          drawBox(hx - 10, hy + 1, 60, 6, hatColor);
          drawBox(hx + 5, hy - 14, 30, 15, hatColor);
          drawBox(hx + 10, hy - 22, 14, 9, hatColor);
        } else if (hatStyle === 'ushanka') {
          drawBox(hx - 2, hy - 8, 44, 16, hatColor);
          drawBox(cx - 6, hy + 6, 14, 18, hatColor);
        } else if (hatStyle === 'hood') {
          drawBox(hx - 4, hy - 5, 46, 42, hatColor);
        }

        drawBox(cx - 9, baseY - 126, 18, 30, draft.shirtColor, 0.08);
        drawBox(cx - 9, baseY - 96, 18, 24, draft.skinColor, 0.08);
      }

      raf = requestAnimationFrame(draw);
    };

    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [draft, viewAngle]);

  const updateField = <K extends keyof PlayerAppearance>(
    key: K,
    value: PlayerAppearance[K],
  ) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
    setSavedToast(false);
  };

  const handleSave = () => {
    onSave(draft);
    if (embedded) {
      setSavedToast(true);
      window.setTimeout(() => setSavedToast(false), 1800);
    } else if (onClose) {
      onClose();
    }
  };

  const innerContent = (
    <div className="flex flex-col gap-4 text-zinc-100">
      <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
        {/* Preview */}
        <div className="md:col-span-4 flex flex-col items-center gap-3 bg-zinc-950/65 border border-white/10 rounded-xl p-3.5 h-fit">
          <canvas
            ref={canvasRef}
            width={200}
            height={232}
            className="rounded-xl border border-white/10 bg-zinc-950 w-full max-w-[200px] h-[232px]"
          />
          <div className="grid grid-cols-3 gap-1.5 w-full">
            {(
              [
                { id: 'front', label: 'Спереди' },
                { id: 'side', label: 'Сбоку' },
                { id: 'back', label: 'Сзади' },
              ] as const
            ).map((v) => (
              <button
                key={v.id}
                type="button"
                onClick={() => setViewAngle(v.id)}
                className={`py-1.5 rounded-lg text-xs font-semibold border cursor-pointer transition-colors whitespace-nowrap ${
                  viewAngle === v.id
                    ? 'bg-emerald-500 text-zinc-950 border-emerald-400'
                    : 'bg-zinc-900 text-zinc-300 border-zinc-800 hover:bg-zinc-800'
                }`}
              >
                {v.label}
              </button>
            ))}
          </div>

          <div className="w-full flex flex-col gap-2 pt-1">
            <button
              type="button"
              onClick={handleSave}
              className="w-full flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 text-xs font-bold cursor-pointer transition-colors"
            >
              <UserCheck className="w-4 h-4" />
              <span>{savedToast ? 'Сохранено!' : 'Сохранить внешность'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setDraft({ ...DEFAULT_PLAYER_APPEARANCE });
                setSavedToast(false);
              }}
              className="w-full flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-zinc-800/80 hover:bg-zinc-700 text-xs font-semibold text-zinc-200 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Сбросить образ</span>
            </button>
          </div>
        </div>

        {/* Customization Controls */}
        <div className="md:col-span-8 flex flex-col gap-3">
          {/* Hairstyle */}
          <div className="bg-zinc-950/55 border border-white/10 rounded-xl p-3 flex flex-col gap-2">
            <span className="text-xs font-semibold text-zinc-200">Причёска</span>
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
              {HAIR_STYLES.map((hs) => (
                <button
                  key={hs.id}
                  type="button"
                  onClick={() => updateField('hairStyle', hs.id)}
                  className={`py-1.5 px-2 rounded-lg text-xs font-medium border cursor-pointer transition-colors whitespace-nowrap ${
                    draft.hairStyle === hs.id
                      ? 'bg-emerald-500 text-zinc-950 border-emerald-400 font-semibold'
                      : 'bg-zinc-900 text-zinc-300 border-zinc-800 hover:bg-zinc-800'
                  }`}
                >
                  {hs.label}
                </button>
              ))}
            </div>
          </div>

          {/* Cosmetics Grids */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="bg-zinc-950/55 border border-white/10 rounded-xl p-3 flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-zinc-200">Головной убор</span>
                <input
                  type="color"
                  value={draft.hatColor || '#92400e'}
                  onChange={(e) => updateField('hatColor', e.target.value)}
                  className="w-6 h-6 rounded border border-zinc-700 bg-transparent cursor-pointer"
                />
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                {HAT_STYLES.map((h) => (
                  <button
                    key={h.id}
                    type="button"
                    onClick={() => updateField('hatStyle', h.id)}
                    className={`py-1 px-1.5 rounded-lg text-[11px] font-medium border cursor-pointer truncate ${
                      (draft.hatStyle || 'none') === h.id
                        ? 'bg-emerald-500 text-zinc-950 border-emerald-400 font-semibold'
                        : 'bg-zinc-900 text-zinc-300 border-zinc-800 hover:bg-zinc-800'
                    }`}
                  >
                    {h.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="bg-zinc-950/55 border border-white/10 rounded-xl p-3 flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-zinc-200">Аксессуар лица</span>
                <input
                  type="color"
                  value={draft.faceAccessoryColor || '#18181b'}
                  onChange={(e) => updateField('faceAccessoryColor', e.target.value)}
                  className="w-6 h-6 rounded border border-zinc-700 bg-transparent cursor-pointer"
                />
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                {FACE_ACCESSORIES.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => updateField('faceAccessory', f.id)}
                    className={`py-1 px-1.5 rounded-lg text-[11px] font-medium border cursor-pointer truncate ${
                      (draft.faceAccessory || 'none') === f.id
                        ? 'bg-emerald-500 text-zinc-950 border-emerald-400 font-semibold'
                        : 'bg-zinc-900 text-zinc-300 border-zinc-800 hover:bg-zinc-800'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="bg-zinc-950/55 border border-white/10 rounded-xl p-3 flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-zinc-200">Спина / Плащ</span>
                <input
                  type="color"
                  value={draft.capeColor || '#991b1b'}
                  onChange={(e) => updateField('capeColor', e.target.value)}
                  className="w-6 h-6 rounded border border-zinc-700 bg-transparent cursor-pointer"
                />
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                {CAPE_STYLES.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => updateField('capeStyle', c.id)}
                    className={`py-1 px-1.5 rounded-lg text-[11px] font-medium border cursor-pointer truncate ${
                      (draft.capeStyle || 'none') === c.id
                        ? 'bg-emerald-500 text-zinc-950 border-emerald-400 font-semibold'
                        : 'bg-zinc-900 text-zinc-300 border-zinc-800 hover:bg-zinc-800'
                    }`}
                  >
                    {c.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="bg-zinc-950/55 border border-white/10 rounded-xl p-3 flex flex-col gap-2">
              <span className="text-xs font-semibold text-zinc-200">Усы и борода</span>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                {FACIAL_HAIR_STYLES.map((fh) => (
                  <button
                    key={fh.id}
                    type="button"
                    onClick={() => updateField('facialHairStyle', fh.id)}
                    className={`py-1 px-1.5 rounded-lg text-[11px] font-medium border cursor-pointer truncate ${
                      (draft.facialHairStyle || 'none') === fh.id
                        ? 'bg-emerald-500 text-zinc-950 border-emerald-400 font-semibold'
                        : 'bg-zinc-900 text-zinc-300 border-zinc-800 hover:bg-zinc-800'
                    }`}
                  >
                    {fh.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Color Pickers */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {(
              [
                { key: 'skinColor', label: 'Цвет кожи', swatches: SKIN_SWATCHES },
                { key: 'hairColor', label: 'Цвет волос и бороды', swatches: HAIR_SWATCHES },
                { key: 'eyeColor', label: 'Цвет глаз', swatches: EYE_SWATCHES },
                { key: 'shirtColor', label: 'Цвет рубашки', swatches: CLOTH_SWATCHES },
                { key: 'pantsColor', label: 'Цвет штанов', swatches: CLOTH_SWATCHES },
                { key: 'shoesColor', label: 'Цвет обуви', swatches: CLOTH_SWATCHES },
              ] as {
                key: 'skinColor' | 'hairColor' | 'eyeColor' | 'shirtColor' | 'pantsColor' | 'shoesColor';
                label: string;
                swatches: string[];
              }[]
            ).map((row) => (
              <div
                key={row.key}
                className="bg-zinc-950/55 border border-white/10 rounded-xl p-3 flex flex-col gap-2"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-zinc-200">
                    {row.label}
                  </span>
                  <input
                    type="color"
                    value={draft[row.key]}
                    onChange={(e) => updateField(row.key, e.target.value)}
                    className="w-6 h-6 rounded border border-zinc-700 bg-transparent cursor-pointer"
                  />
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {row.swatches.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => updateField(row.key, hex)}
                      style={{ backgroundColor: hex }}
                      className={`w-6 h-6 rounded-md border flex items-center justify-center cursor-pointer transition-transform ${
                        draft[row.key].toLowerCase() === hex.toLowerCase()
                          ? 'border-white scale-110 ring-1 ring-emerald-400'
                          : 'border-zinc-700 hover:scale-105'
                      }`}
                    >
                      {draft[row.key].toLowerCase() === hex.toLowerCase() && (
                        <Check className="w-3 h-3 text-white drop-shadow" />
                      )}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );

  if (embedded) {
    return innerContent;
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-zinc-950/85 p-3 sm:p-5">
      <div className="w-full max-w-4xl max-h-[92vh] bg-zinc-900 border border-zinc-700/80 rounded-2xl shadow-2xl flex flex-col overflow-hidden text-zinc-100">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-zinc-800 bg-zinc-950/70">
          <div className="flex items-center gap-2.5">
            <Palette className="w-5 h-5 text-emerald-400" />
            <div>
              <h2 className="font-display text-base sm:text-lg font-bold text-white leading-tight">
                Внешность и косметика персонажа
              </h2>
              <p className="text-[11px] text-zinc-400">
                Причёски, головные уборы, аксессуары лица, плащи и усы/борода
              </p>
            </div>
          </div>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="flex-1 overflow-y-auto thin-scroll p-4 sm:p-5">
          {innerContent}
        </div>
      </div>
    </div>
  );
};
