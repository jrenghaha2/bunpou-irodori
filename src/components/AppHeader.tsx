import { useEffect, useRef, useState, type RefObject } from 'react';
import type { User } from 'firebase/auth';
import {
  AlertCircle,
  Camera,
  ChevronDown,
  Cloud,
  Download,
  Eye,
  FolderOpen,
  Languages,
  LogIn,
  LogOut,
  Moon,
  RefreshCw,
  Shield,
  ShieldCheck,
  Sun,
  Users,
} from 'lucide-react';
import type { UserRole } from '../types/bunpou';
import { canAccessAdminPanel, getRoleLabelId } from '../utils/adminRoles';
import { BrandLogo } from './BrandLogo';
import { PWAInstallButton } from './PWAInstallButton';

export interface AppHeaderPreferences {
  showFurigana: boolean;
  onToggleFurigana: () => void;
  showTranslation: boolean;
  onToggleTranslation: () => void;
  isDark: boolean;
  onToggleTheme: () => void;
}

export interface AppHeaderAccount {
  user: User | null;
  displayName: string;
  avatarUrl: string;
  userRole: UserRole;
  authReady: boolean;
  authBusy: boolean;
  syncing: boolean;
  onOpenAuthModal: (isSwitch: boolean) => void;
  onOpenProfileModal: () => void;
  onOpenAdminPanel: () => void;
  onManualSync: () => void;
  onResendVerification: () => void;
  onRefreshVerification: () => void;
  onSignOut: () => void;
}

export interface AppHeaderBackup {
  restoreBtnRef: RefObject<HTMLButtonElement | null>;
  fileInputRef: RefObject<HTMLInputElement | null>;
  onExport: () => void;
  onTriggerImport: () => void;
  onFileSelected: (file: File) => void;
}

interface AppHeaderProps {
  bookShortTitle: string;
  masteredCount: number;
  totalCount: number;
  preferences: AppHeaderPreferences;
  account: AppHeaderAccount;
  backup: AppHeaderBackup;
  onAppInstalled?: () => void;
}

function getProviderLabel(user: User): string {
  const providerId = user.providerData?.[0]?.providerId;
  if (providerId === 'google.com') return 'Google';
  if (providerId === 'github.com') return 'GitHub';
  if (providerId === 'password') return 'Email & Sandi';
  return 'Akun Terhubung';
}

export function AppHeader({
  bookShortTitle,
  masteredCount,
  totalCount,
  preferences,
  account,
  backup,
  onAppInstalled,
}: AppHeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [avatarBroken, setAvatarBroken] = useState(false);

  const menuWrapperRef = useRef<HTMLDivElement>(null);
  const menuBtnRef = useRef<HTMLButtonElement>(null);

  const {
    showFurigana,
    onToggleFurigana,
    showTranslation,
    onToggleTranslation,
    isDark,
    onToggleTheme,
  } = preferences;
  const {
    user,
    displayName,
    avatarUrl,
    userRole,
    authReady,
    authBusy,
    syncing,
    onOpenAuthModal,
    onOpenProfileModal,
    onOpenAdminPanel,
    onManualSync,
    onResendVerification,
    onRefreshVerification,
    onSignOut,
  } = account;
  const hasAdminAccess = canAccessAdminPanel(userRole);
  const { restoreBtnRef, fileInputRef, onExport, onTriggerImport, onFileSelected } = backup;

  useEffect(() => {
    setAvatarBroken(false);
  }, [avatarUrl, user?.uid]);

  useEffect(() => {
    if (!user) {
      setMenuOpen(false);
    }
  }, [user]);

  useEffect(() => {
    if (!menuOpen) return;

    const handlePointerDown = (e: PointerEvent) => {
      if (menuWrapperRef.current && !menuWrapperRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setMenuOpen(false);
        requestAnimationFrame(() => menuBtnRef.current?.focus());
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [menuOpen]);

  const resolvedName =
    displayName.trim() || user?.displayName?.trim() || user?.email?.split('@')[0] || 'Pengguna';
  const initial = resolvedName.charAt(0).toUpperCase() || 'I';
  const resolvedAvatar = avatarUrl || user?.photoURL || '';
  const isVerified = Boolean(user?.emailVerified);

  return (
    <header className="sticky top-0 z-30 bg-[#fcfbf7]/92 dark:bg-slate-900/92 backdrop-blur-md border-b border-stone-200/90 dark:border-slate-800 transition-colors">
      <div aria-hidden="true" className="h-[2.5px] w-full jp-top-ribbon opacity-85 dark:opacity-75" />
      <div className="max-w-6xl mx-auto px-2.5 sm:px-6 lg:px-8 py-2 lg:py-0 lg:h-16 flex flex-wrap lg:flex-nowrap items-center justify-between gap-x-1.5 gap-y-2 sm:gap-x-3">
        <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0 shrink-0 order-1">
          <BrandLogo className="w-7 h-7 sm:w-9 sm:h-9 shrink-0 drop-shadow-xs" />
          <div className="min-w-0 leading-tight">
            <span className="block font-bold text-[13px] sm:text-base lg:text-lg tracking-tight text-slate-900 dark:text-slate-50 whitespace-nowrap">
              Irodori Bunpou
            </span>
            <span className="hidden sm:block text-[11px] font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap">
              {bookShortTitle}
            </span>
          </div>
        </div>

        <div className="text-xs sm:text-sm font-medium text-slate-600 dark:text-slate-300 font-mono-num whitespace-nowrap shrink-0 order-2 ml-auto lg:ml-0">
          <strong className="text-emerald-700 dark:text-emerald-400 font-bold" id="mCount">
            {masteredCount}
          </strong>
          /<span id="mTotal">{totalCount}</span>
          <span className="hidden sm:inline"> hafal</span>
        </div>

        <div className="flex items-center justify-end gap-1 sm:gap-2 shrink-0 order-3 ml-auto lg:ml-0">
          <button
            type="button"
            id="btnToggleFurigana"
            onClick={onToggleFurigana}
            aria-pressed={showFurigana}
            title={showFurigana ? 'Sembunyikan Furigana' : 'Tampilkan Furigana'}
            className={`h-9 min-w-[34px] sm:min-h-[40px] px-2 sm:px-3 py-1.5 sm:py-2 rounded-xl border text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-indigo-500 ${
              showFurigana
                ? 'bg-indigo-50 dark:bg-indigo-950/70 border-indigo-200 dark:border-indigo-800 text-indigo-700 dark:text-indigo-200 hover:bg-indigo-100 dark:hover:bg-indigo-900/70'
                : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700'
            }`}
          >
            <span className="font-jp font-bold text-sm leading-none" aria-hidden="true">
              あ
            </span>
            <span className="hidden sm:inline">
              Furigana: {showFurigana ? 'Aktif' : 'Mati'}
            </span>
          </button>

          <button
            type="button"
            id="btnToggleTranslation"
            onClick={onToggleTranslation}
            aria-pressed={showTranslation}
            aria-label={showTranslation ? 'Sembunyikan Terjemahan' : 'Tampilkan Terjemahan'}
            title={showTranslation ? 'Sembunyikan Terjemahan' : 'Tampilkan Terjemahan'}
            className={`h-9 min-w-[34px] sm:min-h-[40px] px-2 sm:px-3 py-1.5 sm:py-2 rounded-xl border text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-indigo-500 ${
              showTranslation
                ? 'bg-indigo-50 dark:bg-indigo-950/70 border-indigo-200 dark:border-indigo-800 text-indigo-700 dark:text-indigo-200 hover:bg-indigo-100 dark:hover:bg-indigo-900/70'
                : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700'
            }`}
          >
            <Languages className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="hidden md:inline">
              Terjemahan: {showTranslation ? 'Aktif' : 'Mati'}
            </span>
          </button>

          <button
            type="button"
            id="btnToggleTheme"
            onClick={onToggleTheme}
            aria-pressed={isDark}
            aria-label={isDark ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'}
            title={isDark ? 'Ganti ke mode terang' : 'Ganti ke mode gelap'}
            className="h-9 w-9 sm:min-h-[40px] sm:min-w-[40px] sm:px-2.5 sm:py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-amber-300 inline-flex items-center justify-center transition-colors shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-indigo-500"
          >
            {isDark ? (
              <Sun className="w-4 h-4 shrink-0" aria-hidden="true" />
            ) : (
              <Moon className="w-4 h-4 shrink-0" aria-hidden="true" />
            )}
          </button>

          <PWAInstallButton variant="header" onInstalled={onAppInstalled} />

          <input
            ref={fileInputRef}
            type="file"
            id="fileImportData"
            accept=".json,application/json"
            className="sr-only"
            aria-label="Pilih file backup JSON"
            onChange={e => {
              const file = e.target.files?.[0];
              if (file) onFileSelected(file);
            }}
          />

          {authReady && !user ? (
            <>
              <button
                type="button"
                id="btnExportData"
                onClick={onExport}
                aria-label="Backup progres (.json)"
                className="h-9 sm:min-h-[40px] px-2 sm:px-3 py-1.5 sm:py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 hover:text-indigo-700 dark:hover:text-indigo-300 text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-indigo-500"
                title="Backup progres (.json)"
              >
                <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="hidden md:inline">Backup</span>
              </button>

              <button
                ref={restoreBtnRef}
                type="button"
                id="btnImportData"
                onClick={onTriggerImport}
                aria-label="Restore progres (.json)"
                className="h-9 sm:min-h-[40px] px-2 sm:px-3 py-1.5 sm:py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 hover:text-indigo-700 dark:hover:text-indigo-300 text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-indigo-500"
                title="Restore progres (.json)"
              >
                <FolderOpen className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="hidden md:inline">Restore</span>
              </button>
            </>
          ) : null}

          {!authReady ? (
            <div
              aria-hidden="true"
              className="h-9 sm:h-10 w-[56px] sm:w-[104px] rounded-xl bg-slate-100 dark:bg-slate-800 animate-pulse shrink-0"
            />
          ) : user ? (
            <div ref={menuWrapperRef} className="relative">
              <button
                ref={menuBtnRef}
                type="button"
                id="btnAccountMenu"
                aria-haspopup="menu"
                aria-expanded={menuOpen}
                aria-label={`Menu akun ${resolvedName}`}
                onClick={() => setMenuOpen(o => !o)}
                className="h-9 sm:min-h-[40px] px-1.5 sm:px-2.5 py-1 sm:py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 inline-flex items-center gap-1.5 sm:gap-2 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-indigo-500"
              >
                <span className="relative shrink-0">
                  {resolvedAvatar && !avatarBroken ? (
                    <img
                      src={resolvedAvatar}
                      alt={resolvedName}
                      referrerPolicy="no-referrer"
                      onError={() => setAvatarBroken(true)}
                      className="w-6 h-6 sm:w-7 sm:h-7 rounded-full border border-slate-200 dark:border-slate-700 object-cover bg-slate-100 dark:bg-slate-700"
                    />
                  ) : (
                    <span
                      aria-hidden="true"
                      className="w-6 h-6 sm:w-7 sm:h-7 rounded-full border border-indigo-200 dark:border-indigo-700 bg-indigo-50 dark:bg-indigo-950/70 text-indigo-700 dark:text-indigo-200 font-bold text-xs inline-flex items-center justify-center"
                    >
                      {initial}
                    </span>
                  )}
                  {!isVerified ? (
                    <span
                      aria-hidden="true"
                      className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-amber-500 border-2 border-white dark:border-slate-800"
                    />
                  ) : syncing ? (
                    <span
                      aria-hidden="true"
                      className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-indigo-500 border-2 border-white dark:border-slate-800 animate-pulse"
                    />
                  ) : null}
                </span>

                <span className="hidden md:inline text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-100 max-w-[130px] truncate">
                  {resolvedName}
                </span>

                <ChevronDown
                  className={`w-3.5 h-3.5 text-slate-500 dark:text-slate-400 transition-transform shrink-0 ${
                    menuOpen ? 'rotate-180' : ''
                  }`}
                  aria-hidden="true"
                />
              </button>

              {menuOpen ? (
                <div
                  id="accountMenuDropdown"
                  role="menu"
                  aria-labelledby="btnAccountMenu"
                  className="absolute right-0 mt-2 w-[min(19rem,calc(100vw-1.5rem))] sm:w-80 max-h-[calc(100vh-5rem)] overflow-y-auto rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700/90 shadow-2xl py-2 z-40"
                >
                  <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex items-start gap-3">
                    {resolvedAvatar && !avatarBroken ? (
                      <img
                        src={resolvedAvatar}
                        alt={resolvedName}
                        referrerPolicy="no-referrer"
                        onError={() => setAvatarBroken(true)}
                        className="w-10 h-10 rounded-full border border-slate-200 dark:border-slate-700 object-cover shrink-0 bg-slate-100 dark:bg-slate-800"
                      />
                    ) : (
                      <span
                        aria-hidden="true"
                        className="w-10 h-10 rounded-full border border-indigo-200 dark:border-indigo-700 bg-indigo-50 dark:bg-indigo-950/70 text-indigo-700 dark:text-indigo-200 font-bold text-sm inline-flex items-center justify-center shrink-0"
                      >
                        {initial}
                      </span>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold text-slate-900 dark:text-slate-50 truncate">
                        {resolvedName}
                      </p>
                      {user.email ? (
                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                          {user.email}
                        </p>
                      ) : null}
                      <p
                        className={`mt-1.5 text-xs font-semibold inline-flex items-center gap-1.5 ${
                          userRole === 'superadmin'
                            ? 'text-indigo-700 dark:text-indigo-300'
                            : userRole === 'admin'
                              ? 'text-teal-700 dark:text-teal-300'
                              : 'text-slate-700 dark:text-slate-200'
                        }`}
                      >
                        {hasAdminAccess ? (
                          <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        ) : (
                          <Shield className="w-3.5 h-3.5 shrink-0 text-slate-400 dark:text-slate-400" aria-hidden="true" />
                        )}
                        <span>{getRoleLabelId(userRole)}</span>
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 flex items-center gap-1.5">
                        <span>{getProviderLabel(user)}</span>
                        <span aria-hidden="true">·</span>
                        {isVerified ? (
                          <span className="text-emerald-700 dark:text-emerald-400 font-medium inline-flex items-center gap-1">
                            <Cloud className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            {syncing ? 'Menyinkronkan...' : 'Cloud aktif'}
                          </span>
                        ) : (
                          <span className="text-amber-700 dark:text-amber-400 font-medium inline-flex items-center gap-1">
                            <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            Belum verifikasi email
                          </span>
                        )}
                      </p>
                    </div>
                  </div>

                  {!isVerified ? (
                    <div className="mx-3 my-2 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800/80 p-2.5 space-y-2">
                      <p className="text-[11px] text-amber-900 dark:text-amber-200 leading-relaxed">
                        Verifikasi email Anda agar progres bisa disinkronkan ke cloud.
                      </p>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={onResendVerification}
                          disabled={authBusy}
                          className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-amber-300 dark:border-amber-700 text-[11px] font-semibold text-amber-900 dark:text-amber-200 hover:bg-amber-100 dark:hover:bg-amber-900/50 cursor-pointer"
                        >
                          Kirim Ulang
                        </button>
                        <button
                          type="button"
                          onClick={onRefreshVerification}
                          disabled={authBusy}
                          className="px-2.5 py-1 rounded-lg bg-amber-600 text-[11px] font-semibold text-white hover:bg-amber-700 cursor-pointer"
                        >
                          Cek Status
                        </button>
                      </div>
                    </div>
                  ) : null}

                  <div className="py-1">
                    {hasAdminAccess ? (
                      <button
                        type="button"
                        role="menuitem"
                        id="menuOpenAdminPanel"
                        onClick={() => {
                          setMenuOpen(false);
                          onOpenAdminPanel();
                        }}
                        className="w-full px-4 py-2.5 text-left text-sm font-semibold text-indigo-700 dark:text-indigo-300 bg-indigo-50/60 dark:bg-indigo-950/30 hover:bg-indigo-100/70 dark:hover:bg-indigo-950/60 flex items-center gap-2.5 transition-colors cursor-pointer"
                      >
                        {userRole === 'superadmin' ? (
                          <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                        ) : (
                          <Eye className="w-4 h-4 shrink-0" aria-hidden="true" />
                        )}
                        <span>
                          {userRole === 'superadmin'
                            ? 'Panel Superadmin (Pantau Live)'
                            : 'Panel Pantau Admin'}
                        </span>
                      </button>
                    ) : null}

                    <button
                      type="button"
                      role="menuitem"
                      id="menuEditProfile"
                      onClick={() => {
                        setMenuOpen(false);
                        onOpenProfileModal();
                      }}
                      className="w-full px-4 py-2.5 text-left text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 hover:text-indigo-700 dark:hover:text-indigo-300 flex items-center gap-2.5 transition-colors cursor-pointer"
                    >
                      <Camera className="w-4 h-4 shrink-0 text-slate-500 dark:text-slate-400" aria-hidden="true" />
                      <span>Ubah Nama &amp; Foto Profil</span>
                    </button>

                    <button
                      type="button"
                      role="menuitem"
                      id="menuSwitchAccount"
                      onClick={() => {
                        setMenuOpen(false);
                        onOpenAuthModal(true);
                      }}
                      className="w-full px-4 py-2.5 text-left text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 hover:text-indigo-700 dark:hover:text-indigo-300 flex items-center gap-2.5 transition-colors cursor-pointer"
                    >
                      <Users className="w-4 h-4 shrink-0 text-slate-500 dark:text-slate-400" aria-hidden="true" />
                      <span>Ganti Akun</span>
                    </button>

                    <button
                      type="button"
                      role="menuitem"
                      id="menuSyncNow"
                      disabled={!isVerified || syncing}
                      onClick={() => {
                        setMenuOpen(false);
                        onManualSync();
                      }}
                      className="w-full px-4 py-2.5 text-left text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 hover:text-indigo-700 dark:hover:text-indigo-300 flex items-center gap-2.5 transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                    >
                      <RefreshCw
                        className={`w-4 h-4 shrink-0 text-slate-500 dark:text-slate-400 ${
                          syncing ? 'animate-spin' : ''
                        }`}
                        aria-hidden="true"
                      />
                      <span>Sinkronkan Progres Sekarang</span>
                    </button>
                  </div>

                  <div className="my-1 border-t border-slate-100 dark:border-slate-800" />

                  <div className="py-1">
                    <button
                      type="button"
                      role="menuitem"
                      id="menuExportBackup"
                      onClick={() => {
                        setMenuOpen(false);
                        onExport();
                      }}
                      className="w-full px-4 py-2.5 text-left text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 hover:text-indigo-700 dark:hover:text-indigo-300 flex items-center gap-2.5 transition-colors cursor-pointer"
                    >
                      <Download className="w-4 h-4 shrink-0 text-slate-500 dark:text-slate-400" aria-hidden="true" />
                      <span>Backup Progres (.json)</span>
                    </button>

                    <button
                      type="button"
                      role="menuitem"
                      id="menuImportBackup"
                      onClick={() => {
                        setMenuOpen(false);
                        onTriggerImport();
                      }}
                      className="w-full px-4 py-2.5 text-left text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 hover:text-indigo-700 dark:hover:text-indigo-300 flex items-center gap-2.5 transition-colors cursor-pointer"
                    >
                      <FolderOpen className="w-4 h-4 shrink-0 text-slate-500 dark:text-slate-400" aria-hidden="true" />
                      <span>Restore dari File (.json)</span>
                    </button>
                  </div>

                  <div className="my-1 border-t border-slate-100 dark:border-slate-800" />

                  <button
                    type="button"
                    role="menuitem"
                    id="btnGoogleLogout"
                    disabled={authBusy}
                    onClick={() => {
                      setMenuOpen(false);
                      onSignOut();
                    }}
                    className="w-full px-4 py-2.5 text-left text-sm font-semibold text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 flex items-center gap-2.5 transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Keluar</span>
                  </button>
                </div>
              ) : null}
            </div>
          ) : (
            <button
              type="button"
              id="btnOpenAuthModal"
              onClick={() => onOpenAuthModal(false)}
              disabled={authBusy}
              aria-label="Masuk ke akun untuk sinkronisasi progres"
              title="Masuk atau daftar akun"
              className="h-9 sm:min-h-[40px] px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-indigo-500"
            >
              <LogIn className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Masuk</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
