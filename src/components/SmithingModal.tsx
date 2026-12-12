import React, { useMemo } from 'react';
import { Anvil, Check, Shield, Skull, Wrench, X } from 'lucide-react';
import { ArmorSlotType, GameMode, InventorySlot, ItemId } from '../game/types';
import {
  ITEMS,
  SMITHING_RECIPES,
  SmithingRecipe,
  getItemIconUrl,
  getItemRarityMeta,
} from '../game/items';

export type RepairArmorTarget =
  | { kind: 'equipped'; slot: ArmorSlotType }
  | { kind: 'bag'; index: number };

interface SmithingModalProps {
  gameMode: GameMode;
  slots: (InventorySlot | null)[];
  armor: Record<ArmorSlotType, InventorySlot | null>;
  onCraftSmithing: (recipe: SmithingRecipe) => void;
  onRepairArmor: (target: RepairArmorTarget) => void;
  onPoisonCoatItem?: (slotIndex: number) => void;
  onClose: () => void;
}

const GROUPS: { id: SmithingRecipe['group']; title: string }[] = [
  { id: 'ingot', title: 'Редкие сплавы' },
  { id: 'gear', title: 'Заражённое оружие и инструменты (+50% прочности)' },
  { id: 'armor', title: 'Металлическая плотная броня (90 прочности)' },
];

export const SmithingModal: React.FC<SmithingModalProps> = ({
  gameMode,
  slots,
  armor,
  onCraftSmithing,
  onRepairArmor,
  onPoisonCoatItem,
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

  const chitinClothCount = itemCounts.get(ItemId.ChitinCloth) || 0;
  const stingerCount = itemCounts.get(ItemId.ScorpionStinger) || 0;

  const coatableWeapons = useMemo(() => {
    const out: { index: number; slot: InventorySlot }[] = [];
    slots.forEach((s, idx) => {
      if (!s) return;
      const def = ITEMS[s.itemId];
      if (
        (def.toolKind === 'weapon' ||
          s.itemId === ItemId.Bow ||
          s.itemId === ItemId.OctopusBow) &&
        !s.poisonMod
      ) {
        out.push({ index: idx, slot: s });
      }
    });
    return out;
  }, [slots]);

  const repairableList = useMemo(() => {
    const out: {
      key: string;
      slot: InventorySlot;
      locationLabel: string;
      target: RepairArmorTarget;
    }[] = [];
    for (const k of ['head', 'chest', 'legs', 'feet'] as ArmorSlotType[]) {
      const piece = armor[k];
      if (
        piece &&
        piece.durability !== undefined &&
        piece.maxDurability &&
        piece.durability < piece.maxDurability
      ) {
        out.push({
          key: `eq_${k}`,
          slot: piece,
          locationLabel: 'Надето',
          target: { kind: 'equipped', slot: k },
        });
      }
    }
    slots.forEach((s, idx) => {
      if (!s) return;
      const def = ITEMS[s.itemId];
      if (
        def.armorSlot &&
        s.durability !== undefined &&
        s.maxDurability &&
        s.durability < s.maxDurability
      ) {
        out.push({
          key: `bag_${idx}`,
          slot: s,
          locationLabel: `Слот ${idx + 1}`,
          target: { kind: 'bag', index: idx },
        });
      }
    });
    return out;
  }, [armor, slots]);

  const canCraft = (recipe: SmithingRecipe) =>
    isCreative ||
    recipe.ingredients.every(
      (ing) => (itemCounts.get(ing.itemId) || 0) >= ing.count,
    );

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-zinc-950/80 p-2 sm:p-4">
      <div className="w-full max-w-4xl h-[min(700px,92dvh)] bg-zinc-900 border border-zinc-700/80 rounded-xl shadow-2xl flex flex-col overflow-hidden text-zinc-100">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 sm:px-5 py-3 border-b border-zinc-800 bg-zinc-950/70 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-slate-800 border border-slate-600/70 flex items-center justify-center shrink-0">
              <Anvil className="w-5 h-5 text-slate-200" />
            </div>
            <div>
              <h2 className="font-display text-base sm:text-lg font-semibold leading-tight text-zinc-100">
                Стол кузнеца
              </h2>
              <p className="text-[11px] text-zinc-400">
                Ковка сплавов, заражённого снаряжения, брони и починка хитиновой тканью
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="min-h-[40px] flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs font-medium text-zinc-200 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
            <span className="hidden sm:inline">Закрыть (E / Esc)</span>
            <span className="sm:hidden">Закрыть</span>
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto thin-scroll p-3 sm:p-5">
          <div className="flex flex-col gap-5">
            {/* Chitin Cloth Armor Repair */}
            <div className="rounded-xl border border-cyan-700/50 bg-zinc-950/70 p-4 flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Shield className="w-4 h-4 text-cyan-400" />
                  <span className="text-xs font-semibold uppercase tracking-wider text-cyan-200">
                    Починка брони (1 Хитиновая ткань = +20% макс. прочности)
                  </span>
                </div>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-zinc-900 border border-zinc-700 text-xs font-mono-num text-zinc-200">
                  <img src={getItemIconUrl(ItemId.ChitinCloth)} alt="" className="w-4 h-4" />
                  <span>{isCreative ? '∞' : chitinClothCount}</span>
                </span>
              </div>

              {repairableList.length === 0 ? (
                <div className="text-xs text-zinc-500">
                  Повреждённой брони в экипировке и инвентаре нет.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {repairableList.map((entry) => {
                    const def = ITEMS[entry.slot.itemId];
                    const dur = entry.slot.durability ?? 0;
                    const maxD = entry.slot.maxDurability ?? 1;
                    const pct = Math.max(0, Math.min(100, (dur / maxD) * 100));
                    const canRepair = isCreative || chitinClothCount >= 1;
                    return (
                      <div
                        key={entry.key}
                        className="flex items-center justify-between gap-3 rounded-lg border border-zinc-800 bg-zinc-900/90 p-2.5"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <img
                            src={getItemIconUrl(entry.slot.itemId)}
                            alt={def.name}
                            className="w-8 h-8 object-contain shrink-0"
                          />
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-zinc-100 truncate">
                              {def.name}{' '}
                              <span className="text-[10px] font-normal text-zinc-400">
                                ({entry.locationLabel})
                              </span>
                            </div>
                            <div className="text-[11px] font-mono-num text-zinc-400">
                              {dur} / {maxD} ({Math.round(pct)}%)
                            </div>
                          </div>
                        </div>

                        <button
                          type="button"
                          disabled={!canRepair}
                          onClick={() => onRepairArmor(entry.target)}
                          className={`min-h-[40px] flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold shrink-0 cursor-pointer ${
                            canRepair
                              ? 'bg-cyan-500 hover:bg-cyan-400 text-zinc-950'
                              : 'bg-zinc-800 text-zinc-500 cursor-not-allowed'
                          }`}
                        >
                          <Wrench className="w-3.5 h-3.5" />
                          <span>+20%</span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Poison Coating via Scorpion Stingers */}
            {onPoisonCoatItem && (
              <div className="rounded-xl border border-lime-700/50 bg-zinc-950/70 p-4 flex flex-col gap-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Skull className="w-4 h-4 text-lime-400" />
                    <span className="text-xs font-semibold uppercase tracking-wider text-lime-200">
                      Отравление оружия (4 × Жало скорпиона = 20% шанс яда на 5с)
                    </span>
                  </div>
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-zinc-900 border border-zinc-700 text-xs font-mono-num text-zinc-200">
                    <img src={getItemIconUrl(ItemId.ScorpionStinger)} alt="" className="w-4 h-4" />
                    <span>{isCreative ? '∞' : stingerCount}</span>
                  </span>
                </div>

                {coatableWeapons.length === 0 ? (
                  <div className="text-xs text-zinc-500">
                    В инвентаре нет подходящего оружия или лука без ядовитого покрытия.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {coatableWeapons.map((entry) => {
                      const def = ITEMS[entry.slot.itemId];
                      const canCoat = isCreative || stingerCount >= 4;
                      return (
                        <div
                          key={`coat_${entry.index}`}
                          className="flex items-center justify-between gap-3 rounded-lg border border-zinc-800 bg-zinc-900/90 p-2.5"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <img
                              src={getItemIconUrl(entry.slot.itemId)}
                              alt={def.name}
                              className="w-8 h-8 object-contain shrink-0"
                            />
                            <div className="min-w-0">
                              <div className="text-xs font-semibold text-zinc-100 truncate">
                                {def.name}
                              </div>
                              <div className="text-[11px] font-mono-num text-zinc-400">
                                Слот {entry.index + 1}
                              </div>
                            </div>
                          </div>

                          <button
                            type="button"
                            disabled={!canCoat}
                            onClick={() => onPoisonCoatItem(entry.index)}
                            className={`min-h-[40px] flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold shrink-0 cursor-pointer ${
                              canCoat
                                ? 'bg-lime-500 hover:bg-lime-400 text-zinc-950'
                                : 'bg-zinc-800 text-zinc-500 cursor-not-allowed'
                            }`}
                          >
                            <Skull className="w-3.5 h-3.5" />
                            <span>Нанести (4 жала)</span>
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {GROUPS.map((group) => {
              const groupRecipes = SMITHING_RECIPES.filter(
                (r) => r.group === group.id,
              );
              return (
                <div key={group.id} className="flex flex-col gap-2.5">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                    {group.title}
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {groupRecipes.map((recipe) => {
                      const outDef = ITEMS[recipe.outputItem];
                      const rarity = getItemRarityMeta(recipe.outputItem);
                      const ready = canCraft(recipe);
                      return (
                        <div
                          key={recipe.id}
                          className={`rounded-xl border p-3.5 flex flex-col justify-between gap-3 bg-zinc-950/65 ${
                            ready ? rarity.borderClass : 'border-zinc-800'
                          }`}
                        >
                          <div className="flex items-start gap-3">
                            <div
                              className={`w-12 h-12 rounded-lg bg-zinc-900 border ${rarity.borderClass} flex items-center justify-center shrink-0`}
                            >
                              <img
                                src={getItemIconUrl(recipe.outputItem)}
                                alt={outDef.name}
                                className="w-8 h-8 object-contain"
                              />
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span
                                  className={`text-sm font-semibold ${rarity.textClass}`}
                                >
                                  {outDef.name}
                                  {recipe.outputCount > 1
                                    ? ` ×${recipe.outputCount}`
                                    : ''}
                                </span>
                                <span
                                  className={`text-[10px] font-semibold px-1.5 py-0.5 rounded border ${rarity.badgeClass}`}
                                >
                                  {rarity.label}
                                </span>
                              </div>
                              <p className="text-[11px] text-zinc-400 mt-1 leading-relaxed">
                                {outDef.description}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center justify-between gap-2 pt-2 border-t border-zinc-800/80">
                            <div className="flex flex-wrap gap-1.5">
                              {recipe.ingredients.map((ing) => {
                                const have = itemCounts.get(ing.itemId) || 0;
                                const ok = isCreative || have >= ing.count;
                                return (
                                  <span
                                    key={ing.itemId}
                                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[11px] font-mono-num ${
                                      ok
                                        ? 'border-emerald-800/60 bg-emerald-950/25 text-emerald-200'
                                        : 'border-rose-900/60 bg-rose-950/25 text-rose-300'
                                    }`}
                                    title={ITEMS[ing.itemId].name}
                                  >
                                    <img
                                      src={getItemIconUrl(ing.itemId)}
                                      alt=""
                                      className="w-3.5 h-3.5"
                                    />
                                    <span className="max-w-[96px] truncate font-sans text-[10px]">
                                      {ITEMS[ing.itemId].name}
                                    </span>
                                    <span>
                                      {isCreative ? ing.count : `${have}/${ing.count}`}
                                    </span>
                                    {ok && <Check className="w-3 h-3 text-emerald-400" />}
                                  </span>
                                );
                              })}
                            </div>

                            <button
                              disabled={!ready}
                              onClick={() => onCraftSmithing(recipe)}
                              className={`min-h-[40px] px-3.5 py-1.5 rounded-lg text-xs font-semibold shrink-0 transition-colors cursor-pointer ${
                                ready
                                  ? 'bg-amber-500 hover:bg-amber-400 text-zinc-950 shadow-md shadow-amber-500/20'
                                  : 'bg-zinc-800 text-zinc-500 cursor-not-allowed'
                              }`}
                            >
                              Выковать
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
