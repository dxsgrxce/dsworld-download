import React, { useState } from 'react';
import { Flame, X, ArrowRight } from 'lucide-react';
import { FurnaceState, InventorySlot, ItemId } from '../game/types';
import {
  ITEMS,
  SMELT_RECIPES,
  getItemIconUrl,
  getItemRarityMeta,
} from '../game/items';

interface FurnaceModalProps {
  furnace: FurnaceState;
  slots: (InventorySlot | null)[];
  onInsertInput: (itemId: ItemId, insertAll?: boolean) => void;
  onInsertFuel: (itemId: ItemId, insertAll?: boolean) => void;
  onTakeInput: () => void;
  onTakeFuel: () => void;
  onTakeOutput: () => void;
  onClose: () => void;
}

export const FurnaceModal: React.FC<FurnaceModalProps> = ({
  furnace,
  slots,
  onInsertInput,
  onInsertFuel,
  onTakeInput,
  onTakeFuel,
  onTakeOutput,
  onClose,
}) => {
  const [insertAllMode, setInsertAllMode] = useState(false);
  // Aggregate available smeltable & fuel items from inventory
  const counts = new Map<ItemId, number>();
  for (const s of slots) {
    if (!s) continue;
    counts.set(s.itemId, (counts.get(s.itemId) || 0) + s.count);
  }

  const smeltables = Array.from(counts.entries()).filter(
    ([id]) => Boolean(SMELT_RECIPES[id]),
  );
  const fuels = Array.from(counts.entries()).filter(
    ([id]) => Boolean(ITEMS[id].fuelSeconds),
  );

  const smeltPct =
    furnace.smeltTotal > 0
      ? Math.min(100, (furnace.smeltProgress / furnace.smeltTotal) * 100)
      : 0;
  const burnPct =
    furnace.burnTotal > 0
      ? Math.min(100, (furnace.burnRemaining / furnace.burnTotal) * 100)
      : 0;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-zinc-950/75 p-2 sm:p-4">
      <div className="w-full max-w-2xl max-h-[92dvh] bg-zinc-900 border border-zinc-700/80 rounded-xl shadow-2xl overflow-hidden flex flex-col text-zinc-100">
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 sm:px-5 py-3 border-b border-zinc-800 bg-zinc-950/60 shrink-0">
          <div className="flex items-center gap-3">
            <Flame className="w-5 h-5 text-amber-400" />
            <h2 className="font-display text-base sm:text-lg font-semibold">
              {furnace.isImproved ? 'Улучшенная печь (×2 скорость)' : 'Печка'}
            </h2>
          </div>
          <button
            onClick={onClose}
            className="min-h-[40px] flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs font-medium cursor-pointer"
          >
            <X className="w-4 h-4" />
            <span>Закрыть</span>
          </button>
        </div>

        <div className="p-4 sm:p-5 grid grid-cols-1 md:grid-cols-12 gap-5 overflow-y-auto thin-scroll">
          {/* Furnace Slots */}
          <div className="md:col-span-5 flex flex-col items-center justify-center gap-4 bg-zinc-950/60 border border-zinc-800 rounded-xl p-4">
            <div className="flex items-center gap-4">
              {/* Input Slot */}
              <div className="flex flex-col items-center gap-1">
                <span className="text-[11px] text-zinc-400">Сырьё</span>
                <button
                  onClick={onTakeInput}
                  title="Забрать сырьё"
                  className={`relative w-16 h-16 rounded-lg border bg-zinc-900 hover:border-amber-400 flex items-center justify-center cursor-pointer ${
                    furnace.inputItem && furnace.inputCount > 0
                      ? getItemRarityMeta(furnace.inputItem).borderClass
                      : 'border-zinc-700'
                  }`}
                >
                  {furnace.inputItem && furnace.inputCount > 0 && (
                    <>
                      <img
                        src={getItemIconUrl(furnace.inputItem)}
                        alt=""
                        className="w-10 h-10"
                      />
                      <span className="absolute bottom-1 right-1.5 text-xs font-mono-num font-bold">
                        {furnace.inputCount}
                      </span>
                    </>
                  )}
                </button>
              </div>

              {/* Progress Arrow */}
              <div className="flex flex-col items-center gap-1 w-16">
                <ArrowRight className="w-5 h-5 text-zinc-400" />
                <div className="w-full h-2 rounded-full bg-zinc-800 overflow-hidden">
                  <div
                    className="h-full bg-amber-400 transition-all duration-100"
                    style={{ width: `${smeltPct}%` }}
                  />
                </div>
              </div>

              {/* Output Slot */}
              <div className="flex flex-col items-center gap-1">
                <span className="text-[11px] text-zinc-400">Готово</span>
                <button
                  onClick={onTakeOutput}
                  title="Забрать результат"
                  className={`relative w-16 h-16 rounded-lg border bg-zinc-900 hover:border-emerald-400 flex items-center justify-center cursor-pointer ${
                    furnace.outputItem && furnace.outputCount > 0
                      ? getItemRarityMeta(furnace.outputItem).borderClass
                      : 'border-emerald-700/80'
                  }`}
                >
                  {furnace.outputItem && furnace.outputCount > 0 && (
                    <>
                      <img
                        src={getItemIconUrl(furnace.outputItem)}
                        alt=""
                        className="w-10 h-10"
                      />
                      <span className="absolute bottom-1 right-1.5 text-xs font-mono-num font-bold text-emerald-300">
                        {furnace.outputCount}
                      </span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Burn Meter + Fuel Slot */}
            <div className="flex items-center gap-3 w-full justify-center pt-2 border-t border-zinc-800">
              <div className="flex flex-col items-center gap-1">
                <span className="text-[11px] text-zinc-400">Топливо</span>
                <button
                  onClick={onTakeFuel}
                  title="Забрать топливо"
                  className={`relative w-14 h-14 rounded-lg border bg-zinc-900 hover:border-amber-400 flex items-center justify-center cursor-pointer ${
                    furnace.fuelItem && furnace.fuelCount > 0
                      ? getItemRarityMeta(furnace.fuelItem).borderClass
                      : 'border-zinc-700'
                  }`}
                >
                  {furnace.fuelItem && furnace.fuelCount > 0 && (
                    <>
                      <img
                        src={getItemIconUrl(furnace.fuelItem)}
                        alt=""
                        className="w-8 h-8"
                      />
                      <span className="absolute bottom-0.5 right-1 text-[11px] font-mono-num font-bold">
                        {furnace.fuelCount}
                      </span>
                    </>
                  )}
                </button>
              </div>
              <div className="flex-1 max-w-[140px]">
                <div className="flex justify-between text-[11px] text-zinc-400 mb-1">
                  <span>
                    Горение
                    {furnace.burnRemaining > 0 && (furnace.burnSpeedMult ?? 1) > 1 ? (
                      <span className="ml-1 text-emerald-400 font-semibold">
                        ×{furnace.burnSpeedMult}
                      </span>
                    ) : null}
                  </span>
                  <span className="font-mono-num">
                    {furnace.burnRemaining > 0
                      ? `${furnace.burnRemaining.toFixed(0)}с`
                      : 'Нет огня'}
                  </span>
                </div>
                <div className="h-2.5 rounded-full bg-zinc-800 overflow-hidden">
                  <div
                    className="h-full bg-orange-500 transition-all duration-150"
                    style={{ width: `${burnPct}%` }}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Quick Load From Inventory */}
          <div className="md:col-span-7 flex flex-col gap-4">
            <div className="flex items-center justify-between gap-2 bg-zinc-950/75 border border-zinc-800 rounded-xl px-3 py-2">
              <span className="text-[11px] font-semibold text-zinc-300">Загрузка по нажатию:</span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setInsertAllMode(false)}
                  className={`min-h-[34px] px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer ${
                    !insertAllMode
                      ? 'bg-amber-400 text-zinc-950 border-amber-300'
                      : 'bg-zinc-900 text-zinc-300 border-zinc-700 hover:bg-zinc-800'
                  }`}
                >
                  +1 шт.
                </button>
                <button
                  type="button"
                  onClick={() => setInsertAllMode(true)}
                  className={`min-h-[34px] px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer ${
                    insertAllMode
                      ? 'bg-amber-400 text-zinc-950 border-amber-300'
                      : 'bg-zinc-900 text-zinc-300 border-zinc-700 hover:bg-zinc-800'
                  }`}
                >
                  Загрузить всё
                </button>
              </div>
            </div>

            <div>
              <div className="text-xs font-semibold text-zinc-300 mb-2">
                Загрузить для переплавки ({insertAllMode ? 'всё сразу' : 'по 1 шт. / Ctrl — всё'})
              </div>
              <div className="flex flex-wrap gap-2">
                {smeltables.length === 0 ? (
                  <span className="text-xs text-zinc-500">
                    В инвентаре нет руды, сырого кирпича, песка, сырого мяса, водорослей или грибов.
                  </span>
                ) : (
                  smeltables.map(([id, cnt]) => {
                    const rarity = getItemRarityMeta(id);
                    return (
                      <button
                        key={id}
                        onClick={(e) => onInsertInput(id, insertAllMode || e.ctrlKey || e.metaKey)}
                        title="ЛКМ — добавить 1 шт. · Ctrl+ЛКМ — загрузить всё"
                        className={`min-h-[40px] flex items-center gap-2 px-3 py-1.5 rounded-lg border ${rarity.borderClass} bg-zinc-800/80 hover:bg-zinc-700 text-xs cursor-pointer`}
                      >
                        <img src={getItemIconUrl(id)} alt="" className="w-4 h-4" />
                        <span className={`font-medium ${rarity.textClass}`}>{ITEMS[id].name}</span>
                        <span className="font-mono-num text-amber-300">×{cnt}</span>
                      </button>
                    );
                  })
                )}
              </div>
            </div>

            <div className="border-t border-zinc-800 pt-3">
              <div className="text-xs font-semibold text-zinc-300 mb-2">
                Загрузить топливо ({insertAllMode ? 'всё сразу' : 'по 1 шт. / Ctrl — всё'})
              </div>
              <div className="flex flex-wrap gap-2">
                {fuels.length === 0 ? (
                  <span className="text-xs text-zinc-500">
                    Нет биотоплива, угля или древесины в инвентаре.
                  </span>
                ) : (
                  fuels.map(([id, cnt]) => {
                    const rarity = getItemRarityMeta(id);
                    return (
                      <button
                        key={id}
                        onClick={(e) => onInsertFuel(id, insertAllMode || e.ctrlKey || e.metaKey)}
                        title="ЛКМ — добавить 1 шт. · Ctrl+ЛКМ — загрузить всё"
                        className={`min-h-[40px] flex items-center gap-2 px-3 py-1.5 rounded-lg border ${rarity.borderClass} bg-zinc-800/80 hover:bg-zinc-700 text-xs cursor-pointer`}
                      >
                        <img src={getItemIconUrl(id)} alt="" className="w-4 h-4" />
                        <span className={`font-medium ${rarity.textClass}`}>{ITEMS[id].name}</span>
                        <span className="font-mono-num text-orange-300">×{cnt}</span>
                      </button>
                    );
                  })
                )}
              </div>
            </div>

            <div className="text-[11px] text-zinc-400 bg-zinc-950/60 border border-zinc-800 rounded-lg p-3 leading-relaxed">
              Железная руда → Слиток · Сырой кирпич → Кирпич · Песок → Стекло · Мясо / Краб / Гриб / Водоросли → Жареная еда. Биотопливо плавит быстрее. Печь работает в фоне.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
