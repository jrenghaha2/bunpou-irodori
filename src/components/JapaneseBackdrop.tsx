/**
 * Subtle responsive Japanese atmospheric backdrop ("Aizome & Washi").
 * Strictly decorative, non-interactive (pointer-events-none), and positioned
 * behind all study panels so content contrast and readability remain untouched
 * across mobile, tablet, and desktop viewports.
 */
export function JapaneseBackdrop() {
  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 pointer-events-none select-none overflow-hidden z-0"
    >
      {/* Top-right delicate Sakura branch & petals ink silhouette */}
      <svg
        viewBox="0 0 360 280"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="absolute -top-2 -right-4 w-44 sm:w-64 lg:w-80 h-auto text-rose-800/[0.08] dark:text-rose-300/[0.09]"
      >
        {/* Minimal sumi-e branch curve */}
        <path
          d="M360 26C312 36 270 54 228 84C198 106 174 114 142 122"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <path
          d="M286 50C264 36 244 26 218 22"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
        <path
          d="M244 74C230 96 216 116 196 134"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
        />

        {/* Stylized 5-petal sakura blossoms */}
        <g transform="translate(274 58) scale(1.05)" fill="currentColor">
          <path d="M0 -14C4 -10 5 -4 0 0C-5 -4 -4 -10 0 -14Z" />
          <path d="M0 -14C4 -10 5 -4 0 0C-5 -4 -4 -10 0 -14Z" transform="rotate(72)" />
          <path d="M0 -14C4 -10 5 -4 0 0C-5 -4 -4 -10 0 -14Z" transform="rotate(144)" />
          <path d="M0 -14C4 -10 5 -4 0 0C-5 -4 -4 -10 0 -14Z" transform="rotate(216)" />
          <path d="M0 -14C4 -10 5 -4 0 0C-5 -4 -4 -10 0 -14Z" transform="rotate(288)" />
        </g>

        <g transform="translate(212 96) scale(0.82)" fill="currentColor">
          <path d="M0 -14C4 -10 5 -4 0 0C-5 -4 -4 -10 0 -14Z" />
          <path d="M0 -14C4 -10 5 -4 0 0C-5 -4 -4 -10 0 -14Z" transform="rotate(72)" />
          <path d="M0 -14C4 -10 5 -4 0 0C-5 -4 -4 -10 0 -14Z" transform="rotate(144)" />
          <path d="M0 -14C4 -10 5 -4 0 0C-5 -4 -4 -10 0 -14Z" transform="rotate(216)" />
          <path d="M0 -14C4 -10 5 -4 0 0C-5 -4 -4 -10 0 -14Z" transform="rotate(288)" />
        </g>

        <g transform="translate(322 86) scale(0.74)" fill="currentColor">
          <path d="M0 -14C4 -10 5 -4 0 0C-5 -4 -4 -10 0 -14Z" />
          <path d="M0 -14C4 -10 5 -4 0 0C-5 -4 -4 -10 0 -14Z" transform="rotate(72)" />
          <path d="M0 -14C4 -10 5 -4 0 0C-5 -4 -4 -10 0 -14Z" transform="rotate(144)" />
          <path d="M0 -14C4 -10 5 -4 0 0C-5 -4 -4 -10 0 -14Z" transform="rotate(216)" />
          <path d="M0 -14C4 -10 5 -4 0 0C-5 -4 -4 -10 0 -14Z" transform="rotate(288)" />
        </g>

        {/* Drifting petals */}
        <path
          d="M168 150C173 146 181 147 183 152C178 156 171 156 168 150Z"
          fill="currentColor"
        />
        <path
          d="M248 164C252 159 259 160 260 166C255 170 250 169 248 164Z"
          fill="currentColor"
        />
        <path
          d="M302 142C306 138 313 139 314 144C309 148 304 147 302 142Z"
          fill="currentColor"
        />
        <path
          d="M196 196C200 192 206 194 206 199C201 202 197 200 196 196Z"
          fill="currentColor"
        />
      </svg>

      {/* Bottom-left minimalist Mt. Fuji & Kasumi mist horizon (gently anchors margins) */}
      <svg
        viewBox="0 0 480 200"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="absolute bottom-0 left-0 w-56 sm:w-80 lg:w-[420px] h-auto text-indigo-900/[0.055] dark:text-indigo-300/[0.075]"
      >
        {/* Distant red sun disk accent behind mountain */}
        <circle
          cx="188"
          cy="86"
          r="28"
          className="fill-rose-600/[0.06] dark:fill-rose-400/[0.08]"
        />
        {/* Graceful Fuji silhouette */}
        <path
          d="M-20 200C34 186 84 146 124 88L142 88L152 94L162 88L172 95L184 88C224 146 278 186 356 200H-20Z"
          fill="currentColor"
        />
        {/* Subtle snowcap highlight line */}
        <path
          d="M124 88L142 88L152 94L162 88L172 95L184 88C194 102 204 114 214 124C198 118 186 124 174 118C162 124 148 117 134 122C122 117 112 122 102 124C110 112 118 100 124 88Z"
          className="fill-white/50 dark:fill-slate-200/20"
        />
        {/* Traditional Kasumi (mist) bands */}
        <path
          d="M18 164H138M226 154H364M74 182H248"
          stroke="currentColor"
          strokeWidth="3"
          strokeLinecap="round"
          strokeOpacity="0.55"
        />
      </svg>

      {/* Bottom-right soft Kasumi cloud lines (tablet & desktop balance) */}
      <svg
        viewBox="0 0 260 120"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="hidden sm:block absolute bottom-6 right-0 w-44 lg:w-60 h-auto text-teal-800/[0.06] dark:text-teal-300/[0.07]"
      >
        <path
          d="M260 44H152C144 44 138 38 138 30C138 22 144 16 152 16H260"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <path
          d="M260 76H96C88 76 82 70 82 62C82 54 88 48 96 48H210"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <path
          d="M260 104H174"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
}
