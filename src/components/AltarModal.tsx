import React, { useMemo } from 'react';
import { Check, Flame, Skull, Sparkles, X } from 'lucide-react';
import { GameMode, InventorySlot, ItemId } from '../game/types';
import { ITEMS, getItemIconUrl, getItemRarityMeta } from '../game/items';

interface AltarModalProps {
  altarKey: string;
  gameMode: GameMode;
  slots: (InventorySlot | null)[];
  isRitualActive: boolean;
  isExhausted?: boolean;
  onStartRitual: (altarKey: string) => void;
  onClose: () => void;
}

const RITUAL_OFFERINGS: { itemId: ItemId; count: number }[] = [
  { itemId: ItemId.RawOrcMeat, count: 1 },
  { itemId: ItemId.InfectedFlask, count: 1 },
];

export const AltarModal: React.FC<AltarModalProps> = ({
  altarKey,
  gameMode,
  slots,
  isRitualActive,
  isExhausted = false,
  onStartRitual,
  onClose,
}) => {
  const isCreative = gameMode === 'creative';

  const itemCounts = useMemo(() => {
    const map = new Map<ItemId, number>();
    for (const s of slots) {
      if (!s) continue;
      map.set(s.itemId, (map.get(s.itemId) || 0) + s.count);
    }
    return map;
  }, [slots]);

  const canOffer =
    !isExhausted &&
    !isRitualActive &&
    (isCreative ||
      RITUAL_OFFERINGS.every(
        (req) => (itemCounts.get(req.itemId) || 0) >= req.count,
      ));

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-zinc-950/80 p-4">
      <div className="w-full max-w-md bg-zinc-900 border border-purple-700/70 rounded-xl shadow-2xl overflow-hidden text-zinc-100">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-purple-900/60 bg-purple-950/40">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-purple-900/70 border border-purple-500/60 flex items-center justify-center">
              <Skull className="w-4 h-4 text-purple-200" />
            </div>
            <div>
              <h2 className="font-display text-base font-semibold text-purple-100">
                Алтарь призыва
              </h2>
              <p className="text-[11px] text-purple-300/80">
                Древнее святилище Заражённого леса
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-zinc-800/90 hover:bg-zinc-700 text-xs font-medium text-zinc-200 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
            <span>Esc</span>
          </button>
        </div>

        {/* Body */}
        <div className="p-5 flex flex-col gap-4">
          <div className="rounded-lg border border-purple-800/50 bg-zinc-950/75 p-3.5 text-xs text-zinc-300 leading-relaxed">
            {isExhausted ? (
              <span className="text-rose-300 font-medium">
                Сила этого алтаря иссякла: на одном алтаре можно призвать только одного Лича. Найдите другой алтарь в Заражённом лесу.
              </span>
            ) : (
              <>
                Возложите подношения на алтарь, чтобы запустить 5-секундный ритуал и пробудить босса{' '}
                <span className="font-semibold text-purple-300">Лича (400 ХП)</span>. Один алтарь позволяет призвать лишь одного Лича.
              </>
            )}
          </div>

          <div>
            <div className="text-xs font-semibold text-zinc-300 mb-2">
              Требуемые подношения
            </div>
            <div className="flex flex-col gap-2">
              {RITUAL_OFFERINGS.map((req) => {
                const def = ITEMS[req.itemId];
                const rarity = getItemRarityMeta(req.itemId);
                const have = itemCounts.get(req.itemId) || 0;
                const ok = isCreative || have >= req.count;
                return (
                  <div
                    key={req.itemId}
                    className={`flex items-center justify-between px-3 py-2 rounded-lg border text-xs ${
                      ok
                        ? 'border-emerald-800/60 bg-emerald-950/25 text-zinc-100'
                        : 'border-rose-900/60 bg-rose-950/25 text-rose-200'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <img
                        src={getItemIconUrl(req.itemId)}
                        alt={def.name}
                        className="w-6 h-6 object-contain"
                      />
                      <span className={`font-medium ${rarity.textClass}`}>
                        {def.name}
                      </span>
                    </div>
                    <span className="font-mono-num font-semibold flex items-center gap-1.5">
                      {isCreative ? `×${req.count}` : `${have}/${req.count}`}
                      {ok && <Check className="w-3.5 h-3.5 text-emerald-400" />}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <button
            disabled={!canOffer}
            onClick={() => onStartRitual(altarKey)}
            className={`w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-sm font-semibold transition-all cursor-pointer ${
              isExhausted
                ? 'bg-zinc-800 text-zinc-500 cursor-not-allowed'
                : isRitualActive
                ? 'bg-purple-950/80 text-purple-300 border border-purple-700/60 cursor-wait'
                : canOffer
                ? 'bg-purple-600 hover:bg-purple-500 text-white shadow-lg shadow-purple-600/30'
                : 'bg-zinc-800 text-zinc-500 cursor-not-allowed'
            }`}
          >
            {isExhausted ? (
              <>
                <Skull className="w-4 h-4" />
                <span>Алтарь уже использован</span>
              </>
            ) : isRitualActive ? (
              <>
                <Sparkles className="w-4 h-4 animate-pulse" />
                <span>Ритуал уже идёт...</span>
              </>
            ) : (
              <>
                <Flame className="w-4 h-4" />
                <span>Начать ритуал призыва (5с)</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
