import React from 'react';
import { Hammer, ArrowUpCircle, Trash2, X } from 'lucide-react';
import {
  BuildingOption,
  GameMode,
  InventorySlot,
  ItemId,
  PlacedBuildingInfo,
  RecipeIngredient,
} from '../game/types';
import {
  BUILDING_OPTIONS,
  ITEMS,
  getItemIconUrl,
  getUpgradeOptionsForBuilding,
} from '../game/items';

interface BuildWheelOverlayProps {
  visible: boolean;
  gameMode: GameMode;
  isMobileControls?: boolean;
  selectedOptionId: string;
  hoveredOptionId: string | null;
  slots: (InventorySlot | null)[];
  onHoverOption: (id: string) => void;
  onSelectOption: (id: string) => void;
  onClose?: () => void;
}

export const BuildWheelOverlay: React.FC<BuildWheelOverlayProps> = React.memo(({
  visible,
  gameMode,
  isMobileControls = false,
  selectedOptionId,
  hoveredOptionId,
  slots,
  onHoverOption,
  onSelectOption,
  onClose,
}) => {
  if (!visible) return null;

  const isCreative = gameMode === 'creative';
  const counts = new Map<ItemId, number>();
  for (const s of slots) {
    if (!s) continue;
    counts.set(s.itemId, (counts.get(s.itemId) || 0) + s.count);
  }

  const canAfford = (cost: RecipeIngredient[]) =>
    isCreative || cost.every((c) => (counts.get(c.itemId) || 0) >= c.count);

  const groups: { title: string; kind: BuildingOption['kind'] }[] = [
    { title: 'Фундамент (2×2)', kind: 'foundation' },
    { title: 'Стены (2×2)', kind: 'wall' },
    { title: 'Двери (2×2)', kind: 'door' },
    { title: 'Окна (2×2)', kind: 'window' },
    { title: 'Крыша (2×2)', kind: 'roof' },
    { title: 'Накл. крыша', kind: 'sloped_roof' },
    { title: 'Угол крыши', kind: 'sloped_roof_corner' },
  ];

  const activeOpt =
    BUILDING_OPTIONS.find((o) => o.id === (hoveredOptionId || selectedOptionId)) ||
    BUILDING_OPTIONS[0];

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-30 flex items-center justify-center p-2 sm:p-4 select-none"
    >
      {/* Semi-transparent compact Rust-style build wheel overlay */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="pointer-events-auto bg-zinc-950/90 border border-zinc-600/60 rounded-2xl p-3 sm:p-4 w-[min(940px,96vw)] max-h-[88dvh] overflow-y-auto thin-scroll shadow-2xl text-zinc-100"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3 pb-2 border-b border-zinc-700/50">
          <div className="flex items-center gap-2 text-xs font-semibold text-amber-300">
            <Hammer className="w-4 h-4 shrink-0" />
            <span>Меню строительства</span>
            {isCreative && (
              <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/50 text-[10px] font-semibold text-emerald-300">
                Креатив · Безлимит
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[11px] text-zinc-300">
              {isMobileControls ? `Тап для выбора · ${activeOpt.label}` : `Выбрано: ${activeOpt.label}`}
            </span>
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                aria-label="Закрыть меню строительства"
                className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
          {groups.map((grp) => {
            const opts = BUILDING_OPTIONS.filter((o) => o.kind === grp.kind);
            return (
              <div key={grp.kind} className="flex flex-col gap-1.5">
                <div className="text-[11px] font-semibold text-zinc-300 truncate">
                  {grp.title}
                </div>
                {opts.map((opt) => {
                  const ok = canAfford(opt.cost);
                  const isSel =
                    (hoveredOptionId || selectedOptionId) === opt.id;
                  const isSloped =
                    opt.kind === 'sloped_roof' || opt.kind === 'sloped_roof_corner';
                  return (
                    <button
                      key={opt.id}
                      onMouseEnter={() => onHoverOption(opt.id)}
                      onClick={() => onSelectOption(opt.id)}
                      className={`text-left p-2.5 sm:p-2 min-h-[46px] rounded-lg border transition-all cursor-pointer active:scale-[0.98] ${
                        isSel
                          ? 'border-amber-400 bg-amber-500/25'
                          : ok
                          ? 'border-zinc-700/70 bg-zinc-900/60 hover:border-zinc-500'
                          : 'border-zinc-800/60 bg-zinc-950/40 opacity-60'
                      }`}
                    >
                      <div className="text-[11px] font-medium text-zinc-100 leading-tight">
                        {opt.tier === 'wood'
                          ? 'Дерево'
                          : opt.tier === 'concrete'
                          ? 'Бетон'
                          : opt.tier === 'stone'
                          ? 'Камень'
                          : opt.tier === 'brick'
                          ? isSloped
                            ? 'Черепица'
                            : 'Кирпич'
                          : 'Металл'}
                        {opt.id === 'window_metal' ? ' (Тонир.)' : ''}
                      </div>
                      <div className="flex flex-wrap gap-1.5 mt-1">
                        {isCreative ? (
                          <span className="text-[10px] font-medium text-emerald-300">
                            Бесплатно
                          </span>
                        ) : (
                          opt.cost.map((c) => {
                            const have = counts.get(c.itemId) || 0;
                            return (
                              <span
                                key={c.itemId}
                                className={`inline-flex items-center gap-1 text-[10px] font-mono-num ${
                                  have >= c.count
                                    ? 'text-emerald-300'
                                    : 'text-rose-300'
                                }`}
                              >
                                <img
                                  src={getItemIconUrl(c.itemId)}
                                  alt=""
                                  className="w-3 h-3"
                                />
                                {have}/{c.count}
                              </span>
                            );
                          })
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
});

interface UpgradeModalProps {
  building: PlacedBuildingInfo | null;
  gameMode: GameMode;
  slots: (InventorySlot | null)[];
  onUpgrade: (buildingId: string, targetTier: PlacedBuildingInfo['tier'], cost: RecipeIngredient[]) => void;
  onDeconstruct: (building: PlacedBuildingInfo) => void;
  onClose: () => void;
}

const KIND_NAMES: Record<PlacedBuildingInfo['kind'], string> = {
  foundation: 'Фундамент',
  wall: 'Стена',
  door: 'Дверь',
  window: 'Окно',
  roof: 'Крыша',
  sloped_roof: 'Наклонная крыша',
  sloped_roof_corner: 'Угол наклонной крыши',
};

const TIER_NAMES: Record<PlacedBuildingInfo['tier'], string> = {
  wood: 'Деревянный',
  concrete: 'Бетонный',
  stone: 'Каменный',
  brick: 'Кирпичный',
  metal: 'Металлический',
};

export const UpgradeBuildingModal: React.FC<UpgradeModalProps> = React.memo(({
  building,
  gameMode,
  slots,
  onUpgrade,
  onDeconstruct,
  onClose,
}) => {
  if (!building) return null;
  const isCreative = gameMode === 'creative';

  const counts = new Map<ItemId, number>();
  for (const s of slots) {
    if (!s) continue;
    counts.set(s.itemId, (counts.get(s.itemId) || 0) + s.count);
  }

  const upgrades = getUpgradeOptionsForBuilding(building.kind, building.tier);
  const currentOpt = BUILDING_OPTIONS.find(
    (o) => o.kind === building.kind && o.tier === building.tier,
  );

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-zinc-950/60 p-3 sm:p-4">
      <div className="w-full max-w-md max-h-[90dvh] overflow-y-auto thin-scroll bg-zinc-900/95 border border-zinc-700 rounded-xl p-4 sm:p-5 text-zinc-100 shadow-2xl flex flex-col gap-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <ArrowUpCircle className="w-5 h-5 text-amber-400 shrink-0" />
            <h3 className="font-display text-sm sm:text-base font-semibold truncate">
              Улучшение: {KIND_NAMES[building.kind]} ({TIER_NAMES[building.tier]})
            </h3>
          </div>
          <button
            onClick={onClose}
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {upgrades.length === 0 ? (
          <p className="text-xs text-zinc-400">
            Этот элемент уже улучшен до максимального металлического уровня.
          </p>
        ) : (
          <div className="flex flex-col gap-2.5">
            {upgrades.map((up) => {
              const ok =
                isCreative ||
                up.cost.every((c) => (counts.get(c.itemId) || 0) >= c.count);
              return (
                <div
                  key={up.targetTier}
                  className="border border-zinc-700/80 bg-zinc-950/70 rounded-lg p-3 flex flex-col gap-2"
                >
                  <div className="text-sm font-medium text-zinc-100">
                    {up.label}?
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {isCreative ? (
                      <div className="px-2 py-1 rounded border border-emerald-700/70 bg-emerald-950/30 text-xs font-medium text-emerald-300">
                        Бесплатно в режиме Креатива
                      </div>
                    ) : (
                      up.cost.map((c) => {
                        const have = counts.get(c.itemId) || 0;
                        return (
                          <div
                            key={c.itemId}
                            className={`flex items-center gap-1.5 px-2 py-1 rounded border text-xs font-mono-num ${
                              have >= c.count
                                ? 'border-emerald-800 bg-emerald-950/30 text-emerald-200'
                                : 'border-rose-900 bg-rose-950/30 text-rose-200'
                            }`}
                          >
                            <img
                              src={getItemIconUrl(c.itemId)}
                              alt=""
                              className="w-4 h-4"
                            />
                            <span>{ITEMS[c.itemId].name}:</span>
                            <span>
                              {have}/{c.count}
                            </span>
                          </div>
                        );
                      })
                    )}
                  </div>
                  <button
                    disabled={!ok}
                    onClick={() => onUpgrade(building.id, up.targetTier, up.cost)}
                    className={`mt-1 min-h-[42px] py-2 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                      ok
                        ? 'bg-emerald-500 hover:bg-emerald-400 text-zinc-950'
                        : 'bg-zinc-800 text-zinc-500 cursor-not-allowed'
                    }`}
                  >
                    {up.label}
                  </button>
                </div>
              );
            })}
          </div>
        )}

        <div className="border-t border-zinc-800 pt-3 flex flex-col gap-2">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>Деконструкция элемента</span>
            {!isCreative && currentOpt && (
              <span className="text-emerald-300/90">
                Возврат: {currentOpt.cost.map((c) => `${ITEMS[c.itemId].name} ×${c.count}`).join(', ')}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={() => onDeconstruct(building)}
            className="min-h-[42px] flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs font-semibold bg-rose-950/60 hover:bg-rose-800/80 border border-rose-700/70 text-rose-200 transition-colors cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Разобрать постройку</span>
          </button>
        </div>
      </div>
    </div>
  );
});
