import React, { useMemo } from 'react';
import { Flame, ShieldCheck, Sparkles, Users, X, Compass } from 'lucide-react';
import { GameMode, InventorySlot, ItemId, TotemState } from '../game/types';
import { ITEMS, getItemIconUrl } from '../game/items';

interface TotemModalProps {
  totem: TotemState;
  gameMode: GameMode;
  slots: (InventorySlot | null)[];
  boundTotemId: string;
  playerId: string;
  playerName: string;
  onBind: (totemId: string) => void;
  onUnbind: (totemId: string) => void;
  onRefuel: (totemId: string) => void;
  onClose: () => void;
}

export const TotemModal: React.FC<TotemModalProps> = ({
  totem,
  gameMode,
  slots,
  boundTotemId,
  playerId,
  playerName,
  onBind,
  onUnbind,
  onRefuel,
  onClose,
}) => {
  const isCreative = gameMode === 'creative';

  const flaskCount = useMemo(() => {
    let sum = 0;
    for (const s of slots) {
      if (s && s.itemId === ItemId.InfectedFlask) sum += s.count;
    }
    return sum;
  }, [slots]);

  const isPlayerRegistered = totem.registeredPlayers.some((p) => p.id === playerId);
  const isBoundHere = boundTotemId === totem.id || isPlayerRegistered;
  const isFull = totem.registeredPlayers.length >= 3 && !isBoundHere;
  const chargesPct = Math.max(0, Math.min(100, (totem.charges / totem.maxCharges) * 100));
  const canRefuel =
    totem.charges < totem.maxCharges && (isCreative || flaskCount > 0);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-zinc-950/75 p-4">
      <div className="w-full max-w-md bg-zinc-900 border border-fuchsia-700/70 rounded-2xl shadow-2xl overflow-hidden text-zinc-100">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-zinc-800 bg-zinc-950/75">
          <div className="flex items-center gap-2.5">
            <img
              src={getItemIconUrl(ItemId.Totem)}
              alt="Тотем"
              className="w-7 h-7 object-contain"
            />
            <div>
              <h2 className="font-display text-base font-bold text-fuchsia-200 leading-tight">
                Тотем возрождения
              </h2>
              <p className="text-[11px] text-zinc-400">
                Координаты: {Math.round(totem.x)}, {Math.round(totem.y)}, {Math.round(totem.z)}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs font-medium text-zinc-200 cursor-pointer"
          >
            <X className="w-4 h-4" />
            <span>Закрыть</span>
          </button>
        </div>

        <div className="p-5 flex flex-col gap-4">
          {/* Energy / Charges Bar */}
          <div className="bg-zinc-950/70 border border-zinc-800 rounded-xl p-3.5 flex flex-col gap-2">
            <div className="flex items-center justify-between text-xs">
              <span className="flex items-center gap-1.5 font-semibold text-fuchsia-300">
                <Flame className="w-4 h-4 text-fuchsia-400" />
                Заряд возрождений
              </span>
              <span className="font-mono-num font-bold text-zinc-100">
                {totem.charges} / {totem.maxCharges}
              </span>
            </div>
            <div className="h-2.5 rounded-full bg-zinc-900 border border-zinc-800 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-fuchsia-600 to-purple-400 transition-all duration-200"
                style={{ width: `${chargesPct}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-[11px] text-zinc-400">
              <span>1 склянка с заразой = +3 возрождения</span>
              <span className="font-mono-num text-zinc-300">
                Макс. 10 склянок (30)
              </span>
            </div>
          </div>

          {/* Refuel Action */}
          <button
            type="button"
            disabled={!canRefuel}
            onClick={() => onRefuel(totem.id)}
            className={`w-full py-2.5 px-4 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition-colors border ${
              canRefuel
                ? 'bg-fuchsia-600 hover:bg-fuchsia-500 text-white border-fuchsia-400/60 cursor-pointer shadow-lg shadow-fuchsia-950/50'
                : 'bg-zinc-800/70 text-zinc-500 border-zinc-800 cursor-not-allowed'
            }`}
          >
            <img
              src={getItemIconUrl(ItemId.InfectedFlask)}
              alt=""
              className="w-4 h-4 object-contain"
            />
            <span>
              {totem.charges >= totem.maxCharges
                ? 'Тотем полностью заряжен'
                : isCreative
                ? 'Подпитать (+3 заряда · Креатив)'
                : flaskCount > 0
                ? `Подпитать склянкой (+3 заряда · есть ${flaskCount})`
                : `Нужна ${ITEMS[ItemId.InfectedFlask].name}`}
            </span>
          </button>

          {/* Registered Players (up to 3) */}
          <div className="bg-zinc-950/60 border border-zinc-800 rounded-xl p-3.5 flex flex-col gap-2">
            <div className="flex items-center justify-between text-xs font-semibold text-zinc-300">
              <span className="flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-sky-400" />
                Привязанные игроки
              </span>
              <span className="font-mono-num text-zinc-400">
                {totem.registeredPlayers.length} / 3
              </span>
            </div>

            <div className="flex flex-col gap-1.5">
              {[0, 1, 2].map((slotIdx) => {
                const entry = totem.registeredPlayers[slotIdx];
                const isSelf = entry?.id === playerId;
                return (
                  <div
                    key={slotIdx}
                    className={`px-3 py-2 rounded-lg border text-xs flex items-center justify-between ${
                      entry
                        ? isSelf
                          ? 'border-emerald-600/60 bg-emerald-950/30 text-emerald-200'
                          : 'border-zinc-700 bg-zinc-900/80 text-zinc-200'
                        : 'border-zinc-800/80 bg-zinc-900/35 text-zinc-500'
                    }`}
                  >
                    <span>
                      {entry ? entry.name : `Свободный слот #${slotIdx + 1}`}
                    </span>
                    {isSelf && (
                      <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300">
                        Вы
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Bind / Unbind Button */}
          {isBoundHere ? (
            <button
              type="button"
              onClick={() => onUnbind(totem.id)}
              className="w-full py-2.5 px-4 rounded-xl bg-zinc-800 hover:bg-rose-950/60 hover:border-rose-700/70 border border-zinc-700 text-xs font-semibold text-zinc-200 hover:text-rose-200 transition-colors cursor-pointer flex items-center justify-center gap-2"
            >
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              <span>Отвязаться от этого тотема ({playerName})</span>
            </button>
          ) : (
            <button
              type="button"
              disabled={isFull}
              onClick={() => onBind(totem.id)}
              className={`w-full py-2.5 px-4 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition-colors ${
                isFull
                  ? 'bg-zinc-800 text-zinc-500 cursor-not-allowed'
                  : 'bg-emerald-500 hover:bg-emerald-400 text-zinc-950 cursor-pointer'
              }`}
            >
              <Compass className="w-4 h-4" />
              <span>
                {isFull
                  ? 'Тотем занят (макс. 3 игрока)'
                  : `Задать точку возрождения (${playerName})`}
              </span>
            </button>
          )}

          <div className="flex items-start gap-2 text-[11px] text-zinc-400 bg-zinc-950/50 border border-zinc-800/80 rounded-lg px-3 py-2">
            <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
            <span>
              После смерти вы возродитесь у этого тотема и потратится 1 заряд. Если тотем сломают или заряды закончатся, точка возрождения вернётся на прежнюю.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
