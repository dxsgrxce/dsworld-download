import React, { useState } from 'react';
import { Archive, ArrowDownToLine, ArrowUpFromLine, ArrowUpCircle, Link2, Unlink2, X } from 'lucide-react';
import { ChestState, InventorySlot, ITEM_MOD_LABELS, ItemId } from '../game/types';
import { ITEMS, getItemIconUrl, getItemRarityMeta } from '../game/items';

interface ChestModalProps {
  chest: ChestState;
  playerSlots: (InventorySlot | null)[];
  hasBackpack: boolean;
  canCombineAdjacent: boolean;
  isCreative?: boolean;
  onTransferToPlayer: (chestIdx: number, count?: number, transferAllSame?: boolean) => void;
  onTransferToChest: (playerIdx: number, count?: number, transferAllSame?: boolean) => void;
  onDepositAll: () => void;
  onTakeAll: () => void;
  onCombineAdjacent: () => void;
  onSplitChest: () => void;
  onUpgradeChest: () => void;
  onClose: () => void;
}

const SlotButton: React.FC<{
  slot: InventorySlot | null;
  index: number;
  isHotbar?: boolean;
  onLeftClick: (e: React.MouseEvent<HTMLButtonElement>) => void;
  onRightClick: () => void;
}> = ({ slot, index, isHotbar, onLeftClick, onRightClick }) => {
  const def = slot ? ITEMS[slot.itemId] : null;
  const rarity = slot ? getItemRarityMeta(slot.itemId) : null;
  const modLabel = slot?.mod ? ITEM_MOD_LABELS[slot.mod] : null;
  const bookTitle = slot?.bookData?.title ? ` «${slot.bookData.title}»` : '';

  return (
    <button
      onClick={(e) => onLeftClick(e)}
      onContextMenu={(e) => {
        e.preventDefault();
        onRightClick();
      }}
      title={
        slot && def
          ? `${def.name}${bookTitle}${modLabel ? ` [${modLabel}]` : ''} — ЛКМ: стек · Ctrl+ЛКМ: все такие же · ПКМ: 1 шт.`
          : 'Пустой слот'
      }
      className={`relative w-10 h-10 sm:w-12 sm:h-12 rounded-lg border flex flex-col items-center justify-center transition-colors cursor-pointer ${
        slot && rarity
          ? `${rarity.borderClass} bg-zinc-900 hover:bg-zinc-800`
          : isHotbar
          ? 'border-zinc-700/80 bg-zinc-950/75 hover:border-zinc-600'
          : 'border-zinc-800 bg-zinc-950/55 hover:border-zinc-700'
      }`}
    >
      {slot && def ? (
        <>
          <img
            src={getItemIconUrl(slot.itemId)}
            alt={def.name}
            className="w-7 h-7 object-contain"
          />
          {slot.count > 1 && (
            <span className="absolute bottom-0.5 right-1 text-[10px] font-mono-num font-bold text-zinc-100 drop-shadow">
              {slot.count}
            </span>
          )}
          {modLabel && (
            <span className="absolute top-0.5 left-1 text-[8px] leading-none font-semibold text-amber-300 drop-shadow">
              {modLabel}
            </span>
          )}
          {slot.waterCapacity !== undefined && (
            <>
              <span className="absolute top-0.5 right-1 text-[9px] font-mono-num font-bold text-sky-300 drop-shadow">
                {slot.waterStored ?? 0}/{slot.waterCapacity}
              </span>
              <div className="absolute bottom-0.5 left-1 right-1 h-1 rounded-full bg-zinc-800 overflow-hidden">
                <div
                  className="h-full bg-sky-400"
                  style={{
                    width: `${Math.max(0, Math.min(100, ((slot.waterStored ?? 0) / slot.waterCapacity) * 100))}%`,
                  }}
                />
              </div>
            </>
          )}
          {slot.maxDurability !== undefined && slot.durability !== undefined && (
            <div className="absolute bottom-0.5 left-1 right-1 h-1 rounded-full bg-zinc-800 overflow-hidden">
              <div
                className="h-full bg-emerald-400"
                style={{
                  width: `${Math.max(0, Math.min(100, (slot.durability / slot.maxDurability) * 100))}%`,
                }}
              />
            </div>
          )}
        </>
      ) : (
        isHotbar && (
          <span className="text-[9px] font-mono-num text-zinc-600">
            {index + 1}
          </span>
        )
      )}
    </button>
  );
};

export const ChestModal: React.FC<ChestModalProps> = ({
  chest,
  playerSlots,
  hasBackpack,
  canCombineAdjacent,
  isCreative = false,
  onTransferToPlayer,
  onTransferToChest,
  onDepositAll,
  onTakeAll,
  onCombineAdjacent,
  onSplitChest,
  onUpgradeChest,
  onClose,
}) => {
  const [tapMode, setTapMode] = useState<'stack' | 'one' | 'allSame'>('stack');
  const activePlayerCap = hasBackpack ? 36 : 18;
  const visiblePlayerSlots = playerSlots.slice(0, activePlayerCap);
  const usedChestSlots = chest.slots.filter(Boolean).length;
  const chestLevel = chest.level ?? 1;
  const chitinClothCount = playerSlots.reduce(
    (sum, s) => (s && s.itemId === ItemId.ChitinCloth ? sum + s.count : sum),
    0,
  );
  const canUpgrade = chestLevel < 2 && (isCreative || chitinClothCount >= 1);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-zinc-950/75 p-2 sm:p-4">
      <div className="w-full max-w-3xl max-h-[92dvh] flex flex-col bg-zinc-900 border border-zinc-700/80 rounded-xl shadow-2xl overflow-hidden text-zinc-100">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 sm:px-5 py-3 border-b border-zinc-800 bg-zinc-950/60 shrink-0">
          <div className="flex items-center gap-3">
            <Archive className="w-5 h-5 text-amber-400" />
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-display text-lg font-semibold leading-tight">
                  {chest.isLarge ? 'Большой сундук' : 'Сундук'}
                </h2>
                <span
                  className={`text-[10px] font-semibold px-1.5 py-0.5 rounded border ${
                    chestLevel >= 2
                      ? 'bg-cyan-950/70 border-cyan-500/60 text-cyan-200'
                      : 'bg-zinc-800 border-zinc-700 text-zinc-300'
                  }`}
                >
                  Ур. {chestLevel}
                </span>
              </div>
              <div className="text-[11px] text-zinc-400">
                Занято {usedChestSlots} из {chest.slots.length} слотов · ЛКМ — стек · Ctrl+ЛКМ — все этого типа · ПКМ — 1 шт.
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            {chestLevel < 2 && (
              <button
                type="button"
                disabled={!canUpgrade}
                onClick={onUpgradeChest}
                title="Улучшить до 2-го уровня (+6 слотов в секции за 1 Хитиновую ткань)"
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                  canUpgrade
                    ? 'bg-cyan-500 hover:bg-cyan-400 text-zinc-950'
                    : 'bg-zinc-800 text-zinc-500 cursor-not-allowed'
                }`}
              >
                <ArrowUpCircle className="w-3.5 h-3.5" />
                <span>Ур. 2 (1 хит. ткань)</span>
              </button>
            )}
            {canCombineAdjacent && !chest.isLarge && (
              <button
                onClick={onCombineAdjacent}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-600/90 hover:bg-amber-500 text-xs font-medium text-white cursor-pointer"
              >
                <Link2 className="w-3.5 h-3.5" />
                <span>Объединить</span>
              </button>
            )}
            {chest.isLarge && (
              <button
                onClick={onSplitChest}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-xs font-medium text-zinc-200 cursor-pointer"
              >
                <Unlink2 className="w-3.5 h-3.5" />
                <span>Разъединить</span>
              </button>
            )}
            <button
              onClick={onDepositAll}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs font-medium cursor-pointer"
            >
              <ArrowUpFromLine className="w-3.5 h-3.5 text-emerald-400" />
              <span>Сложить всё</span>
            </button>
            <button
              onClick={onTakeAll}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs font-medium cursor-pointer"
            >
              <ArrowDownToLine className="w-3.5 h-3.5 text-sky-400" />
              <span>Забрать всё</span>
            </button>
            <button
              onClick={onClose}
              className="min-h-[40px] flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs font-medium cursor-pointer"
            >
              <X className="w-4 h-4" />
              <span className="hidden sm:inline">Закрыть (E / Esc)</span>
              <span className="sm:hidden">Закрыть</span>
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 p-3 sm:p-5 flex flex-col gap-4 overflow-y-auto thin-scroll">
          {/* Touch-friendly Tap Transfer Mode Selector */}
          <div className="flex flex-wrap items-center justify-between gap-2 bg-zinc-950/75 border border-zinc-800 rounded-xl px-3 py-2">
            <span className="text-[11px] font-semibold text-zinc-300">
              Режим нажатия по ячейке:
            </span>
            <div className="flex items-center gap-1.5">
              {(
                [
                  { id: 'stack', label: 'Весь стек' },
                  { id: 'one', label: 'По 1 шт.' },
                  { id: 'allSame', label: 'Все этого типа' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setTapMode(m.id)}
                  className={`min-h-[34px] px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
                    tapMode === m.id
                      ? 'bg-emerald-500 text-zinc-950 border-emerald-400'
                      : 'bg-zinc-900 text-zinc-300 border-zinc-700 hover:bg-zinc-800'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          {/* Chest Grid */}
          <div className="bg-zinc-950/60 border border-zinc-800 rounded-xl p-3 sm:p-4">
            <div className="text-xs font-semibold text-amber-300/90 mb-2.5">
              Содержимое {chest.isLarge ? 'большого сундука' : 'сундука'} ({chest.slots.length} слотов)
            </div>
            <div className="grid grid-cols-6 sm:grid-cols-9 gap-1.5 sm:gap-2 justify-items-center">
              {chest.slots.map((slot, idx) => (
                <SlotButton
                  key={`chest_${idx}`}
                  slot={slot}
                  index={idx}
                  onLeftClick={(e) => {
                    if (e.ctrlKey || e.metaKey || tapMode === 'allSame') {
                      onTransferToPlayer(idx, undefined, true);
                    } else if (tapMode === 'one') {
                      onTransferToPlayer(idx, 1, false);
                    } else {
                      onTransferToPlayer(idx, undefined, false);
                    }
                  }}
                  onRightClick={() => onTransferToPlayer(idx, 1, false)}
                />
              ))}
            </div>
          </div>

          {/* Player Inventory Grid */}
          <div className="bg-zinc-950/60 border border-zinc-800 rounded-xl p-3 sm:p-4">
            <div className="flex items-center justify-between mb-2.5">
              <span className="text-xs font-semibold text-zinc-300">
                Ваш инвентарь ({activePlayerCap} слотов · верхний ряд — быстрый доступ)
              </span>
            </div>
            <div className="grid grid-cols-6 sm:grid-cols-9 gap-1.5 sm:gap-2 justify-items-center">
              {visiblePlayerSlots.map((slot, idx) => (
                <SlotButton
                  key={`inv_${idx}`}
                  slot={slot}
                  index={idx}
                  isHotbar={idx < 9}
                  onLeftClick={(e) => {
                    if (e.ctrlKey || e.metaKey || tapMode === 'allSame') {
                      onTransferToChest(idx, undefined, true);
                    } else if (tapMode === 'one') {
                      onTransferToChest(idx, 1, false);
                    } else {
                      onTransferToChest(idx, undefined, false);
                    }
                  }}
                  onRightClick={() => onTransferToChest(idx, 1, false)}
                />
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
