'use client';

import { useState } from 'react';

export interface QuizOption {
  id: string;
  text: string;
}

interface QuizBlockProps {
  question: string;
  options: QuizOption[];
  correctAnswerId: string;
  explanation: string;
}

export function QuizBlock({
  question,
  options,
  correctAnswerId,
  explanation,
}: QuizBlockProps) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const isCorrect = submitted && selectedId === correctAnswerId;

  function handleSubmit() {
    if (!selectedId) return;
    setSubmitted(true);
  }

  function handleReset() {
    setSelectedId(null);
    setSubmitted(false);
  }

  return (
    <div className="rounded-lg border border-[#30363d] bg-[#161b22] p-5">
      <div className="mb-3 flex items-center justify-between">
        <span className="font-mono text-xs uppercase tracking-widest text-amber-400">
          Knowledge Check
        </span>
        {submitted && (
          <span
            className={`rounded border px-2 py-0.5 font-mono text-xs font-bold ${
              isCorrect
                ? 'border-green-500/40 bg-green-500/10 text-green-400'
                : 'border-red-500/40 bg-red-500/10 text-red-400'
            }`}
          >
            {isCorrect ? 'PASS' : 'INCORRECT'}
          </span>
        )}
      </div>

      <p className="mb-4 text-sm font-medium leading-relaxed text-gray-100">
        {question}
      </p>

      <div className="space-y-2 mb-4">
        {options.map((opt) => {
          const isSelected = selectedId === opt.id;
          const isAnswer = opt.id === correctAnswerId;

          let optionStyle = 'border-[#30363d] bg-[#0d1117] text-gray-300 hover:border-gray-500';
          if (submitted) {
            if (isAnswer) {
              optionStyle = 'border-green-500/60 bg-green-500/10 text-green-300';
            } else if (isSelected && !isAnswer) {
              optionStyle = 'border-red-500/60 bg-red-500/10 text-red-300';
            } else {
              optionStyle = 'border-[#30363d] bg-[#0d1117] text-gray-500';
            }
          } else if (isSelected) {
            optionStyle = 'border-cyan-500/70 bg-cyan-500/10 text-cyan-300';
          }

          return (
            <button
              key={opt.id}
              type="button"
              disabled={submitted}
              onClick={() => setSelectedId(opt.id)}
              className={`w-full rounded border px-3 py-2.5 text-left font-mono text-xs transition-colors flex items-start gap-2.5 ${optionStyle}`}
            >
              <span className="shrink-0 font-bold uppercase text-gray-500">
                [{opt.id}]
              </span>
              <span>{opt.text}</span>
            </button>
          );
        })}
      </div>

      <div className="flex items-center gap-3">
        {!submitted ? (
          <button
            type="button"
            disabled={!selectedId}
            onClick={handleSubmit}
            className="rounded border border-cyan-500/40 bg-cyan-500/15 px-4 py-1.5 font-mono text-xs font-semibold text-cyan-300 transition hover:bg-cyan-500/25 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Submit Answer
          </button>
        ) : (
          <button
            type="button"
            onClick={handleReset}
            className="rounded border border-[#30363d] bg-[#0d1117] px-4 py-1.5 font-mono text-xs text-gray-400 transition hover:border-gray-500 hover:text-gray-200"
          >
            Try Again
          </button>
        )}
      </div>

      {submitted && (
        <div className="mt-4 rounded border border-white/10 bg-[#0d1117] p-3">
          <div className="mb-1 font-mono text-[11px] uppercase tracking-wider text-gray-500">
            Technical Explanation
          </div>
          <p className="text-xs leading-relaxed text-gray-300">{explanation}</p>
        </div>
      )}
    </div>
  );
}
