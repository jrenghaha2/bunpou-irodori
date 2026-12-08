import { useState } from 'react';
import {
  CheckCircle2,
  Download,
  ExternalLink,
  Monitor,
  MoreVertical,
  Share,
  Smartphone,
  X,
} from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { BrandLogo } from './BrandLogo';
import { Modal } from './Modal';

interface PWAInstallButtonProps {
  variant?: 'header' | 'menuitem';
  onInstalled?: () => void;
  onBeforeOpenGuide?: () => void;
}

export function PWAInstallButton({
  variant = 'header',
  onInstalled,
  onBeforeOpenGuide,
}: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, isAndroid, isInAppBrowser, install } =
    usePWAInstall();
  const [guideOpen, setGuideOpen] = useState(false);
  const [installing, setInstalling] = useState(false);

  // Hide completely when already running as an installed standalone PWA
  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      setInstalling(true);
      const result = await install();
      setInstalling(false);
      if (result === 'accepted') {
        onBeforeOpenGuide?.();
        onInstalled?.();
      }
      return;
    }
    onBeforeOpenGuide?.();
    setGuideOpen(true);
  };

  const handleInstallFromGuide = async () => {
    if (!isInstallable) return;
    setInstalling(true);
    const result = await install();
    setInstalling(false);
    if (result === 'accepted') {
      setGuideOpen(false);
      onInstalled?.();
    }
  };

  const triggerLabel = isInstallable
    ? 'Install Aplikasi'
    : isIOS
      ? 'Install di iPhone / iPad'
      : 'Install di Android / HP';

  return (
    <>
      {variant === 'menuitem' ? (
        <button
          type="button"
          role="menuitem"
          id="menuInstallPwa"
          disabled={installing}
          onClick={() => void handleClick()}
          className="w-full px-4 py-2.5 text-left text-sm font-medium text-teal-700 dark:text-teal-300 hover:bg-teal-50/70 dark:hover:bg-teal-950/40 flex items-center gap-2.5 transition-colors cursor-pointer disabled:opacity-50"
        >
          <Smartphone className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{isInstallable ? 'Install Aplikasi (Android / HP)' : triggerLabel}</span>
        </button>
      ) : (
        <button
          type="button"
          id="btnInstallPwa"
          disabled={installing}
          onClick={() => void handleClick()}
          aria-label={triggerLabel}
          title={triggerLabel}
          className={`h-9 min-w-[36px] sm:min-h-[40px] px-2 sm:px-3 py-1.5 sm:py-2 rounded-xl border text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-teal-500 ${
            isInstallable
              ? 'bg-teal-700 hover:bg-teal-800 border-teal-700 text-white shadow-xs'
              : 'bg-teal-50/85 dark:bg-teal-950/60 border-teal-200 dark:border-teal-800 text-teal-800 dark:text-teal-200 hover:bg-teal-100/90 dark:hover:bg-teal-900/60'
          }`}
        >
          {isInstallable ? (
            <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
          ) : (
            <Smartphone className="w-4 h-4 shrink-0" aria-hidden="true" />
          )}
          <span className="hidden lg:inline">{isInstallable ? 'Install App' : 'Install'}</span>
        </button>
      )}

      <Modal
        open={guideOpen}
        onClose={() => setGuideOpen(false)}
        id="pwaInstallGuideModal"
        ariaLabelledBy="pwaInstallGuideTitle"
        panelClassName="p-5 sm:p-6 space-y-4"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <BrandLogo className="w-10 h-10 shrink-0 drop-shadow-xs" />
            <div className="min-w-0">
              <h2
                id="pwaInstallGuideTitle"
                className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-50 leading-snug"
              >
                Install Irodori Bunpou
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Pasang langsung dari browser tanpa Play Store
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setGuideOpen(false)}
            aria-label="Tutup panduan install"
            className="w-8 h-8 rounded-lg text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {isInstallable ? (
          <div className="rounded-xl bg-teal-50 dark:bg-teal-950/50 border border-teal-200 dark:border-teal-800 p-3.5 space-y-2.5">
            <p className="text-xs sm:text-sm text-teal-900 dark:text-teal-100 leading-relaxed">
              Browser Anda mendukung pemasangan otomatis 1 klik.
            </p>
            <button
              type="button"
              disabled={installing}
              onClick={() => void handleInstallFromGuide()}
              className="w-full min-h-[40px] px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <Download className="w-4 h-4" aria-hidden="true" />
              <span>Install Sekarang</span>
            </button>
          </div>
        ) : null}

        {isInAppBrowser ? (
          <div className="rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 p-3.5 text-xs sm:text-sm text-amber-900 dark:text-amber-100 leading-relaxed flex items-start gap-2.5">
            <ExternalLink className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" aria-hidden="true" />
            <div>
              <p className="font-bold">Anda sedang membuka dari browser dalam aplikasi</p>
              <p className="mt-1 text-amber-800 dark:text-amber-200">
                Ketuk ikon menu <strong>⋮</strong> di pojok atas lalu pilih{' '}
                <strong>Buka di Chrome</strong> (Android) atau <strong>Buka di Safari</strong>{' '}
                (iPhone) agar tombol Install muncul.
              </p>
            </div>
          </div>
        ) : null}

        <div className="space-y-3">
          {!isIOS ? (
            <div
              className={`rounded-xl border p-3.5 space-y-2 ${
                isAndroid
                  ? 'bg-teal-50/70 dark:bg-teal-950/35 border-teal-200 dark:border-teal-800'
                  : 'bg-slate-50/80 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700'
              }`}
            >
              <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-slate-100">
                <Smartphone className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0" aria-hidden="true" />
                <span>Android (Chrome / Edge / Samsung Internet)</span>
              </div>
              <ol className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 space-y-1.5 list-decimal list-inside leading-relaxed">
                <li>
                  Buka halaman ini di <strong>Google Chrome</strong> atau{' '}
                  <strong>Samsung Internet</strong>.
                </li>
                <li>
                  Ketuk ikon menu{' '}
                  <span className="inline-flex items-center align-middle px-1.5 py-0.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                    <MoreVertical className="w-3.5 h-3.5" aria-hidden="true" />
                  </span>{' '}
                  di pojok kanan atas browser.
                </li>
                <li>
                  Pilih <strong>Install aplikasi</strong> atau{' '}
                  <strong>Tambahkan ke layar utama</strong>, lalu ketuk <strong>Install</strong>.
                </li>
              </ol>
            </div>
          ) : null}

          <div
            className={`rounded-xl border p-3.5 space-y-2 ${
              isIOS
                ? 'bg-teal-50/70 dark:bg-teal-950/35 border-teal-200 dark:border-teal-800'
                : 'bg-slate-50/80 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700'
            }`}
          >
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-slate-100">
              <Share className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" aria-hidden="true" />
              <span>iPhone / iPad (Safari)</span>
            </div>
            <ol className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 space-y-1.5 list-decimal list-inside leading-relaxed">
              <li>
                Pastikan halaman dibuka di browser <strong>Safari</strong>.
              </li>
              <li>
                Ketuk tombol <strong>Bagikan (Share)</strong> di bilah bawah Safari.
              </li>
              <li>
                Gulir ke bawah, pilih <strong>Tambahkan ke Layar Utama</strong>, lalu ketuk{' '}
                <strong>Tambah</strong>.
              </li>
            </ol>
          </div>

          {!isAndroid && !isIOS ? (
            <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-800/60 p-3.5 space-y-1.5">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-slate-100">
                <Monitor className="w-4 h-4 text-slate-600 dark:text-slate-300 shrink-0" aria-hidden="true" />
                <span>Komputer (Chrome / Edge)</span>
              </div>
              <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                Klik ikon <strong>Install</strong> di ujung kanan bilah alamat browser, atau buka
                menu <strong>⋮</strong> → <strong>Simpan dan bagikan</strong> →{' '}
                <strong>Install halaman sebagai aplikasi</strong>.
              </p>
            </div>
          ) : null}
        </div>

        <div className="rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-900/60 px-3.5 py-2.5 flex items-start gap-2 text-xs text-emerald-900 dark:text-emerald-200">
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
          <span>
            Setelah terpasang, ikon <strong>Irodori</strong> muncul di layar utama, berjalan layar
            penuh seperti aplikasi Android, dan materi tetap bisa dibuka saat offline.
          </span>
        </div>

        <div className="flex justify-end pt-1">
          <button
            type="button"
            onClick={() => setGuideOpen(false)}
            className="min-h-[40px] px-4 py-2 rounded-xl bg-slate-900 dark:bg-slate-100 hover:bg-slate-800 dark:hover:bg-white text-white dark:text-slate-900 text-sm font-semibold cursor-pointer"
          >
            Mengerti
          </button>
        </div>
      </Modal>
    </>
  );
}
