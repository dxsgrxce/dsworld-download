import React, { useState } from 'react';
import { Check, MessageSquareText, X } from 'lucide-react';

interface SignModalProps {
  initialText: string;
  onSave: (text: string) => void;
  onClose: () => void;
}

export const SignModal: React.FC<SignModalProps> = ({
  initialText,
  onSave,
  onClose,
}) => {
  const [text, setText] = useState(initialText);

  const previewLines = (text || 'Пустая табличка')
    .split('\n')
    .slice(0, 4);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/80 p-4">
      <div className="w-full max-w-md bg-zinc-900 border border-zinc-700/80 rounded-2xl shadow-2xl overflow-hidden text-zinc-100">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-zinc-800 bg-zinc-950/70">
          <div className="flex items-center gap-2.5">
            <MessageSquareText className="w-5 h-5 text-amber-400" />
            <div>
              <h2 className="font-display text-base font-bold text-white leading-tight">
                Редактирование таблички
              </h2>
              <p className="text-[11px] text-zinc-400">
                До 4 строк текста (макс. 120 символов)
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

        <div className="p-5 flex flex-col gap-4">
          {/* Live Wood Plaque Preview */}
          <div className="w-full rounded-xl border-4 border-[#5a3619] bg-[#c59254] px-4 py-4 shadow-inner min-h-[108px] flex flex-col items-center justify-center text-center">
            {previewLines.map((line, i) => (
              <div
                key={i}
                className="font-bold text-sm sm:text-base text-[#1f1208] leading-snug break-words max-w-full"
              >
                {line || '\u00A0'}
              </div>
            ))}
          </div>

          <div className="flex flex-col gap-1.5">
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value.slice(0, 120))}
              rows={4}
              maxLength={120}
              autoFocus
              placeholder="Напишите текст для таблички..."
              className="w-full rounded-xl bg-zinc-950 border border-zinc-700 px-3.5 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-amber-400 resize-none"
            />
            <div className="text-right text-[11px] font-mono-num text-zinc-500">
              {text.length} / 120
            </div>
          </div>
        </div>

        <div className="px-5 py-3.5 border-t border-zinc-800 bg-zinc-950/70 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-xs font-semibold text-zinc-200 cursor-pointer"
          >
            Отмена
          </button>
          <button
            type="button"
            onClick={() => {
              onSave(text);
              onClose();
            }}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-bold cursor-pointer"
          >
            <Check className="w-4 h-4" />
            <span>Сохранить текст</span>
          </button>
        </div>
      </div>
    </div>
  );
};
