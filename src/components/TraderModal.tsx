import React, { useMemo } from 'react';
import { ArrowRight, Coins, Lock, Pickaxe, Sparkles, X } from 'lucide-react';
import {
  GameMode,
  InventorySlot,
  ItemId,
  ITEM_MOD_LABELS,
  ProspectorTraderState,
} from '../game/types';
import {
  ITEMS,
  getItemIconUrl,
  getItemRarityMeta,
  getModRequirementForItem,
} from '../game/items';

interface TraderModalProps {
  gameMode: GameMode;
  traderState: ProspectorTraderState;
  slots: (InventorySlot | null)[];
  selectedHotbar: number;
  silver: number;
  onTradeBarter: (
    giveSilver: number,
    takeItem: ItemId,
    takeCount: number,
  ) => void;
  onModifyHeldItem: () => void;
  onClose: () => void;
}

export const TraderModal: React.FC<TraderModalProps> = ({
  gameMode,
  traderState,
  slots,
  selectedHotbar,
  silver,
  onTradeBarter,
  onModifyHeldItem,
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

  const heldSlot = slots[selectedHotbar] ?? null;
  const heldDef = heldSlot ? ITEMS[heldSlot.itemId] : null;
  const heldRarity = heldSlot ? getItemRarityMeta(heldSlot.itemId) : null;
  const heldReq = heldSlot ? getModRequirementForItem(heldSlot.itemId) : null;
  const heldAlreadyModified = Boolean(heldSlot?.mod);
  const heldIngredientCount = heldReq ? itemCounts.get(heldReq.ingredient) || 0 : 0;
  const canModifyHeld = Boolean(
    heldSlot &&
      heldReq &&
      !heldAlreadyModified &&
      (isCreative || heldIngredientCount >= heldReq.count),
  );

  const bonusUnlocked = traderState.tradesCompleted >= 2;
  const baseOffers = traderState.offers.slice(0, 4);
  const bonusOffers = traderState.offers.slice(4, 6);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-zinc-950/80 p-4">
      <div className="w-full max-w-4xl h-[min(720px,90vh)] bg-zinc-900 border border-amber-700/60 rounded-xl shadow-2xl flex flex-col overflow-hidden text-zinc-100">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-zinc-800 bg-zinc-950/75">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-amber-950/70 border border-amber-500/50 flex items-center justify-center">
              <Pickaxe className="w-5 h-5 text-amber-300" />
            </div>
            <div>
              <h2 className="font-display text-lg font-semibold leading-tight text-amber-100">
                Гоблин-старатель
              </h2>
              <p className="text-[11px] text-zinc-400">
                Торговля за серебро и модификация предмета в активной руке
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-slate-600/60 text-xs font-mono-num text-slate-200">
              <Coins className="w-3.5 h-3.5 text-slate-300" />
              <span>{silver}</span>
            </div>
            <button
              onClick={onClose}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs font-medium text-zinc-200 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
              <span>Закрыть (E / Esc)</span>
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto thin-scroll p-5 flex flex-col gap-5">
          {/* Held-item Upgrade Section */}
          <div className="rounded-xl border border-violet-700/50 bg-zinc-950/75 p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-violet-400" />
                <h3 className="text-sm font-semibold text-violet-200">
                  Модификация предмета в руке (слот #{selectedHotbar + 1})
                </h3>
              </div>
              <span className="text-[11px] text-zinc-400">
                Предмет должен быть в выбранном слоте хотбара
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-2 text-[11px] text-zinc-300 bg-zinc-900/90 border border-zinc-800 rounded-lg p-2.5">
              <div>
                <span className="text-violet-300 font-semibold">острота</span> — Оружие + 4 бивня кабана (+25% урона, +50 прочн.)
              </div>
              <div>
                <span className="text-violet-300 font-semibold">шипы</span> — Плотная / металл. броня + 2 клыка вожака (отдача 25%, +50 прочн.)
              </div>
              <div>
                <span className="text-violet-300 font-semibold">мощность</span> — Кирка / топор / лопата + 2 когтя медведя (+25% скор., +50 прочн.)
              </div>
            </div>

            {heldSlot && heldDef && heldRarity ? (
              <div
                className={`rounded-lg border ${heldRarity.borderClass} bg-zinc-900/80 p-3 flex items-center justify-between gap-3 flex-wrap`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-11 h-11 rounded-lg bg-zinc-950 border ${heldRarity.borderClass} flex items-center justify-center shrink-0`}
                  >
                    <img
                      src={getItemIconUrl(heldSlot.itemId)}
                      alt={heldDef.name}
                      className="w-8 h-8 object-contain"
                    />
                  </div>
                  <div className="min-w-0">
                    <div className={`text-sm font-semibold truncate ${heldRarity.textClass}`}>
                      {heldDef.name}
                    </div>
                    {heldAlreadyModified && heldSlot.mod ? (
                      <div className="text-xs text-violet-300 italic">
                        Модификация уже нанесена: {ITEM_MOD_LABELS[heldSlot.mod]}
                      </div>
                    ) : heldReq ? (
                      <div className="text-xs text-violet-300">
                        Доступно улучшение: <span className="font-semibold">{heldReq.modName}</span> ({heldReq.effectText})
                      </div>
                    ) : (
                      <div className="text-xs text-zinc-400">
                        Этот предмет нельзя улучшить у гоблина-старателя
                      </div>
                    )}
                    {heldSlot.durability !== undefined && heldSlot.maxDurability && (
                      <div className="text-[11px] font-mono-num text-zinc-400 mt-0.5">
                        Прочность: {heldSlot.durability} / {heldSlot.maxDurability}
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2.5 shrink-0">
                  {heldReq && !heldAlreadyModified && (
                    <span
                      className={`inline-flex items-center gap-1.5 text-xs font-mono-num px-2.5 py-1.5 rounded-md border ${
                        isCreative || heldIngredientCount >= heldReq.count
                          ? 'border-emerald-800/70 bg-emerald-950/35 text-emerald-300'
                          : 'border-rose-900/70 bg-rose-950/35 text-rose-300'
                      }`}
                    >
                      <img
                        src={getItemIconUrl(heldReq.ingredient)}
                        alt={ITEMS[heldReq.ingredient].name}
                        className="w-4 h-4"
                      />
                      <span>{ITEMS[heldReq.ingredient].name}</span>
                      <span className="font-bold">
                        {isCreative ? heldReq.count : `${heldIngredientCount}/${heldReq.count}`}
                      </span>
                    </span>
                  )}
                  <button
                    disabled={!canModifyHeld}
                    onClick={onModifyHeldItem}
                    className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                      heldAlreadyModified
                        ? 'bg-violet-950/70 text-violet-300 cursor-default'
                        : canModifyHeld
                        ? 'bg-violet-500 hover:bg-violet-400 text-zinc-950 shadow-md shadow-violet-500/20'
                        : 'bg-zinc-800 text-zinc-500 cursor-not-allowed'
                    }`}
                  >
                    {heldAlreadyModified ? 'Улучшено' : 'Улучшить предмет в руке'}
                  </button>
                </div>
              </div>
            ) : (
              <div className="rounded-lg border border-zinc-800 bg-zinc-900/60 px-4 py-4 text-xs text-zinc-400 text-center">
                В активном слоте (#{selectedHotbar + 1}) пусто. Возьмите в руку оружие, инструмент или плотную/металлическую броню.
              </div>
            )}
          </div>

          {/* One-Way Randomized Offers Section */}
          <div className="flex flex-col gap-2.5">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2">
                <ArrowRight className="w-4 h-4 text-amber-400" />
                <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-300">
                  Предложения старателя
                </h3>
              </div>
              <span className="text-[11px] font-mono-num text-amber-300/90">
                Сделок с этим старателем: {traderState.tradesCompleted}
              </span>
            </div>

            <div className="flex flex-col gap-2.5">
              {baseOffers.map((offer) => {
                const getDef = ITEMS[offer.getItem];
                const getRarity = getItemRarityMeta(offer.getItem);
                const canTrade = isCreative || silver >= offer.giveSilver;

                return (
                  <div
                    key={offer.id}
                    className="rounded-xl border border-zinc-800 bg-zinc-950/70 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`flex items-center gap-2 bg-zinc-900 border rounded-lg px-2.5 py-1.5 ${
                          canTrade ? 'border-slate-500/70' : 'border-rose-800/70'
                        }`}
                      >
                        <Coins className="w-5 h-5 text-slate-200 shrink-0" />
                        <div className="text-xs">
                          <div className="font-semibold text-slate-100 font-mono-num">
                            {offer.giveSilver} серебра
                          </div>
                          <div className="text-[10px] font-mono-num text-zinc-400">
                            У вас: {isCreative ? '∞' : silver}
                          </div>
                        </div>
                      </div>

                      <ArrowRight className="w-4 h-4 text-amber-400 shrink-0" />

                      <div className={`flex items-center gap-2 bg-zinc-900 border ${getRarity.borderClass} rounded-lg px-2.5 py-1.5`}>
                        <img
                          src={getItemIconUrl(offer.getItem)}
                          alt={getDef.name}
                          className="w-6 h-6 object-contain"
                        />
                        <div className="text-xs">
                          <div className={`font-semibold ${getRarity.textClass}`}>
                            {getDef.name} ×{offer.getCount}
                          </div>
                          <div className="text-[10px] text-zinc-500">Вы получите</div>
                        </div>
                      </div>
                    </div>

                    <button
                      disabled={!canTrade}
                      onClick={() =>
                        onTradeBarter(
                          offer.giveSilver,
                          offer.getItem,
                          offer.getCount,
                        )
                      }
                      className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer shrink-0 ${
                        canTrade
                          ? 'bg-amber-500 hover:bg-amber-400 text-zinc-950'
                          : 'bg-zinc-800 text-zinc-500 cursor-not-allowed'
                      }`}
                    >
                      Купить
                    </button>
                  </div>
                );
              })}

              {/* 2 Bonus Offers unlocked after 2 completed trades with this prospector */}
              <div className="pt-1 flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                  Особые предложения (+2)
                </span>
                <span className="text-[11px] text-zinc-400">
                  {bonusUnlocked
                    ? 'Разблокированы'
                    : `Поторгуйтесь ещё ${2 - traderState.tradesCompleted} раз(а)`}
                </span>
              </div>

              {bonusOffers.map((offer) => {
                if (!bonusUnlocked) {
                  return (
                    <div
                      key={offer.id}
                      className="rounded-xl border border-zinc-800/80 bg-zinc-950/45 px-4 py-3 flex items-center justify-between gap-3 text-zinc-500"
                    >
                      <div className="flex items-center gap-2.5 text-xs">
                        <Lock className="w-4 h-4 text-amber-500/70 shrink-0" />
                        <span>
                          Откроется после 2 сделок с этим старателем ({traderState.tradesCompleted}/2)
                        </span>
                      </div>
                      <span className="text-[11px] font-mono-num text-zinc-600">Закрыто</span>
                    </div>
                  );
                }

                const getDef = ITEMS[offer.getItem];
                const getRarity = getItemRarityMeta(offer.getItem);
                const canTrade = isCreative || silver >= offer.giveSilver;

                return (
                  <div
                    key={offer.id}
                    className="rounded-xl border border-amber-700/50 bg-amber-950/15 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`flex items-center gap-2 bg-zinc-900 border rounded-lg px-2.5 py-1.5 ${
                          canTrade ? 'border-slate-500/70' : 'border-rose-800/70'
                        }`}
                      >
                        <Coins className="w-5 h-5 text-slate-200 shrink-0" />
                        <div className="text-xs">
                          <div className="font-semibold text-slate-100 font-mono-num">
                            {offer.giveSilver} серебра
                          </div>
                          <div className="text-[10px] font-mono-num text-zinc-400">
                            У вас: {isCreative ? '∞' : silver}
                          </div>
                        </div>
                      </div>

                      <ArrowRight className="w-4 h-4 text-amber-400 shrink-0" />

                      <div className={`flex items-center gap-2 bg-zinc-900 border ${getRarity.borderClass} rounded-lg px-2.5 py-1.5`}>
                        <img
                          src={getItemIconUrl(offer.getItem)}
                          alt={getDef.name}
                          className="w-6 h-6 object-contain"
                        />
                        <div className="text-xs">
                          <div className={`font-semibold ${getRarity.textClass}`}>
                            {getDef.name} ×{offer.getCount}
                          </div>
                          <div className="text-[10px] text-amber-300/80">Особая сделка</div>
                        </div>
                      </div>
                    </div>

                    <button
                      disabled={!canTrade}
                      onClick={() =>
                        onTradeBarter(
                          offer.giveSilver,
                          offer.getItem,
                          offer.getCount,
                        )
                      }
                      className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer shrink-0 ${
                        canTrade
                          ? 'bg-emerald-500 hover:bg-emerald-400 text-zinc-950'
                          : 'bg-zinc-800 text-zinc-500 cursor-not-allowed'
                      }`}
                    >
                      Купить
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
