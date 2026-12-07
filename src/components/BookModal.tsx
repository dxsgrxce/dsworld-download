import React, { useState } from 'react';
import { BookOpen, Check, Lock, PenTool, Stamp, X } from 'lucide-react';
import { BookData } from '../game/types';
import { soundEngine } from '../game/audio';

interface BookModalProps {
  book: BookData;
  playerName: string;
  onSave: (updated: BookData) => void;
  onClose: () => void;
}

export const BookModal: React.FC<BookModalProps> = ({
  book,
  playerName,
  onSave,
  onClose,
}) => {
  const [title, setTitle] = useState(book.title || '');
  const [toc, setToc] = useState(book.toc || '');
  const [content, setContent] = useState(book.content || '');
  const [author, setAuthor] = useState(book.author || playerName || 'Путник');
  const [confirmSeal, setConfirmSeal] = useState(false);

  const isSealed = Boolean(book.sealed);

  const handleSave = (sealNow = false) => {
    const next: BookData = {
      title: title.trim() || 'Безымянная книга',
      toc: toc.trim(),
      content,
      author: author.trim() || playerName || 'Путник',
      sealed: isSealed || sealNow,
    };
    if (sealNow && !isSealed) {
      soundEngine.playBookSeal();
    }
    onSave(next);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/85 p-3 sm:p-5">
      <div className="w-full max-w-3xl max-h-[92vh] bg-zinc-900 border border-amber-800/60 rounded-2xl shadow-2xl flex flex-col overflow-hidden text-zinc-100">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-zinc-800 bg-zinc-950/80">
          <div className="flex items-center gap-2.5">
            <BookOpen className="w-5 h-5 text-amber-400" />
            <div>
              <h2 className="font-display text-base sm:text-lg font-bold text-zinc-100 leading-tight flex items-center gap-2">
                <span>{isSealed ? title || 'Запечатанная книга' : 'Книга записей'}</span>
                {isSealed && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-rose-950/80 border border-rose-600/70 text-[10px] font-semibold text-rose-200">
                    <Lock className="w-3 h-3" />
                    Запечатана навсегда
                  </span>
                )}
              </h2>
              <p className="text-[11px] text-zinc-400">
                {isSealed
                  ? `Автор: ${author || 'Неизвестен'} · Изменение невозможно`
                  : 'Записывайте заметки, оглавление и подпись автора'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Parchment Spread */}
        <div className="flex-1 overflow-y-auto thin-scroll p-4 sm:p-6 bg-[#1d1712]">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 bg-[#f3e6cc] text-[#2b1d10] rounded-xl border-4 border-[#6c4120] p-4 sm:p-6 shadow-xl">
            {/* Left Page: Title, TOC, Author */}
            <div className="md:col-span-5 flex flex-col gap-3 md:border-r md:border-[#b99c6b] md:pr-4">
              <div>
                <label className="text-[10px] font-bold uppercase tracking-wider text-[#6e4a27] block mb-1">
                  Название книги
                </label>
                {isSealed ? (
                  <div className="font-display text-lg font-bold text-[#2b1d10] border-b border-[#b99c6b] pb-1.5">
                    {title || 'Безымянная книга'}
                  </div>
                ) : (
                  <input
                    type="text"
                    value={title}
                    maxLength={60}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Хроники мира..."
                    className="w-full rounded-lg bg-[#fff8e8] border border-[#b99c6b] px-2.5 py-1.5 text-sm font-bold text-[#2b1d10] placeholder:text-[#9c7f57] focus:outline-none focus:border-[#7c4d21]"
                  />
                )}
              </div>

              <div className="flex-1 flex flex-col">
                <label className="text-[10px] font-bold uppercase tracking-wider text-[#6e4a27] block mb-1">
                  Оглавление
                </label>
                {isSealed ? (
                  <div className="text-xs leading-relaxed whitespace-pre-wrap text-[#4a321a] bg-[#ead9b7]/60 rounded-lg p-2.5 min-h-[120px]">
                    {toc || '—'}
                  </div>
                ) : (
                  <textarea
                    value={toc}
                    maxLength={320}
                    rows={6}
                    onChange={(e) => setToc(e.target.value)}
                    placeholder={'Глава 1. Начало\nГлава 2. Океан...'}
                    className="w-full flex-1 rounded-lg bg-[#fff8e8] border border-[#b99c6b] px-2.5 py-2 text-xs text-[#2b1d10] placeholder:text-[#9c7f57] focus:outline-none focus:border-[#7c4d21] resize-none"
                  />
                )}
              </div>

              <div>
                <label className="text-[10px] font-bold uppercase tracking-wider text-[#6e4a27] flex items-center gap-1 mb-1">
                  <PenTool className="w-3 h-3" />
                  <span>Подпись автора</span>
                </label>
                {isSealed ? (
                  <div className="italic font-semibold text-sm text-[#4a321a]">
                    {author || 'Путник'}
                  </div>
                ) : (
                  <input
                    type="text"
                    value={author}
                    maxLength={40}
                    onChange={(e) => setAuthor(e.target.value)}
                    placeholder="Имя автора"
                    className="w-full rounded-lg bg-[#fff8e8] border border-[#b99c6b] px-2.5 py-1.5 text-xs font-semibold italic text-[#2b1d10] focus:outline-none focus:border-[#7c4d21]"
                  />
                )}
              </div>
            </div>

            {/* Right Page: Main Text */}
            <div className="md:col-span-7 flex flex-col gap-1.5">
              <label className="text-[10px] font-bold uppercase tracking-wider text-[#6e4a27]">
                Заметки и содержание
              </label>
              {isSealed ? (
                <div className="flex-1 min-h-[260px] rounded-lg bg-[#ead9b7]/50 p-3 text-sm leading-relaxed whitespace-pre-wrap text-[#2b1d10]">
                  {content || 'Страницы пусты.'}
                </div>
              ) : (
                <textarea
                  value={content}
                  maxLength={2500}
                  rows={12}
                  onChange={(e) => setContent(e.target.value)}
                  placeholder="Запишите координаты, рецепты, истории или заметки о путешествии..."
                  className="w-full flex-1 min-h-[260px] rounded-lg bg-[#fff8e8] border border-[#b99c6b] p-3 text-sm leading-relaxed text-[#2b1d10] placeholder:text-[#9c7f57] focus:outline-none focus:border-[#7c4d21] resize-none"
                />
              )}
              {!isSealed && (
                <div className="text-right text-[10px] font-mono-num text-[#7e5b37]">
                  {content.length} / 2500
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-zinc-800 bg-zinc-950/80 flex flex-wrap items-center justify-between gap-2">
          {!isSealed ? (
            confirmSeal ? (
              <div className="flex flex-wrap items-center gap-2 bg-rose-950/60 border border-rose-700/70 rounded-xl px-3 py-1.5">
                <span className="text-xs text-rose-200 font-medium">
                  После запечатывания книгу нельзя будет изменить!
                </span>
                <button
                  type="button"
                  onClick={() => handleSave(true)}
                  className="px-3 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-xs font-bold text-white cursor-pointer"
                >
                  Подтвердить печать
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmSeal(false)}
                  className="px-2 py-1 rounded-lg bg-zinc-800 text-xs text-zinc-300 cursor-pointer"
                >
                  Нет
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmSeal(true)}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-950/70 hover:bg-rose-900/70 border border-rose-700/70 text-rose-200 text-xs font-semibold cursor-pointer"
              >
                <Stamp className="w-3.5 h-3.5" />
                <span>Запечатать навсегда</span>
              </button>
            )
          ) : (
            <span className="text-xs text-rose-300 flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5" />
              Издание защищено сургучной печатью
            </span>
          )}

          <div className="flex items-center gap-2 ml-auto">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-xs font-semibold text-zinc-200 cursor-pointer"
            >
              {isSealed ? 'Закрыть' : 'Отмена'}
            </button>
            {!isSealed && (
              <button
                type="button"
                onClick={() => handleSave(false)}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-bold cursor-pointer"
              >
                <Check className="w-4 h-4" />
                <span>Сохранить книгу</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
