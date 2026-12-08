import React, { useEffect, useMemo, useRef, useState } from 'react';
import { MapPin, MessageSquare, Send, ShieldCheck, Terminal, X } from 'lucide-react';
import { ChatMessage } from '../game/types';
import { MOB_TEMPERAMENT } from '../game/mobs';

interface ChatOverlayProps {
  isOpen: boolean;
  messages: ChatMessage[];
  chatKeyLabel?: string;
  isAdmin?: boolean;
  adminCommandsEnabled?: boolean;
  isMobileControls?: boolean;
  playerNames?: string[];
  onSendMessage: (rawText: string) => void;
  onTeleportTo?: (target: { x: number; y?: number; z: number; label: string }) => void;
  onClose: () => void;
}

interface CommandHint {
  cmd: string;
  desc: string;
  completeOnly?: boolean;
}

const BASE_COMMAND_HINTS: CommandHint[] = [
  { cmd: '-time day', desc: 'Установить дневное время' },
  { cmd: '-time night', desc: 'Установить ночное время' },
  { cmd: '-weather rain', desc: 'Включить дождь' },
  { cmd: '-weather clear', desc: 'Установить ясную погоду' },
  { cmd: '-locate biome infected_forest', desc: 'Найти Заражённый лес' },
  { cmd: '-locate biome wasteland', desc: 'Найти Пустошь' },
  { cmd: '-locate biome taiga', desc: 'Найти Тайгу' },
  { cmd: '-locate biome tundra', desc: 'Найти Тундру' },
  { cmd: '-locate biome desert', desc: 'Найти Пустыню' },
  { cmd: '-locate biome coast', desc: 'Найти Побережье' },
  { cmd: '-locate biome ocean', desc: 'Найти Океан' },
  { cmd: '-locate biome warm_ocean', desc: 'Найти Тёплый океан' },
  { cmd: '-locate biome archipelago', desc: 'Найти Архипелаг' },
  { cmd: '-locate biome river', desc: 'Найти Реку' },
  { cmd: '-locate biome pond', desc: 'Найти Озеро' },
  { cmd: '-locate biome rocky_hills', desc: 'Найти Скалистые холмы' },
  { cmd: '-locate biome hilly_forest', desc: 'Найти Холмистый лес' },
  { cmd: '-locate biome forest_plains', desc: 'Найти Лесную равнину' },
  { cmd: '-locate structure goblin_village', desc: 'Найти Трущобы гоблинов' },
  { cmd: '-locate structure goblin_camp', desc: 'Найти Лагерь гоблинов' },
  { cmd: '-locate structure infected_altar', desc: 'Найти Алтарь Лича' },
  { cmd: '-locate structure crab_altar', desc: 'Найти Алтарь Королевского краба' },
  { cmd: '-locate structure tiger_cave', desc: 'Найти Пещеру Амурского тигра' },
  { cmd: '-locate structure sunken_ship', desc: 'Найти Затонувший корабль' },
  { cmd: '-locate structure octopus_altar', desc: 'Найти Осьминожий алтарь' },
  { cmd: '-kill all', desc: 'Убить всех мобов и игроков (без лута)' },
  { cmd: '-kill mobs', desc: 'Убить всех мобов (без лута и опыта)' },
  { cmd: '-kill mobs peaceful', desc: 'Убить только мирных мобов' },
  { cmd: '-kill mobs neutral', desc: 'Убить только нейтральных мобов' },
  { cmd: '-kill mobs aggressive', desc: 'Убить только агрессивных мобов' },
  { cmd: '-give admin ', desc: 'Выдать админ-статус игроку', completeOnly: true },
  { cmd: '-give me ', desc: 'Выдать себе предмет или блок (на англ.)', completeOnly: true },
  { cmd: '-give all ', desc: 'Выдать предмет или блок всем игрокам', completeOnly: true },
  { cmd: '-damage me ', desc: 'Нанести себе чистый урон (игнорируя броню)', completeOnly: true },
  { cmd: '-damage mobs ', desc: 'Нанести урон всем мобам', completeOnly: true },
  { cmd: '-damage all ', desc: 'Нанести чистый урон всем мобам и игрокам', completeOnly: true },
  { cmd: '-summon ', desc: 'Призвать моба в точку прицела (-summon fox 3)', completeOnly: true },
  { cmd: '-kick ', desc: 'Кикнуть игрока с лобби и сервера', completeOnly: true },
  { cmd: '-ban ', desc: 'Забанить игрока (можно добавить 2h / 120m)', completeOnly: true },
  { cmd: '-unban ', desc: 'Разбанить игрока', completeOnly: true },
  { cmd: '-banip ', desc: 'Бан по IP навсегда или на время (2h / 120m)', completeOnly: true },
  { cmd: '-unbanip ', desc: 'Снять бан по IP', completeOnly: true },
  { cmd: '-complexity adventure', desc: 'Сложность: Приключение' },
  { cmd: '-complexity beginner', desc: 'Сложность: Новичок' },
  { cmd: '-complexity standard', desc: 'Сложность: Стандарт' },
  { cmd: '-complexity hardcore', desc: 'Сложность: Хардкор' },
  { cmd: '-complexity nightmare', desc: 'Сложность: Кошмар' },
  { cmd: '-gm 0', desc: 'Выживание для себя' },
  { cmd: '-gm 0 all', desc: 'Выживание для всех' },
  { cmd: '-gm 1', desc: 'Креатив для себя' },
  { cmd: '-gm 1 all', desc: 'Креатив для всех' },
];

const QUICK_COMMANDS = [
  '-time day',
  '-weather clear',
  '-gm 1',
  '-gm 0',
  '-complexity standard',
  '-locate structure goblin_village',
];

export const ChatOverlay: React.FC<ChatOverlayProps> = React.memo(({
  isOpen,
  messages,
  chatKeyLabel = 'T',
  isAdmin = true,
  adminCommandsEnabled = true,
  isMobileControls = false,
  playerNames = [],
  onSendMessage,
  onTeleportTo,
  onClose,
}) => {
  const canUseCommands = isAdmin && adminCommandsEnabled;
  const [input, setInput] = useState('');
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [selectedHintIdx, setSelectedHintIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      setNowMs(Date.now());
      const t = window.setTimeout(() => {
        inputRef.current?.focus();
      }, 20);
      return () => window.clearTimeout(t);
    }
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 500);
    return () => window.clearInterval(timer);
  }, [isOpen]);

  useEffect(() => {
    if (isOpen && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [isOpen, messages.length]);

  const allHints = useMemo<CommandHint[]>(() => {
    const mobHints: CommandHint[] = [];
    for (const mobKey of Object.keys(MOB_TEMPERAMENT)) {
      mobHints.push(
        { cmd: `-kill ${mobKey}`, desc: `Убить моба типа ${mobKey}` },
        { cmd: `-summon ${mobKey}`, desc: `Призвать ${mobKey} в точку прицела` },
      );
    }
    const playerModerationHints: CommandHint[] = [];
    for (const rawName of playerNames) {
      const n = rawName.trim();
      if (!n) continue;
      playerModerationHints.push(
        { cmd: `-kill ${n}`, desc: `Убить игрока ${n}` },
        { cmd: `-damage ${n} `, desc: `Чистый урон игроку ${n}`, completeOnly: true },
        { cmd: `-give ${n} `, desc: `Выдать предмет/блок игроку ${n}`, completeOnly: true },
        { cmd: `-give admin ${n}`, desc: `Выдать админку игроку ${n}` },
        { cmd: `-kick ${n}`, desc: `Кикнуть игрока ${n}` },
        { cmd: `-ban ${n}`, desc: `Забанить игрока ${n}` },
        { cmd: `-banip ${n}`, desc: `Бан по IP игрока ${n}` },
      );
    }
    return [...BASE_COMMAND_HINTS, ...mobHints, ...playerModerationHints];
  }, [playerNames]);

  const filteredHints = useMemo(() => {
    if (!canUseCommands) return [];
    const raw = input.trimStart();
    if (!raw.startsWith('-')) return [];
    const low = raw.toLowerCase();
    const prefixMatches: CommandHint[] = [];
    const containsMatches: CommandHint[] = [];
    for (const h of allHints) {
      const hLow = h.cmd.toLowerCase();
      if (hLow.startsWith(low)) prefixMatches.push(h);
      else if (hLow.includes(low) || h.desc.toLowerCase().includes(low.slice(1))) {
        containsMatches.push(h);
      }
    }
    return [...prefixMatches, ...containsMatches].slice(0, 8);
  }, [input, allHints, canUseCommands]);

  useEffect(() => {
    setSelectedHintIdx(0);
  }, [input]);

  const visibleMessages = isOpen
    ? messages.slice(-40)
    : messages.filter((m) => nowMs - m.timestamp < 9000).slice(-5);

  if (!isOpen && visibleMessages.length === 0) {
    return null;
  }

  const applyHint = (hint: CommandHint) => {
    setInput(hint.cmd);
    inputRef.current?.focus();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (trimmed) {
      onSendMessage(trimmed);
      setInput('');
    }
    onClose();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.code === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      onClose();
      return;
    }
    if (filteredHints.length > 0) {
      if (e.code === 'ArrowDown') {
        e.preventDefault();
        setSelectedHintIdx((i) => (i + 1) % filteredHints.length);
        return;
      }
      if (e.code === 'ArrowUp') {
        e.preventDefault();
        setSelectedHintIdx((i) => (i - 1 + filteredHints.length) % filteredHints.length);
        return;
      }
      if (e.code === 'Tab') {
        e.preventDefault();
        const chosen = filteredHints[selectedHintIdx] ?? filteredHints[0];
        if (chosen) applyHint(chosen);
      }
    }
  };

  return (
    <div
      className={`fixed left-2 sm:left-4 z-30 w-[calc(100vw-16px)] max-w-lg flex flex-col gap-1.5 ${
        isMobileControls
          ? isOpen
            ? 'bottom-[max(4.75rem,calc(env(safe-area-inset-bottom)+4.25rem))]'
            : 'bottom-[max(4.5rem,calc(env(safe-area-inset-bottom)+4rem))]'
          : 'bottom-24 sm:bottom-28'
      } ${isOpen ? 'pointer-events-auto' : 'pointer-events-none'}`}
    >
      {visibleMessages.length > 0 && (
        <div
          ref={scrollRef}
          className={`flex flex-col gap-1 rounded-lg px-2.5 py-2 border transition-colors ${
            isOpen
              ? `${isMobileControls ? 'max-h-36' : 'max-h-56'} overflow-y-auto thin-scroll bg-zinc-950/92 border-zinc-700/90 shadow-xl`
              : 'bg-zinc-950/75 border-zinc-800/70'
          }`}
        >
          {visibleMessages.map((msg) => (
            <div
              key={msg.id}
              className="text-xs leading-snug break-words flex flex-wrap items-center gap-1.5"
            >
              {msg.kind === 'system' ? (
                <span className="text-emerald-300 font-medium">{msg.text}</span>
              ) : msg.kind === 'error' ? (
                <span className="text-rose-300 font-medium">{msg.text}</span>
              ) : (
                <span>
                  <span
                    className="font-semibold mr-1.5"
                    style={{ color: msg.senderColor || '#fcd34d' }}
                  >
                    [{msg.sender}]:
                  </span>
                  <span className="text-zinc-100">{msg.text}</span>
                </span>
              )}
              {msg.teleportTarget && (
                <button
                  type="button"
                  onClick={() => onTeleportTo?.(msg.teleportTarget!)}
                  title={`Нажмите, чтобы телепортироваться в (${msg.teleportTarget.x}, ${msg.teleportTarget.z})`}
                  className="pointer-events-auto inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-sky-500/20 hover:bg-sky-500/35 border border-sky-400/60 text-sky-200 font-mono-num text-[11px] font-semibold cursor-pointer transition-colors"
                >
                  <MapPin className="w-3 h-3 text-sky-300" />
                  <span>
                    [{msg.teleportTarget.x}, {msg.teleportTarget.y ?? '~'}, {msg.teleportTarget.z}] · ТП
                  </span>
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {isOpen && (
        <div className="bg-zinc-950/95 border border-zinc-700 rounded-lg p-2 shadow-2xl flex flex-col gap-1.5">
          <div className="flex items-center justify-between gap-2 text-[10px] text-zinc-400">
            <div className="flex items-center gap-2">
              <span className="flex items-center gap-1 font-medium">
                <MessageSquare className="w-3 h-3 text-emerald-400" />
                {canUseCommands ? `Чат и команды (${chatKeyLabel})` : `Чат (${chatKeyLabel})`}
              </span>
              <span
                className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded border text-[9px] font-semibold ${
                  canUseCommands
                    ? 'bg-emerald-950/70 border-emerald-500/50 text-emerald-300'
                    : 'bg-zinc-900 border-zinc-700 text-zinc-400'
                }`}
              >
                <ShieldCheck className="w-2.5 h-2.5" />
                {!adminCommandsEnabled
                  ? 'Команды выкл.'
                  : isAdmin
                  ? 'Админ'
                  : 'Игрок (без команд)'}
              </span>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-0.5 rounded hover:bg-zinc-800 text-zinc-400 hover:text-zinc-200 cursor-pointer"
              title="Закрыть (Esc)"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Autocomplete command hints when typing '-' */}
          {canUseCommands && filteredHints.length > 0 ? (
            <div className="flex flex-col gap-0.5 max-h-40 overflow-y-auto thin-scroll bg-zinc-900/90 border border-zinc-800 rounded-md p-1">
              <div className="px-1.5 py-0.5 text-[9px] text-zinc-400 flex items-center justify-between">
                <span>Подсказки команд (Tab — автодополнение · ↑↓ — выбор)</span>
              </div>
              {filteredHints.map((h, idx) => (
                <button
                  key={h.cmd}
                  type="button"
                  onClick={() => applyHint(h)}
                  className={`flex items-center justify-between gap-2 px-2 py-1 rounded text-left text-[11px] cursor-pointer transition-colors ${
                    idx === selectedHintIdx
                      ? 'bg-sky-500/20 border border-sky-400/50 text-sky-200'
                      : 'hover:bg-zinc-800 text-zinc-200 border border-transparent'
                  }`}
                >
                  <span className="font-mono-num text-sky-300 truncate">{h.cmd}</span>
                  <span className="text-[10px] text-zinc-400 shrink-0">{h.desc}</span>
                </button>
              ))}
            </div>
          ) : canUseCommands ? (
            <div className="flex flex-wrap items-center gap-1">
              <Terminal className="w-3 h-3 text-sky-400 shrink-0 mr-0.5" />
              {QUICK_COMMANDS.map((cmd) => (
                <button
                  key={cmd}
                  type="button"
                  onClick={() => {
                    setInput(cmd);
                    inputRef.current?.focus();
                  }}
                  className="px-1.5 py-0.5 rounded bg-zinc-900 hover:bg-zinc-800 border border-zinc-700/80 text-[10px] font-mono-num text-sky-300 cursor-pointer"
                >
                  {cmd}
                </button>
              ))}
            </div>
          ) : (
            <div className="text-[10px] text-zinc-400 px-1">
              Команды недоступны — общайтесь с игроками в чате.
            </div>
          )}

          <form onSubmit={handleSubmit} className="flex items-center gap-1.5">
            <input
              ref={inputRef}
              type="text"
              maxLength={140}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={
                canUseCommands
                  ? 'Чат или -kick, -ban, -banip, -complexity, -gm, -kill...'
                  : 'Написать сообщение в чат...'
              }
              className={`flex-1 px-2.5 rounded-md bg-zinc-900 border border-zinc-700 text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-emerald-500 ${
                isMobileControls ? 'min-h-[42px] text-sm' : 'py-1.5 text-xs'
              }`}
            />
            <button
              type="submit"
              className={`px-3 rounded-md bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-semibold text-xs flex items-center justify-center gap-1 cursor-pointer shrink-0 ${
                isMobileControls ? 'min-h-[42px] min-w-[44px]' : 'py-1.5'
              }`}
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}
    </div>
  );
});
