import React from 'react';
import { Cog, ArrowRight, Plus, Download, Scissors, X } from 'lucide-react';
import { GrinderState, ItemId } from '../game/types';
import { ITEMS, getItemIconUrl } from '../game/items';

interface GrinderModalProps {
  grinder: GrinderState;
  planksCount: number;
  hasCutterInBag: boolean;
  onAddPlanks: (amount: number) => void;
  onTakePlanks: () => void;
  onTakeCellulose: () => void;
  onRefillCutter: () => void;
  onClose: () => void;
}

export const GrinderModal: React.FC<GrinderModalProps> = ({
  grinder,
  planksCount,
  hasCutterInBag,
  onAddPlanks,
  onTakePlanks,
  onTakeCellulose,
  onRefillCutter,
  onClose,
}) => {
  const progressPct =
    grinder.totalSeconds > 0
      ? Math.max(0, Math.min(100, (grinder.progress / grinder.totalSeconds) * 100))
      : 0;
  const cutterPct =
    grinder.cutterMaxDurability > 0
      ? Math.max(0, Math.min(100, (grinder.cutterDurability / grinder.cutterMaxDurability) * 100))
      : 0;
  const isGrinding = grinder.inputCount >= 2 && grinder.cutterDurability > 0;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-zinc-950/80 p-2 sm:p-4">
      <div className="w-full max-w-xl max-h-[92dvh] flex flex-col bg-zinc-900 border border-zinc-700/80 rounded-2xl shadow-2xl overflow-hidden text-zinc-100">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 sm:px-5 py-3.5 border-b border-zinc-800 bg-zinc-950/70 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-zinc-800 border border-zinc-600/80 flex items-center justify-center shrink-0">
              <Cog className={`w-5 h-5 text-amber-400 ${isGrinding ? 'animate-spin' : ''}`} />
            </div>
            <div>
              <h2 className="font-display text-base sm:text-lg font-semibold leading-tight text-zinc-100">
                Измельчитель
              </h2>
              <p className="text-[11px] text-zinc-400">
                Переработка древесины: 2 Доски → 1 Целлюлоза
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs font-medium text-zinc-200 cursor-pointer"
          >
            <X className="w-4 h-4" />
            <span className="hidden sm:inline">Закрыть (E / Esc)</span>
            <span className="sm:hidden">Закрыть</span>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto thin-scroll p-4 sm:p-5 flex flex-col gap-4">
          {/* Cutter durability */}
          <div className="bg-zinc-950/70 border border-zinc-800 rounded-xl p-3.5 flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <img
                  src={getItemIconUrl(ItemId.Cutter)}
                  alt={ITEMS[ItemId.Cutter].name}
                  className="w-6 h-6 object-contain"
                />
                <div>
                  <div className="text-xs font-semibold text-zinc-200">
                    Лезвие резака
                  </div>
                  <div className="text-[11px] font-mono-num text-zinc-400">
                    Прочность: {grinder.cutterDurability} / {grinder.cutterMaxDurability}
                  </div>
                </div>
              </div>

              <button
                type="button"
                disabled={!hasCutterInBag || grinder.cutterDurability >= grinder.cutterMaxDurability}
                onClick={onRefillCutter}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  hasCutterInBag && grinder.cutterDurability < grinder.cutterMaxDurability
                    ? 'bg-emerald-500 hover:bg-emerald-400 text-zinc-950'
                    : 'bg-zinc-800 text-zinc-500 cursor-not-allowed'
                }`}
              >
                <Scissors className="w-3.5 h-3.5" />
                <span>Заменить резак</span>
              </button>
            </div>
            <div className="h-2 rounded-full bg-zinc-800 overflow-hidden">
              <div
                className={`h-full transition-all duration-150 ${
                  cutterPct > 45 ? 'bg-emerald-400' : cutterPct > 15 ? 'bg-amber-400' : 'bg-rose-500'
                }`}
                style={{ width: `${cutterPct}%` }}
              />
            </div>
            {grinder.cutterDurability <= 0 && (
              <p className="text-[11px] text-rose-400">
                Резак изношен. Скрафтите новый резак (1 Зараж. железо + 2 Хитин. ткани) и вставьте его сюда.
              </p>
            )}
          </div>

          {/* Processing row */}
          <div className="bg-zinc-950/70 border border-zinc-800 rounded-xl p-3 sm:p-4 grid grid-cols-1 sm:grid-cols-11 items-center gap-3 sm:gap-2">
            {/* Input: Planks */}
            <div className="sm:col-span-4 flex flex-col items-center gap-2 bg-zinc-900/90 border border-zinc-800 rounded-xl p-3">
              <span className="text-[11px] font-semibold text-zinc-400">Вход (Доски)</span>
              <button
                type="button"
                onClick={(e) => {
                  if (e.ctrlKey || e.metaKey) {
                    if (planksCount > 0) onAddPlanks(planksCount);
                  } else if (grinder.inputCount > 0) {
                    onTakePlanks();
                  }
                }}
                title="ЛКМ — забрать доски · Ctrl+ЛКМ — загрузить все доски"
                className="relative w-14 h-14 rounded-lg border border-zinc-700 hover:border-amber-400 bg-zinc-950 flex items-center justify-center cursor-pointer transition-colors"
              >
                <img
                  src={getItemIconUrl(ItemId.Planks)}
                  alt="Доски"
                  className="w-9 h-9 object-contain"
                />
                <span className="absolute bottom-0.5 right-1.5 text-xs font-mono-num font-bold text-white">
                  {grinder.inputCount}
                </span>
              </button>
              <div className="flex flex-wrap items-center justify-center gap-1.5">
                <button
                  type="button"
                  disabled={planksCount < 2}
                  onClick={() => onAddPlanks(2)}
                  className={`min-h-[36px] min-w-[40px] px-2.5 py-1 rounded text-xs font-semibold cursor-pointer ${
                    planksCount >= 2
                      ? 'bg-amber-500 hover:bg-amber-400 text-zinc-950'
                      : 'bg-zinc-800 text-zinc-500 cursor-not-allowed'
                  }`}
                >
                  +2
                </button>
                <button
                  type="button"
                  disabled={planksCount < 10}
                  onClick={() => onAddPlanks(10)}
                  className={`min-h-[36px] min-w-[42px] px-2.5 py-1 rounded text-xs font-semibold cursor-pointer ${
                    planksCount >= 10
                      ? 'bg-amber-500 hover:bg-amber-400 text-zinc-950'
                      : 'bg-zinc-800 text-zinc-500 cursor-not-allowed'
                  }`}
                >
                  +10
                </button>
                <button
                  type="button"
                  disabled={planksCount < 1}
                  onClick={() => onAddPlanks(planksCount)}
                  className={`min-h-[36px] flex items-center gap-0.5 px-2.5 py-1 rounded text-xs font-semibold cursor-pointer ${
                    planksCount >= 1
                      ? 'bg-zinc-700 hover:bg-zinc-600 text-zinc-100'
                      : 'bg-zinc-800 text-zinc-500 cursor-not-allowed'
                  }`}
                >
                  <Plus className="w-3 h-3" />
                  <span>Всё ({planksCount})</span>
                </button>
              </div>
              {grinder.inputCount > 0 && (
                <button
                  type="button"
                  onClick={onTakePlanks}
                  className="text-[10px] text-zinc-400 hover:text-zinc-200 underline cursor-pointer"
                >
                  Забрать доски
                </button>
              )}
            </div>

            {/* Arrow + Progress */}
            <div className="sm:col-span-3 flex flex-col items-center gap-2 px-1">
              <ArrowRight className={`w-6 h-6 rotate-90 sm:rotate-0 ${isGrinding ? 'text-emerald-400' : 'text-zinc-600'}`} />
              <div className="w-full h-2.5 rounded-full bg-zinc-800 border border-zinc-700 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-amber-500 to-emerald-400 transition-all duration-100"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
              <span className="text-[10px] font-mono-num text-zinc-400 text-center">
                {isGrinding
                  ? `${grinder.progress.toFixed(1)} / ${grinder.totalSeconds}с`
                  : grinder.cutterDurability <= 0
                  ? 'Нет резака'
                  : 'Нужно ≥2 доски'}
              </span>
            </div>

            {/* Output: Cellulose */}
            <div className="sm:col-span-4 flex flex-col items-center gap-2 bg-zinc-900/90 border border-zinc-800 rounded-xl p-3">
              <span className="text-[11px] font-semibold text-zinc-400">Выход (Целлюлоза)</span>
              <button
                type="button"
                disabled={grinder.outputCount <= 0}
                onClick={onTakeCellulose}
                title="ЛКМ / Ctrl+ЛКМ — забрать целлюлозу"
                className="relative w-14 h-14 rounded-lg border border-blue-500/60 hover:border-emerald-400 bg-zinc-950 flex items-center justify-center cursor-pointer transition-colors disabled:cursor-default"
              >
                <img
                  src={getItemIconUrl(ItemId.Cellulose)}
                  alt="Целлюлоза"
                  className="w-9 h-9 object-contain"
                />
                <span className="absolute bottom-0.5 right-1.5 text-xs font-mono-num font-bold text-white">
                  {grinder.outputCount}
                </span>
              </button>
              <button
                type="button"
                disabled={grinder.outputCount <= 0}
                onClick={onTakeCellulose}
                className={`min-h-[40px] w-full flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-lg text-xs font-semibold cursor-pointer ${
                  grinder.outputCount > 0
                    ? 'bg-emerald-500 hover:bg-emerald-400 text-zinc-950'
                    : 'bg-zinc-800 text-zinc-500 cursor-not-allowed'
                }`}
              >
                <Download className="w-3.5 h-3.5" />
                <span>Забрать</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
