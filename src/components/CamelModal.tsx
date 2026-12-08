import React, { useMemo, useState } from 'react';
import { Backpack, Heart, Package, Utensils, X } from 'lucide-react';
import { InventorySlot, ItemId, TamedCamelState } from '../game/types';
import { ITEMS, getItemIconUrl, getItemRarityMeta } from '../game/items';

interface CamelModalProps {
  camel: TamedCamelState;
  playerSlots: (InventorySlot | null)[];
  hasBackpack: boolean;
  isMounted: boolean;
  onUpdateCamelName: (name: string) => void;
  onFeedCamel: (itemId: ItemId) => void;
  onToggleMount: () => void;
  onSwapBackpackSlot: (bpIdx: 0 | 1, playerSlotIdx: number | null) => void;
  onTransferCargo: (cargoIdx: number, toPlayer: boolean, playerSlotIdx?: number) => void;
  onClose: () => void;
}

const CAMEL_FOOD_IDS: ItemId[] = [
  ItemId.WildBerries,
  ItemId.Blackberry,
  ItemId.CactusFruit,
  ItemId.CookedCactusFruit,
];

export const CamelModal: React.FC<CamelModalProps> = ({
  camel,
  playerSlots,
  hasBackpack,
  isMounted,
  onUpdateCamelName,
  onFeedCamel,
  onToggleMount,
  onSwapBackpackSlot,
  onTransferCargo,
  onClose,
}) => {
  const [nameInput, setNameInput] = useState(camel.name || 'Верблюд');
  const [selectedPlayerSlot, setSelectedPlayerSlot] = useState<number | null>(null);

  const unlockedCargoCount =
    (camel.backpacks[0] ? 18 : 0) + (camel.backpacks[1] ? 18 : 0);

  const foodCounts = useMemo(() => {
    const counts = new Map<ItemId, number>();
    for (const s of playerSlots) {
      if (!s) continue;
      if (CAMEL_FOOD_IDS.includes(s.itemId)) {
        counts.set(s.itemId, (counts.get(s.itemId) || 0) + s.count);
      }
    }
    return counts;
  }, [playerSlots]);

  const playerBackpackSlots = useMemo(() => {
    const res: { idx: number; slot: InventorySlot }[] = [];
    playerSlots.forEach((s, idx) => {
      if (s && s.itemId === ItemId.Backpack) {
        res.push({ idx, slot: s });
      }
    });
    return res;
  }, [playerSlots]);

  const hpPct = Math.max(0, Math.min(100, (camel.hp / Math.max(1, camel.maxHp)) * 100));
  const hungerPct = Math.max(
    0,
    Math.min(100, (camel.hunger / Math.max(1, camel.maxHunger)) * 100),
  );
  const bagLimit = hasBackpack ? 36 : 18;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-zinc-950/80 p-3 sm:p-4">
      <div className="w-full max-w-4xl h-[min(700px,92vh)] bg-zinc-900 border border-amber-700/60 rounded-xl shadow-2xl flex flex-col overflow-hidden text-zinc-100">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 sm:px-5 py-3 border-b border-zinc-800 bg-zinc-950/75">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-amber-950/80 border border-amber-600/60 flex items-center justify-center shrink-0">
              <Package className="w-5 h-5 text-amber-300" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  maxLength={24}
                  value={nameInput}
                  onChange={(e) => {
                    setNameInput(e.target.value);
                    onUpdateCamelName(e.target.value);
                  }}
                  className="bg-zinc-900 border border-zinc-700 rounded px-2 py-0.5 text-sm font-semibold text-amber-100 focus:outline-none focus:border-amber-400 w-44"
                  placeholder="Имя верблюда..."
                />
                <span className="text-[11px] text-zinc-400 hidden sm:inline">
                  Приручённый верблюд
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onToggleMount}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                isMounted
                  ? 'bg-rose-500 hover:bg-rose-400 text-zinc-950'
                  : 'bg-amber-500 hover:bg-amber-400 text-zinc-950'
              }`}
            >
              {isMounted ? 'Спешиться' : 'Сесть верхом'}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs font-medium text-zinc-200 cursor-pointer"
            >
              <X className="w-4 h-4" />
              <span>Закрыть</span>
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto thin-scroll p-4 sm:p-5 flex flex-col gap-4">
          {/* Stats & Feeding */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="bg-zinc-950/65 border border-zinc-800 rounded-xl p-3 flex flex-col gap-2.5">
              <div>
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="flex items-center gap-1.5 text-rose-300 font-medium">
                    <Heart className="w-3.5 h-3.5 text-rose-400" />
                    Здоровье
                  </span>
                  <span className="font-mono-num text-zinc-200">
                    {camel.hp.toFixed(1)} / {camel.maxHp}
                  </span>
                </div>
                <div className="h-2 rounded-full bg-zinc-800 overflow-hidden">
                  <div className="h-full bg-rose-500" style={{ width: `${hpPct}%` }} />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="flex items-center gap-1.5 text-amber-300 font-medium">
                    <Utensils className="w-3.5 h-3.5 text-amber-400" />
                    Сытость
                  </span>
                  <span className="font-mono-num text-zinc-200">
                    {Math.round(camel.hunger)} / {camel.maxHunger}
                  </span>
                </div>
                <div className="h-2 rounded-full bg-zinc-800 overflow-hidden">
                  <div className="h-full bg-amber-400" style={{ width: `${hungerPct}%` }} />
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5 pt-1">
                {CAMEL_FOOD_IDS.map((fid) => {
                  const cnt = foodCounts.get(fid) || 0;
                  return (
                    <button
                      key={fid}
                      type="button"
                      disabled={cnt <= 0}
                      onClick={() => onFeedCamel(fid)}
                      className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs cursor-pointer ${
                        cnt > 0
                          ? 'bg-zinc-900 border-emerald-700/60 hover:bg-emerald-950/40 text-zinc-100'
                          : 'bg-zinc-950/60 border-zinc-800 text-zinc-500 cursor-not-allowed'
                      }`}
                    >
                      <img src={getItemIconUrl(fid)} alt="" className="w-4 h-4" />
                      <span>{ITEMS[fid].name}</span>
                      <span className="font-mono-num text-zinc-400">×{cnt}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 2 Backpack Slots */}
            <div className="bg-zinc-950/65 border border-zinc-800 rounded-xl p-3 flex flex-col justify-between gap-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-amber-200 flex items-center gap-1.5">
                  <Backpack className="w-3.5 h-3.5 text-amber-400" />
                  Вьючные рюкзаки ({unlockedCargoCount} / 36 слотов груза)
                </span>
                <span className="text-[10px] text-zinc-400">
                  1 рюкзак = +18 слотов
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                {([0, 1] as const).map((bpIdx) => {
                  const bp = camel.backpacks[bpIdx];
                  const nextPlayerBp = playerBackpackSlots[0];
                  return (
                    <div
                      key={bpIdx}
                      className={`rounded-lg border p-2.5 flex items-center justify-between gap-2 ${
                        bp
                          ? 'border-amber-600/60 bg-amber-950/20'
                          : 'border-dashed border-zinc-700 bg-zinc-900/60'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        {bp ? (
                          <img
                            src={getItemIconUrl(bp.itemId)}
                            alt=""
                            className="w-7 h-7 object-contain shrink-0"
                          />
                        ) : (
                          <Backpack className="w-6 h-6 text-zinc-600 shrink-0" />
                        )}
                        <div className="min-w-0">
                          <div className="text-xs font-semibold truncate">
                            {bp ? 'Рюкзак надет' : `Слот рюкзака ${bpIdx + 1}`}
                          </div>
                          <div className="text-[10px] text-zinc-400">
                            {bp ? '+18 слотов' : 'Пусто'}
                          </div>
                        </div>
                      </div>
                      {bp ? (
                        <button
                          type="button"
                          onClick={() => onSwapBackpackSlot(bpIdx, null)}
                          className="px-2 py-1 rounded bg-zinc-800 hover:bg-zinc-700 text-[11px] font-medium cursor-pointer shrink-0"
                        >
                          Снять
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={!nextPlayerBp}
                          onClick={() =>
                            nextPlayerBp && onSwapBackpackSlot(bpIdx, nextPlayerBp.idx)
                          }
                          className={`px-2 py-1 rounded text-[11px] font-semibold shrink-0 cursor-pointer ${
                            nextPlayerBp
                              ? 'bg-amber-500 hover:bg-amber-400 text-zinc-950'
                              : 'bg-zinc-800 text-zinc-500 cursor-not-allowed'
                          }`}
                        >
                          Надеть
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
              <p className="text-[11px] text-zinc-400">
                Нажмите на предмет в сумке ниже, а затем на пустой слот вьючного груза (или наоборот).
              </p>
            </div>
          </div>

          {/* Cargo + Player Bag Transfer */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-zinc-950/60 border border-zinc-800 rounded-xl p-3">
              <div className="text-xs font-semibold text-amber-200 mb-2">
                Груз верблюда ({unlockedCargoCount} слотов)
              </div>
              {unlockedCargoCount === 0 ? (
                <div className="h-36 flex items-center justify-center text-xs text-zinc-500 border border-dashed border-zinc-800 rounded-lg">
                  Наденьте хотя бы один рюкзак, чтобы перевозить груз.
                </div>
              ) : (
                <div className="grid grid-cols-6 gap-1.5">
                  {Array.from({ length: unlockedCargoCount }, (_, cIdx) => {
                    const slot = camel.cargo[cIdx] ?? null;
                    const rarity = slot ? getItemRarityMeta(slot.itemId) : null;
                    return (
                      <button
                        key={cIdx}
                        type="button"
                        onClick={() => {
                          if (selectedPlayerSlot !== null && !slot) {
                            onTransferCargo(cIdx, false, selectedPlayerSlot);
                            setSelectedPlayerSlot(null);
                          } else if (slot) {
                            onTransferCargo(cIdx, true);
                          }
                        }}
                        title={
                          slot
                            ? `${ITEMS[slot.itemId].name} (Клик — забрать в сумку)`
                            : selectedPlayerSlot !== null
                            ? 'Положить выбранный предмет'
                            : 'Пусто'
                        }
                        className={`relative aspect-square rounded-md border flex items-center justify-center cursor-pointer ${
                          slot && rarity
                            ? `${rarity.borderClass} bg-zinc-900/90 hover:brightness-125`
                            : selectedPlayerSlot !== null
                            ? 'border-amber-500/60 bg-amber-950/20 hover:bg-amber-900/30'
                            : 'border-zinc-800 bg-zinc-900/60'
                        }`}
                      >
                        {slot && (
                          <>
                            <img
                              src={getItemIconUrl(slot.itemId, (slot.waterStored ?? 0) > 0)}
                              alt={ITEMS[slot.itemId].name}
                              className="w-7 h-7 object-contain"
                            />
                            {slot.count > 1 && (
                              <span className="absolute bottom-0.5 right-1 text-[10px] font-mono-num font-bold text-white drop-shadow">
                                {slot.count}
                              </span>
                            )}
                          </>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="bg-zinc-950/60 border border-zinc-800 rounded-xl p-3">
              <div className="text-xs font-semibold text-zinc-300 mb-2">
                Ваш инвентарь ({bagLimit} слотов · клик — выбрать для погрузки)
              </div>
              <div className="grid grid-cols-6 gap-1.5">
                {playerSlots.slice(0, bagLimit).map((slot, idx) => {
                  const rarity = slot ? getItemRarityMeta(slot.itemId) : null;
                  const isSel = selectedPlayerSlot === idx;
                  return (
                    <button
                      key={idx}
                      type="button"
                      disabled={!slot}
                      onClick={() => {
                        if (!slot) return;
                        if (isSel) {
                          setSelectedPlayerSlot(null);
                        } else {
                          const firstEmpty = Array.from(
                            { length: unlockedCargoCount },
                            (_, c) => c,
                          ).find((c) => !camel.cargo[c]);
                          if (firstEmpty !== undefined) {
                            onTransferCargo(firstEmpty, false, idx);
                            setSelectedPlayerSlot(null);
                          } else {
                            setSelectedPlayerSlot(idx);
                          }
                        }
                      }}
                      title={
                        slot
                          ? `${ITEMS[slot.itemId].name} (Клик — положить на верблюда)`
                          : 'Пусто'
                      }
                      className={`relative aspect-square rounded-md border flex items-center justify-center cursor-pointer ${
                        isSel
                          ? 'border-amber-400 bg-amber-500/20'
                          : slot && rarity
                          ? `${rarity.borderClass} bg-zinc-900/90 hover:brightness-125`
                          : 'border-zinc-800/80 bg-zinc-950/50 cursor-default'
                      }`}
                    >
                      {slot && (
                        <>
                          <img
                            src={getItemIconUrl(slot.itemId, (slot.waterStored ?? 0) > 0)}
                            alt={ITEMS[slot.itemId].name}
                            className="w-7 h-7 object-contain"
                          />
                          {slot.count > 1 && (
                            <span className="absolute bottom-0.5 right-1 text-[10px] font-mono-num font-bold text-white drop-shadow">
                              {slot.count}
                            </span>
                          )}
                        </>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
