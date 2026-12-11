import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Eye,
  EyeOff,
  Radio,
  XCircle,
} from 'lucide-react';
import {
  computeLiveQuizWrongCount,
  getBookLabelId,
  getLiveOptionVisualState,
  getQuizQuestionTypeLabelId,
  hasLiveQuizQuestion,
  summarizeAndFilterLiveQuizHistory,
  type LiveActivityRecord,
  type LiveQuizHistoryFilter,
} from '../../utils/adminRoles';
import { JapaneseText } from '../JapaneseText';

const OPTION_LETTERS = ['A', 'B', 'C', 'D'] as const;

interface LiveQuizQuestionCardProps {
  activity: LiveActivityRecord;
  showCorrectAnswer: boolean;
  onToggleShowCorrectAnswer: () => void;
  showFurigana: boolean;
  onToggleFurigana?: () => void;
  compact?: boolean;
}

export function LiveQuizQuestionCard({
  activity,
  showCorrectAnswer,
  onToggleShowCorrectAnswer,
  showFurigana,
  onToggleFurigana,
  compact = false,
}: LiveQuizQuestionCardProps) {
  const [historyOpen, setHistoryOpen] = useState(true);
  const [historyFilter, setHistoryFilter] = useState<LiveQuizHistoryFilter>('all');

  const hasQuestion = hasLiveQuizQuestion(activity);
  const chosenIndex = activity.quizLiveChosenIndex;
  const correctIndex = activity.quizLiveCorrectIndex;
  const hasAnswered = chosenIndex >= 0 && chosenIndex <= 3;
  const answeredCorrectly = hasAnswered && chosenIndex === correctIndex;
  const chosenLetter = hasAnswered ? OPTION_LETTERS[chosenIndex] : '';
  const wrongCount = computeLiveQuizWrongCount(
    activity.quizLiveCurrent,
    activity.quizLiveCorrect,
    chosenIndex
  );

  const historySummary = useMemo(
    () => summarizeAndFilterLiveQuizHistory(activity.quizLiveHistory, historyFilter),
    [activity.quizLiveHistory, historyFilter]
  );

  return (
    <div
      className={`rounded-2xl border border-amber-400/75 dark:border-amber-600/55 bg-amber-50/55 dark:bg-slate-950/90 ${
        compact ? 'p-3 space-y-3' : 'p-3.5 sm:p-4 space-y-3.5'
      }`}
    >
      {/* Top Bar: Pantauan Soal Kuis Real-Time · Scope | Soal X/Y · Z benar · W salah | [Kunci Jawaban switch] */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <span
            className="w-2.5 h-2.5 rounded-full bg-amber-500 shadow-[0_0_8px_rgba(245,158,11,0.7)] animate-pulse shrink-0"
            aria-hidden="true"
          />
          <span className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-50">
            Pantauan Soal Kuis Real-Time
          </span>
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400 truncate">
            · {getBookLabelId(activity.activeBookId)} · {activity.activeChapterLabel}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
          <div className="flex items-center gap-1.5 text-xs font-mono-num font-bold">
            <span className="text-slate-900 dark:text-slate-100">
              Soal {activity.quizLiveCurrent}/{activity.quizLiveTotal}
            </span>
            <span className="text-slate-400 dark:text-slate-600" aria-hidden="true">
              ·
            </span>
            <span className="text-emerald-600 dark:text-emerald-400">
              {activity.quizLiveCorrect} benar
            </span>
            <span className="text-slate-400 dark:text-slate-600" aria-hidden="true">
              ·
            </span>
            <span className="text-rose-600 dark:text-rose-400">{wrongCount} salah</span>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={showCorrectAnswer}
            onClick={onToggleShowCorrectAnswer}
            title={
              showCorrectAnswer
                ? 'Matikan untuk menyembunyikan penanda kunci jawaban benar'
                : 'Aktifkan untuk menampilkan penanda kunci jawaban benar'
            }
            className={`min-h-[32px] px-2.5 py-1 rounded-xl border text-xs font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer ${
              showCorrectAnswer
                ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-400/80 dark:border-emerald-700 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100/80 dark:hover:bg-emerald-900/50'
                : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            {showCorrectAnswer ? (
              <Eye className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            ) : (
              <EyeOff className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            )}
            <span>Kunci Jawaban</span>
            <span
              aria-hidden="true"
              className={`relative inline-flex h-4 w-7 shrink-0 items-center rounded-full transition-colors ${
                showCorrectAnswer
                  ? 'bg-emerald-500'
                  : 'bg-slate-300 dark:bg-slate-600'
              }`}
            >
              <span
                className={`inline-block h-3 w-3 rounded-full bg-white shadow-xs transform transition-transform ${
                  showCorrectAnswer ? 'translate-x-3.5' : 'translate-x-0.5'
                }`}
              />
            </span>
          </button>

          {onToggleFurigana ? (
            <button
              type="button"
              onClick={onToggleFurigana}
              aria-pressed={showFurigana}
              className={`min-h-[32px] px-2.5 py-1 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                showFurigana
                  ? 'bg-indigo-50 dark:bg-indigo-950/60 border-indigo-200 dark:border-indigo-800 text-indigo-700 dark:text-indigo-200'
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
              }`}
            >
              Furigana: {showFurigana ? 'ON' : 'OFF'}
            </button>
          ) : null}
        </div>
      </div>

      {/* Inner active question card */}
      {hasQuestion ? (
        <div className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-3.5 sm:p-4 space-y-3 shadow-xs">
          {/* Sub-header: Soal #N · Type · Bab | Live learner answer status */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold">
              <span className="inline-flex items-center gap-1.5 text-indigo-600 dark:text-indigo-400 font-bold font-mono-num">
                <Radio className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Soal #{activity.quizLiveCurrent}</span>
              </span>
              {activity.quizLiveType ? (
                <>
                  <span className="text-slate-400 dark:text-slate-600" aria-hidden="true">
                    ·
                  </span>
                  <span className="text-indigo-700 dark:text-indigo-300">
                    {getQuizQuestionTypeLabelId(activity.quizLiveType)}
                  </span>
                </>
              ) : null}
              {activity.quizLiveChapter > 0 ? (
                <>
                  <span className="text-slate-400 dark:text-slate-600" aria-hidden="true">
                    ·
                  </span>
                  <span className="text-slate-500 dark:text-slate-400">
                    Bab {activity.quizLiveChapter}
                  </span>
                </>
              ) : null}
            </div>

            {!hasAnswered ? (
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-600 dark:text-amber-400">
                <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Menunggu pilihan jawaban...</span>
              </span>
            ) : answeredCorrectly ? (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg text-xs font-bold bg-emerald-50 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Dijawab Benar ({chosenLetter})</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg text-xs font-bold bg-rose-50 dark:bg-rose-950/70 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800">
                <XCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Dijawab Salah ({chosenLetter})</span>
              </span>
            )}
          </div>

          {/* Prompt & Japanese sentence box */}
          <div className="rounded-xl bg-slate-50 dark:bg-slate-800/55 border border-slate-200/80 dark:border-slate-700/70 p-3.5 space-y-1.5">
            {activity.quizLivePrompt ? (
              <p className="text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-200 leading-relaxed">
                {activity.quizLivePrompt}
              </p>
            ) : null}

            {activity.quizLiveJapanese ? (
              <div className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-50 leading-relaxed pt-0.5">
                <JapaneseText text={activity.quizLiveJapanese} showFurigana={showFurigana} />
              </div>
            ) : null}
          </div>

          {/* 2x2 Options Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {activity.quizLiveOptions.map((optionText, idx) => {
              const visual = getLiveOptionVisualState(
                idx,
                correctIndex,
                chosenIndex,
                showCorrectAnswer
              );
              const letter = OPTION_LETTERS[idx] ?? String(idx + 1);

              const boxStyle =
                visual.tone === 'correct'
                  ? visual.isChosen
                    ? 'border-emerald-500 dark:border-emerald-500/85 bg-emerald-50/70 dark:bg-emerald-950/35 text-emerald-950 dark:text-emerald-50'
                    : 'border-emerald-400/80 dark:border-emerald-600/80 bg-emerald-50/75 dark:bg-emerald-950/35 text-emerald-950 dark:text-emerald-50'
                  : visual.tone === 'wrong'
                    ? 'border-rose-500 dark:border-rose-500/85 bg-rose-50/70 dark:bg-rose-950/35 text-rose-950 dark:text-rose-50'
                    : 'border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-900/70 text-slate-800 dark:text-slate-100';

              const letterStyle =
                visual.tone === 'correct'
                  ? visual.isChosen
                    ? 'bg-emerald-600 text-white border-emerald-600'
                    : 'bg-emerald-600/15 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border-emerald-400/60 dark:border-emerald-600/60'
                  : visual.tone === 'wrong'
                    ? 'bg-rose-600 text-white border-rose-600'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700';

              const badgeStyle =
                visual.tone === 'correct'
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : visual.tone === 'wrong'
                    ? 'text-rose-600 dark:text-rose-400'
                    : 'text-slate-500 dark:text-slate-400';

              return (
                <div
                  key={`${letter}-${idx}`}
                  className={`rounded-xl border px-3.5 py-2.5 flex items-center justify-between gap-2.5 transition-colors ${boxStyle}`}
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    <span
                      className={`w-7 h-7 rounded-lg border text-xs font-bold inline-flex items-center justify-center shrink-0 mt-0.5 ${letterStyle}`}
                    >
                      {letter}
                    </span>
                    <span className="text-xs sm:text-sm font-bold leading-snug break-words pt-1">
                      <JapaneseText text={optionText} showFurigana={showFurigana} />
                    </span>
                  </div>

                  {visual.badge ? (
                    <span className={`text-xs font-bold shrink-0 whitespace-nowrap ${badgeStyle}`}>
                      {visual.badge}
                    </span>
                  ) : null}
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="rounded-xl border border-dashed border-amber-300/90 dark:border-amber-800/80 bg-white/80 dark:bg-slate-900/70 p-4 text-center text-xs text-slate-600 dark:text-slate-300">
          Menunggu detail soal kuis dari perangkat siswa. Begitu soal aktif dimuat, pertanyaan dan
          pilihan jawaban akan langsung muncul di sini secara real-time.
        </div>
      )}

      {/* Session Answer History (Scrollable, newest first, with Semua / Salah / Benar filters) */}
      {historySummary.total > 0 ? (
        <div className="space-y-2.5 pt-0.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setHistoryOpen(prev => !prev)}
              aria-expanded={historyOpen}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-100 hover:text-slate-950 dark:hover:text-white transition-colors cursor-pointer"
            >
              {historyOpen ? (
                <ChevronUp className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" aria-hidden="true" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" aria-hidden="true" />
              )}
              <span>Riwayat Jawaban Sesi Ini ({historySummary.total} soal)</span>
            </button>

            <div className="flex items-center gap-1.5 flex-wrap" role="group" aria-label="Filter riwayat jawaban sesi ini">
              <button
                type="button"
                onClick={() => {
                  setHistoryFilter('all');
                  if (!historyOpen) setHistoryOpen(true);
                }}
                aria-pressed={historyFilter === 'all'}
                className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold leading-tight transition-colors cursor-pointer ${
                  historyFilter === 'all'
                    ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 border-slate-900 dark:border-slate-100'
                    : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                Semua ({historySummary.total})
              </button>
              <button
                type="button"
                onClick={() => {
                  setHistoryFilter('wrong');
                  if (!historyOpen) setHistoryOpen(true);
                }}
                aria-pressed={historyFilter === 'wrong'}
                className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold leading-tight transition-colors cursor-pointer ${
                  historyFilter === 'wrong'
                    ? 'bg-rose-600 text-white border-rose-600'
                    : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-rose-50 dark:hover:bg-rose-950/35 hover:text-rose-700 dark:hover:text-rose-300'
                }`}
              >
                Salah ({historySummary.wrongCount})
              </button>
              <button
                type="button"
                onClick={() => {
                  setHistoryFilter('correct');
                  if (!historyOpen) setHistoryOpen(true);
                }}
                aria-pressed={historyFilter === 'correct'}
                className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold leading-tight transition-colors cursor-pointer ${
                  historyFilter === 'correct'
                    ? 'bg-emerald-600 text-white border-emerald-600'
                    : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-emerald-50 dark:hover:bg-emerald-950/35 hover:text-emerald-700 dark:hover:text-emerald-300'
                }`}
              >
                Benar ({historySummary.correctCount})
              </button>
            </div>
          </div>

          {historyOpen ? (
            historySummary.filtered.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300/90 dark:border-slate-700 bg-white/80 dark:bg-slate-900/70 px-3.5 py-4 text-center text-xs text-slate-500 dark:text-slate-400">
                {historyFilter === 'wrong'
                  ? 'Belum ada soal yang dijawab salah pada sesi ini.'
                  : 'Belum ada soal yang dijawab benar pada sesi ini.'}
              </div>
            ) : (
              <div
                className={`${
                  compact ? 'max-h-[300px]' : 'max-h-[360px] sm:max-h-[420px]'
                } overflow-y-auto overscroll-contain pr-1.5 space-y-2.5`}
              >
                {historySummary.filtered.map(item => {
                  const isCorrect = item.chosenIndex === item.correctIndex;
                  const itemChosenLetter = OPTION_LETTERS[item.chosenIndex] ?? '?';

                  return (
                    <div
                      key={`${item.no}-${item.type}`}
                      className={`rounded-xl border p-3 sm:p-3.5 space-y-2.5 bg-white dark:bg-slate-900/90 ${
                        isCorrect
                          ? 'border-emerald-300/90 dark:border-emerald-500/45'
                          : 'border-rose-300/90 dark:border-rose-500/45'
                      }`}
                    >
                      {/* History card top row: Soal #N · Type · Bab | Status · Pilih X */}
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5 text-xs font-mono-num font-semibold text-slate-600 dark:text-slate-300">
                          <span>Soal #{item.no}</span>
                          <span className="text-slate-400 dark:text-slate-600" aria-hidden="true">
                            ·
                          </span>
                          <span className="font-sans">{getQuizQuestionTypeLabelId(item.type)}</span>
                          {item.chapter > 0 ? (
                            <>
                              <span
                                className="text-slate-400 dark:text-slate-600"
                                aria-hidden="true"
                              >
                                ·
                              </span>
                              <span className="font-sans text-slate-500 dark:text-slate-400">
                                Bab {item.chapter}
                              </span>
                            </>
                          ) : null}
                        </div>

                        {isCorrect ? (
                          <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-600 dark:text-emerald-400">
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            <span>Benar · Pilih {itemChosenLetter}</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-xs font-bold text-rose-600 dark:text-rose-400">
                            <XCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            <span>Salah · Pilih {itemChosenLetter}</span>
                          </span>
                        )}
                      </div>

                      {/* History question prompt & Japanese sentence */}
                      <div className="space-y-1">
                        {item.prompt ? (
                          <p
                            className={
                              item.japanese
                                ? 'text-xs text-slate-600 dark:text-slate-300 leading-snug'
                                : 'text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-50 leading-snug'
                            }
                          >
                            {item.prompt}
                          </p>
                        ) : null}
                        {item.japanese ? (
                          <div className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-50 leading-relaxed">
                            <JapaneseText text={item.japanese} showFurigana={showFurigana} />
                          </div>
                        ) : null}
                      </div>

                      {/* 2x2 Options Grid respecting Kunci Jawaban toggle */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {item.options.map((optText, idx) => {
                          const visual = getLiveOptionVisualState(
                            idx,
                            item.correctIndex,
                            item.chosenIndex,
                            showCorrectAnswer
                          );
                          const letter = OPTION_LETTERS[idx] ?? String(idx + 1);

                          const optBoxStyle =
                            visual.tone === 'wrong'
                              ? 'border-rose-500 dark:border-rose-500/85 bg-rose-50/55 dark:bg-rose-950/35 text-rose-950 dark:text-rose-50'
                              : visual.tone === 'correct'
                                ? visual.isChosen
                                  ? 'border-emerald-500 dark:border-emerald-500/85 bg-emerald-50/55 dark:bg-emerald-950/35 text-emerald-950 dark:text-emerald-50'
                                  : 'border-emerald-400/85 dark:border-emerald-600/80 bg-emerald-50/60 dark:bg-emerald-950/30 text-emerald-950 dark:text-emerald-50'
                                : 'border-slate-200/90 dark:border-slate-700/80 bg-white dark:bg-slate-900/70 text-slate-800 dark:text-slate-100';

                          const optLetterStyle =
                            visual.tone === 'wrong'
                              ? 'bg-rose-600 text-white border-rose-600'
                              : visual.tone === 'correct'
                                ? visual.isChosen
                                  ? 'bg-emerald-600 text-white border-emerald-600'
                                  : 'bg-emerald-600/15 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border-emerald-400/60 dark:border-emerald-600/60'
                                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200/90 dark:border-slate-700';

                          const optBadgeStyle =
                            visual.tone === 'wrong'
                              ? 'text-rose-600 dark:text-rose-400'
                              : 'text-emerald-600 dark:text-emerald-400';

                          return (
                            <div
                              key={`${item.no}-${letter}-${idx}`}
                              className={`rounded-xl border px-3 py-2 flex items-center justify-between gap-2 transition-colors ${optBoxStyle}`}
                            >
                              <div className="flex items-start gap-2.5 min-w-0">
                                <span
                                  className={`w-6 h-6 rounded-md border text-[11px] font-bold inline-flex items-center justify-center shrink-0 mt-0.5 ${optLetterStyle}`}
                                >
                                  {letter}
                                </span>
                                <span
                                  className={`text-xs sm:text-[13px] leading-snug break-words pt-0.5 ${
                                    visual.isChosen || visual.isKeyVisible
                                      ? 'font-bold'
                                      : 'font-medium'
                                  }`}
                                >
                                  <JapaneseText text={optText} showFurigana={showFurigana} />
                                </span>
                              </div>

                              {visual.badge ? (
                                <span
                                  className={`text-[11px] font-bold shrink-0 whitespace-nowrap ${optBadgeStyle}`}
                                >
                                  {visual.badge}
                                </span>
                              ) : null}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            )
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
