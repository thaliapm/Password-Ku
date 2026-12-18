import React, { useState } from 'react';
import {
  Archive,
  Dices,
  ExternalLink,
  Flag,
  Folder,
  Heart,
  Info,
  KeyRound,
  LayoutDashboard,
  Lock,
  Menu,
  Palette,
  Pin,
  Settings,
  ShieldCheck,
  Star,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import { APP_BRANDING } from '../../config/branding';
import { AppRoute, CredentialItem } from '../../types/vault';
import { useI18n } from '../../i18n';
import { useTheme } from '../../themes/ThemeProvider';
import { useVault } from '../../stores/VaultContext';
import { AppLogo } from '../branding/AppLogo';
import { AppFooter } from '../branding/AppFooter';
import { DashboardPage } from '../pages/DashboardPage';
import { CredentialListAndDetail } from '../credentials/CredentialListAndDetail';
import { CredentialFormModal } from '../credentials/CredentialFormModal';
import { ManageMarksModal } from '../credentials/MarkHelpers';
import { CategoriesTagsPage } from '../pages/CategoriesTagsPage';
import { GeneratorPage } from '../pages/GeneratorPage';
import { SecurityCenterPage } from '../pages/SecurityCenterPage';
import { BackupRestorePage } from '../pages/BackupRestorePage';
import {
  AboutPage,
  AppearancePage,
  SettingsPage,
} from '../pages/SettingsAppearanceAboutPages';

export const VaultWorkspace: React.FC = () => {
  const { payload, lockVault, clipboardCountdown } = useVault();
  const { appearance } = useTheme();
  const { t } = useI18n();

  const [route, setRoute] = useState<AppRoute>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<CredentialItem | null>(null);
  const [manageMarksOpen, setManageMarksOpen] = useState(false);

  const [markFilter, setMarkFilter] = useState<string | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<string | null>(null);
  const [tagFilter, setTagFilter] = useState<string | null>(null);

  if (!payload) return null;

  const activeItems = payload.credentials.filter((c) => !c.deletedAt);
  const trashCount = payload.credentials.filter((c) => Boolean(c.deletedAt)).length;
  const favCount = activeItems.filter((c) => c.isFavorite).length;
  const pinCount = activeItems.filter((c) => c.isPinned).length;
  const markedCount = activeItems.filter((c) => c.markIds.length > 0).length;

  const navigateTo = (next: AppRoute) => {
    setRoute(next);
    setMobileMenuOpen(false);
    if (next !== 'all') {
      setCategoryFilter(null);
      setTagFilter(null);
    }
    if (next !== 'marked') {
      setMarkFilter(null);
    }
  };

  const openAdd = () => {
    setEditingItem(null);
    setFormOpen(true);
  };

  const openEdit = (item: CredentialItem) => {
    setEditingItem(item);
    setFormOpen(true);
  };

  const FavIcon = appearance.style === 'feminine' ? Heart : Star;

  const navSections: Array<{
    title: string;
    items: Array<{
      id: AppRoute;
      label: string;
      icon: React.ReactNode;
      count?: number;
    }>;
  }> = [
    {
      title: t('nav.sectionVault'),
      items: [
        { id: 'dashboard', label: t('nav.dashboard'), icon: <LayoutDashboard className="w-4 h-4" /> },
        { id: 'all', label: t('nav.allPasswords'), icon: <KeyRound className="w-4 h-4" />, count: activeItems.length },
        { id: 'favorites', label: t('nav.favorites'), icon: <FavIcon className="w-4 h-4" />, count: favCount },
        { id: 'pinned', label: t('nav.pinned'), icon: <Pin className="w-4 h-4" />, count: pinCount },
        { id: 'marked', label: t('nav.marked'), icon: <Flag className="w-4 h-4" />, count: markedCount },
        { id: 'categories', label: t('nav.categories'), icon: <Folder className="w-4 h-4" /> },
        { id: 'tags', label: t('nav.tags'), icon: <Tag className="w-4 h-4" /> },
        { id: 'trash', label: t('nav.trash'), icon: <Trash2 className="w-4 h-4" />, count: trashCount },
      ],
    },
    {
      title: t('nav.sectionTools'),
      items: [
        { id: 'generator', label: t('nav.generator'), icon: <Dices className="w-4 h-4" /> },
        { id: 'security', label: t('nav.security'), icon: <ShieldCheck className="w-4 h-4" /> },
        { id: 'backup', label: t('nav.backup'), icon: <Archive className="w-4 h-4" /> },
      ],
    },
    {
      title: t('nav.sectionApp'),
      items: [
        { id: 'settings', label: t('nav.settings'), icon: <Settings className="w-4 h-4" /> },
        { id: 'appearance', label: t('nav.appearance'), icon: <Palette className="w-4 h-4" /> },
        { id: 'about', label: t('nav.about'), icon: <Info className="w-4 h-4" /> },
      ],
    },
  ];

  const routeTitleMap: Record<AppRoute, string> = {
    dashboard: t('nav.dashboard'),
    all: t('nav.allPasswords'),
    favorites: t('nav.favorites'),
    pinned: t('nav.pinned'),
    marked: t('nav.marked'),
    categories: t('nav.categories'),
    tags: t('nav.tags'),
    trash: t('nav.trash'),
    generator: t('nav.generator'),
    security: t('nav.security'),
    backup: t('nav.backup'),
    settings: t('nav.settings'),
    appearance: t('nav.appearance'),
    about: t('nav.about'),
  };

  const sidebarContent = (
    <div className="flex flex-col h-full">
      {/* Brand Header */}
      <div
        className="px-5 py-4 border-b flex items-center justify-between gap-2"
        style={{ borderColor: 'var(--border-subtle)' }}
      >
        <div className="flex items-center gap-3 min-w-0">
          <AppLogo size="sm" />
          <div className="min-w-0">
            <div className="font-display font-bold text-sm truncate">
              {APP_BRANDING.name}
            </div>
            <div className="text-xs truncate" style={{ color: 'var(--text-muted)' }}>
              {APP_BRANDING.attribution}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          className="lg:hidden p-1.5 rounded-lg cursor-pointer"
          aria-label={t('common.close')}
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {navSections.map((sec) => (
          <div key={sec.title} className="space-y-1">
            <div
              className="px-3 pb-1 text-xs font-semibold tracking-wide"
              style={{ color: 'var(--text-muted)' }}
            >
              {sec.title}
            </div>
            {sec.items.map((item) => {
              const active = route === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigateTo(item.id)}
                  className="w-full px-3 py-2 text-xs font-medium flex items-center justify-between gap-2 transition-colors cursor-pointer whitespace-nowrap"
                  style={{
                    backgroundColor: active ? 'var(--accent-primary)' : 'transparent',
                    color: active ? 'var(--accent-primary-text)' : 'var(--text-primary)',
                    borderRadius: 'var(--radius-control)',
                  }}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <span className="shrink-0">{item.icon}</span>
                    <span className="truncate">{item.label}</span>
                  </span>
                  {typeof item.count === 'number' && (
                    <span
                      className="text-xs font-mono tabular-nums shrink-0 opacity-80"
                    >
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </nav>

      {/* Sidebar Bottom Repo Link */}
      <div
        className="px-4 py-3 border-t text-xs space-y-1"
        style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}
      >
        <a
          href={APP_BRANDING.github.repositoryUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 hover:underline font-medium"
          style={{ color: 'var(--text-secondary)' }}
        >
          <span>GitHub Repository</span>
          <ExternalLink className="w-3 h-3" />
        </a>
        <div className="tabular-nums">
          {APP_BRANDING.attribution} · v{APP_BRANDING.version}
        </div>
      </div>
    </div>
  );

  return (
    <div
      className="min-h-screen flex"
      style={{ backgroundColor: 'var(--bg-canvas)', color: 'var(--text-primary)' }}
    >
      {/* Desktop Sidebar */}
      <aside
        className="hidden lg:block w-64 shrink-0 border-r"
        style={{
          backgroundColor: 'var(--bg-sidebar)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/50"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside
            className="relative w-72 max-w-[85vw] h-full border-r z-50"
            style={{
              backgroundColor: 'var(--bg-sidebar)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col min-h-screen">
        {/* Top Bar */}
        <header
          className="sticky top-0 z-20 px-6 py-3.5 border-b flex items-center justify-between gap-4"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-lg border cursor-pointer"
              style={{ borderColor: 'var(--border-subtle)' }}
              aria-label="Menu"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <h1 className="font-display text-base font-bold truncate">
                {routeTitleMap[route]}
              </h1>
              <div className="text-xs truncate" style={{ color: 'var(--text-muted)' }}>
                {payload.vaultName}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {clipboardCountdown !== null && (
              <span
                className="text-xs font-mono tabular-nums hidden sm:inline"
                style={{ color: 'var(--accent-soft-text)' }}
              >
                {t('common.clipboardClearing', { seconds: clipboardCountdown })}
              </span>
            )}

            <button
              type="button"
              onClick={lockVault}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
              style={{
                backgroundColor: 'var(--accent-primary)',
                color: 'var(--accent-primary-text)',
                borderRadius: 'var(--radius-control)',
              }}
            >
              <Lock className="w-3.5 h-3.5" />
              <span>{t('nav.lockVault')}</span>
            </button>
          </div>
        </header>

        {/* Main Content Viewport */}
        <main className="flex-1 p-6 max-w-6xl w-full mx-auto">
          {route === 'dashboard' && (
            <DashboardPage
              onNavigate={navigateTo}
              onOpenAdd={openAdd}
              onOpenEdit={openEdit}
            />
          )}

          {(route === 'all' ||
            route === 'favorites' ||
            route === 'pinned' ||
            route === 'marked' ||
            route === 'trash') && (
            <CredentialListAndDetail
              mode={route}
              selectedMarkId={markFilter}
              onSelectMarkFilter={setMarkFilter}
              selectedCategoryFilter={categoryFilter}
              selectedTagFilter={tagFilter}
              onOpenAdd={openAdd}
              onOpenEdit={openEdit}
              onOpenManageMarks={() => setManageMarksOpen(true)}
            />
          )}

          {(route === 'categories' || route === 'tags') && (
            <CategoriesTagsPage
              mode={route}
              onSelectCategory={(catId) => {
                setCategoryFilter(catId);
                setTagFilter(null);
                setRoute('all');
              }}
              onSelectTag={(tag) => {
                setTagFilter(tag);
                setCategoryFilter(null);
                setRoute('all');
              }}
            />
          )}

          {route === 'generator' && <GeneratorPage />}
          {route === 'security' && <SecurityCenterPage onOpenEdit={openEdit} />}
          {route === 'backup' && <BackupRestorePage />}
          {route === 'settings' && <SettingsPage />}
          {route === 'appearance' && <AppearancePage />}
          {route === 'about' && <AboutPage />}
        </main>

        <AppFooter compact />
      </div>

      {/* Modals */}
      <CredentialFormModal
        open={formOpen}
        editingItem={editingItem}
        onClose={() => setFormOpen(false)}
      />
      <ManageMarksModal
        open={manageMarksOpen}
        onClose={() => setManageMarksOpen(false)}
      />
    </div>
  );
};
