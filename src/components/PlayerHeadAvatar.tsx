import React, { useEffect, useRef } from 'react';
import { DEFAULT_PLAYER_APPEARANCE, PlayerAppearance } from '../game/types';

interface PlayerHeadAvatarProps {
  appearance?: PlayerAppearance | null;
  size?: number;
  className?: string;
  alt?: string;
}

export const PlayerHeadAvatar: React.FC<PlayerHeadAvatarProps> = ({
  appearance,
  size = 44,
  className = '',
  alt = 'Аватар игрока',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const app = { ...DEFAULT_PLAYER_APPEARANCE, ...(appearance || {}) };
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    // Subtle dark backing gradient
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#27272a');
    bg.addColorStop(1, '#18181b');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Scale coordinates from 40x40 voxel head space into centered frame
    const s = w / 56;
    const ox = (w - 40 * s) / 2;
    const oy = (h - 40 * s) / 2 + 2 * s;

    const box = (x: number, y: number, bw: number, bh: number, fill: string, shade = 0.14) => {
      const rx = Math.round(ox + x * s);
      const ry = Math.round(oy + y * s);
      const rw = Math.max(1, Math.round(bw * s));
      const rh = Math.max(1, Math.round(bh * s));
      ctx.fillStyle = fill;
      ctx.fillRect(rx, ry, rw, rh);
      if (shade > 0) {
        ctx.fillStyle = `rgba(0,0,0,${shade})`;
        ctx.fillRect(rx + rw - Math.max(1, Math.round(rw * 0.14)), ry, Math.max(1, Math.round(rw * 0.14)), rh);
      }
    };

    // Long hair behind head
    if (app.hairStyle === 'long') {
      box(-2, 0, 44, 42, app.hairColor, 0.22);
    }

    // Face skin
    box(0, 0, 40, 40, app.skinColor, 0.12);

    // Eyes
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(Math.round(ox + 8 * s), Math.round(oy + 16 * s), Math.max(1, Math.round(8 * s)), Math.max(1, Math.round(6 * s)));
    ctx.fillRect(Math.round(ox + 24 * s), Math.round(oy + 16 * s), Math.max(1, Math.round(8 * s)), Math.max(1, Math.round(6 * s)));
    ctx.fillStyle = app.eyeColor;
    ctx.fillRect(Math.round(ox + 10 * s), Math.round(oy + 17 * s), Math.max(1, Math.round(5 * s)), Math.max(1, Math.round(5 * s)));
    ctx.fillRect(Math.round(ox + 26 * s), Math.round(oy + 17 * s), Math.max(1, Math.round(5 * s)), Math.max(1, Math.round(5 * s)));

    // Mouth
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(Math.round(ox + 15 * s), Math.round(oy + 29 * s), Math.max(1, Math.round(10 * s)), Math.max(1, Math.round(2 * s)));

    // Facial hair
    const fh = app.facialHairStyle || 'none';
    if (fh === 'mustache') {
      box(11, 24, 18, 4, app.hairColor, 0.1);
    } else if (fh === 'goatee') {
      box(12, 24, 16, 4, app.hairColor, 0.1);
      box(15, 31, 10, 9, app.hairColor, 0.1);
    } else if (fh === 'beard') {
      box(6, 24, 28, 17, app.hairColor, 0.15);
    } else if (fh === 'stubble') {
      ctx.fillStyle = 'rgba(24,24,27,0.22)';
      ctx.fillRect(Math.round(ox + 6 * s), Math.round(oy + 25 * s), Math.round(28 * s), Math.round(15 * s));
    } else if (fh === 'viking') {
      box(5, 23, 30, 17, app.hairColor, 0.14);
      box(14, 38, 12, 7, app.hairColor, 0.18);
    }

    // Face accessories
    const acc = app.faceAccessory || 'none';
    const accCol = app.faceAccessoryColor || '#18181b';
    if (acc === 'glasses') {
      ctx.strokeStyle = accCol;
      ctx.lineWidth = Math.max(1, s * 1.6);
      ctx.strokeRect(ox + 6 * s, oy + 14 * s, 11 * s, 9 * s);
      ctx.strokeRect(ox + 23 * s, oy + 14 * s, 11 * s, 9 * s);
      ctx.fillStyle = accCol;
      ctx.fillRect(Math.round(ox + 17 * s), Math.round(oy + 17 * s), Math.round(6 * s), Math.max(1, Math.round(2 * s)));
    } else if (acc === 'shades') {
      box(5, 14, 13, 9, accCol, 0.08);
      box(22, 14, 13, 9, accCol, 0.08);
      box(18, 16, 4, 3, accCol, 0);
    } else if (acc === 'visor') {
      box(2, 13, 36, 9, '#38bdf8', 0.1);
    } else if (acc === 'mask') {
      box(1, 24, 38, 15, accCol, 0.15);
    } else if (acc === 'eyepatch') {
      ctx.strokeStyle = '#18181b';
      ctx.lineWidth = Math.max(1, s * 1.6);
      ctx.beginPath();
      ctx.moveTo(ox, oy + 10 * s);
      ctx.lineTo(ox + 40 * s, oy + 24 * s);
      ctx.stroke();
      box(6, 14, 12, 9, accCol, 0.12);
    } else if (acc === 'monocle') {
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = Math.max(1, s * 1.8);
      ctx.strokeRect(ox + 23 * s, oy + 14 * s, 11 * s, 10 * s);
      ctx.fillStyle = 'rgba(186, 230, 253, 0.28)';
      ctx.fillRect(Math.round(ox + 24 * s), Math.round(oy + 15 * s), Math.round(9 * s), Math.round(8 * s));
    } else if (acc === 'scar') {
      ctx.strokeStyle = '#991b1b';
      ctx.lineWidth = Math.max(1, s * 1.8);
      ctx.beginPath();
      ctx.moveTo(ox + 25 * s, oy + 11 * s);
      ctx.lineTo(ox + 31 * s, oy + 27 * s);
      ctx.stroke();
    }

    // Hair
    if (app.hairStyle === 'short') {
      box(-1, -3, 42, 12, app.hairColor, 0.12);
    } else if (app.hairStyle === 'spiky') {
      box(-1, -2, 42, 11, app.hairColor, 0.12);
      box(3, -10, 9, 9, app.hairColor, 0.12);
      box(16, -12, 9, 11, app.hairColor, 0.12);
      box(29, -9, 9, 8, app.hairColor, 0.12);
    } else if (app.hairStyle === 'long' || app.hairStyle === 'bob') {
      box(-2, -3, 44, 12, app.hairColor, 0.12);
      box(-3, 8, 7, app.hairStyle === 'long' ? 32 : 25, app.hairColor, 0.12);
      box(36, 8, 7, app.hairStyle === 'long' ? 32 : 25, app.hairColor, 0.12);
    } else if (app.hairStyle === 'mohawk') {
      box(14, -12, 12, 14, app.hairColor, 0.12);
    }

    // Hat
    const hat = app.hatStyle || 'none';
    const hatCol = app.hatColor || '#92400e';
    if (hat === 'cap') {
      box(-2, -7, 44, 14, hatCol);
      box(-2, 3, 44, 5, '#18181b');
    } else if (hat === 'beanie') {
      box(-2, -8, 44, 16, hatCol);
      box(15, -13, 10, 5, '#e2e8f0');
    } else if (hat === 'bandana') {
      box(-2, 2, 44, 9, hatCol);
    } else if (hat === 'straw') {
      box(-9, 1, 58, 6, hatCol);
      box(-1, -9, 42, 11, hatCol);
      box(-1, -2, 42, 3, '#991b1b');
    } else if (hat === 'crown') {
      box(-1, -3, 42, 7, '#facc15');
      box(2, -10, 7, 8, '#facc15');
      box(16, -12, 8, 10, '#facc15');
      box(31, -10, 7, 8, '#facc15');
      box(18, -8, 4, 4, '#ef4444', 0);
    } else if (hat === 'viking') {
      box(-2, -6, 44, 14, '#71717a');
      box(17, -6, 6, 15, '#52525b');
      box(-9, -12, 7, 10, '#f8fafc');
      box(42, -12, 7, 10, '#f8fafc');
    } else if (hat === 'wizard') {
      box(-8, 1, 56, 6, hatCol);
      box(4, -7, 32, 9, hatCol);
      box(10, -14, 20, 8, hatCol);
      box(15, -19, 10, 6, hatCol);
    } else if (hat === 'ushanka') {
      box(-2, -8, 44, 15, hatCol);
      box(4, -3, 32, 10, '#d4d4d8');
      box(-5, 5, 8, 18, hatCol);
      box(37, 5, 8, 18, hatCol);
    } else if (hat === 'hood') {
      box(-4, -5, 48, 13, hatCol);
      box(-4, 6, 8, 34, hatCol);
      box(36, 6, 8, 34, hatCol);
    }
  }, [appearance, size]);

  return (
    <canvas
      ref={canvasRef}
      width={Math.max(48, size * 2)}
      height={Math.max(48, size * 2)}
      aria-label={alt}
      style={{ width: size, height: size }}
      className={`shrink-0 rounded-xl border border-white/15 bg-zinc-900 ${className}`}
    />
  );
};
