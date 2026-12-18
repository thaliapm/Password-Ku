import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CheckSquare,
  Copy,
  CreditCard,
  Edit2,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  Flag,
  GripVertical,
  Heart,
  History,
  KeyRound,
  Lock,
  Pin,
  Plus,
  RotateCcw,
  Search,
  Shield,
  Square,
  Star,
  Trash2,
  UserCheck,
  Wifi,
  Code2,
} from 'lucide-react';
import { CredentialItem, CredentialType } from '../../types/vault';
import { useI18n } from '../../i18n';
import { useVault } from '../../stores/VaultContext';
import { useTheme } from '../../themes/ThemeProvider';
import { MarkInlineTag, useLocalizedMarkLabel } from './MarkHelpers';
import { PasswordStrengthMeter } from '../common/PasswordStrengthMeter';

interface CredentialListAndDetailProps {
  mode: 'all' | 'favorites' | 'pinned' | 'marked' | 'trash';
  selectedMarkId?: string | null;
  onSelectMarkFilter?: (markId: string | null) => void;
  selectedCategoryFilter?: string | null;
  selectedTagFilter?: string | null;
  onOpenAdd: () => void;
  onOpenEdit: (item: CredentialItem) => void;
  onOpenManageMarks: () => void;
}

function getSafeHttpUrl(raw: string): string | null {
  if (!raw.trim()) return null;
  try {
    const candidate = raw.includes('://') ? raw : `https://${raw}`;
    const parsed = new URL(candidate);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export const TypeIcon: React.FC<{ type: CredentialType; className?: string }> = ({
  type,
  className = 'w-4 h-4',
}) => {
  switch (type) {
    case 'card':
      return <CreditCard className={className} />;
    case 'note':
      return <FileText className={className} />;
    case 'identity':
      return <UserCheck className={className} />;
    case 'api':
      return <Code2 className={className} />;
    case 'wifi':
      return <Wifi className={className} />;
    case 'license':
      return <KeyRound className={className} />;
    case 'recovery':
      return <Shield className={className} />;
    default:
      return <Lock className={className} />;
  }
};

export const CredentialListAndDetail: React.FC<CredentialListAndDetailProps> = ({
  mode,
  selectedMarkId = null,
  onSelectMarkFilter,
  selectedCategoryFilter = null,
  selectedTagFilter = null,
  onOpenAdd,
  onOpenEdit,
  onOpenManageMarks,
}) => {
  const { payload, updatePayload, copySensitive, pushToast } = useVault();
  const { appearance } = useTheme();
  const { t, formatDate } = useI18n();
  const getMarkLabel = useLocalizedMarkLabel();

  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>(selectedCategoryFilter || 'all');

  useEffect(() => {
    setCategoryFilter(selectedCategoryFilter || 'all');
  }, [selectedCategoryFilter]);
  const [sortBy, setSortBy] = useState<'updated' | 'title' | 'created'>('updated');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [revealedSecret, setRevealedSecret] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [bulkIds, setBulkIds] = useState<Set<string>>(new Set());
  const [bulkMarkOpen, setBulkMarkOpen] = useState(false);
  const [confirmTarget, setConfirmTarget] = useState<{
    type: 'single' | 'empty_trash';
    item?: CredentialItem;
  } | null>(null);
  const [draggedId, setDraggedId] = useState<string | null>(null);

  if (!payload) return null;

  const isTrash = mode === 'trash';
  const marksMap = useMemo(
    () => new Map(payload.marks.map((m) => [m.id, m])),
    [payload.marks]
  );
  const categoriesMap = useMemo(
    () => new Map(payload.categories.map((c) => [c.id, c])),
    [payload.categories]
  );

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    return payload.credentials.filter((item) => {
      if (isTrash) {
        if (!item.deletedAt) return false;
      } else {
        if (item.deletedAt) return false;
      }

      if (mode === 'favorites' && !item.isFavorite) return false;
      if (mode === 'pinned' && !item.isPinned) return false;
      if (mode === 'marked') {
        if (selectedMarkId) {
          if (!item.markIds.includes(selectedMarkId)) return false;
        } else if (item.markIds.length === 0) {
          return false;
        }
      }

      if (typeFilter !== 'all' && item.type !== typeFilter) return false;
      if (categoryFilter !== 'all' && item.categoryId !== categoryFilter) return false;
      if (selectedTagFilter && !item.tags.includes(selectedTagFilter)) return false;

      if (q) {
        const hay = [
          item.title,
          item.username,
          item.email,
          item.websiteUrl,
          item.notes,
          ...item.tags,
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    payload.credentials,
    isTrash,
    mode,
    selectedMarkId,
    typeFilter,
    categoryFilter,
    selectedTagFilter,
    query,
  ]);

  const sortList = (list: CredentialItem[]) => {
    const copy = [...list];
    if (sortBy === 'title') {
      copy.sort((a, b) => a.title.localeCompare(b.title));
    } else if (sortBy === 'created') {
      copy.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    } else {
      copy.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    }
    return copy;
  };

  // Priority 1: Pinned items sorted by pinOrder; Priority 2: Other items
  const pinnedList = useMemo(() => {
    const pinned = filteredItems.filter((i) => i.isPinned);
    pinned.sort((a, b) => (a.pinOrder ?? 9999) - (b.pinOrder ?? 9999));
    return pinned;
  }, [filteredItems]);

  const otherList = useMemo(() => {
    return sortList(filteredItems.filter((i) => !i.isPinned));
  }, [filteredItems, sortBy]);

  const selectedItem =
    filteredItems.find((i) => i.id === selectedId) ?? filteredItems[0] ?? null;

  const toggleFavorite = async (item: CredentialItem) => {
    const now = new Date().toISOString();
    await updatePayload((prev) => ({
      ...prev,
      credentials: prev.credentials.map((c) =>
        c.id === item.id
          ? {
              ...c,
              isFavorite: !c.isFavorite,
              favoritedAt: !c.isFavorite ? now : null,
              organizationUpdatedAt: now,
            }
          : c
      ),
    }));
  };

  const togglePin = async (item: CredentialItem) => {
    const now = new Date().toISOString();
    const maxOrder = payload.credentials.reduce(
      (max, c) => (c.pinOrder && c.pinOrder > max ? c.pinOrder : max),
      0
    );
    await updatePayload((prev) => ({
      ...prev,
      credentials: prev.credentials.map((c) =>
        c.id === item.id
          ? {
              ...c,
              isPinned: !c.isPinned,
              pinnedAt: !c.isPinned ? now : null,
              pinOrder: !c.isPinned ? maxOrder + 1 : null,
              organizationUpdatedAt: now,
            }
          : c
      ),
    }));
  };

  const reorderPinned = async (fromId: string, direction: 'up' | 'down' | string) => {
    const allPinned = payload.credentials
      .filter((c) => !c.deletedAt && c.isPinned)
      .sort((a, b) => (a.pinOrder ?? 9999) - (b.pinOrder ?? 9999));

    const fromIndex = allPinned.findIndex((c) => c.id === fromId);
    if (fromIndex === -1) return;

    let toIndex = fromIndex;
    if (direction === 'up') toIndex = Math.max(0, fromIndex - 1);
    else if (direction === 'down') toIndex = Math.min(allPinned.length - 1, fromIndex + 1);
    else toIndex = allPinned.findIndex((c) => c.id === direction);

    if (toIndex === -1 || toIndex === fromIndex) return;

    const reordered = [...allPinned];
    const [moved] = reordered.splice(fromIndex, 1);
    reordered.splice(toIndex, 0, moved);

    const orderMap = new Map(reordered.map((item, idx) => [item.id, idx + 1]));
    const now = new Date().toISOString();

    await updatePayload((prev) => ({
      ...prev,
      credentials: prev.credentials.map((c) =>
        orderMap.has(c.id)
          ? { ...c, pinOrder: orderMap.get(c.id)!, organizationUpdatedAt: now }
          : c
      ),
    }));
  };

  const toggleItemMark = async (item: CredentialItem, markId: string) => {
    const now = new Date().toISOString();
    const has = item.markIds.includes(markId);
    const nextMarks = has
      ? item.markIds.filter((id) => id !== markId)
      : [...item.markIds, markId];
    await updatePayload((prev) => ({
      ...prev,
      credentials: prev.credentials.map((c) =>
        c.id === item.id
          ? { ...c, markIds: nextMarks, organizationUpdatedAt: now }
          : c
      ),
    }));
  };

  const moveToTrash = async (item: CredentialItem) => {
    const now = new Date().toISOString();
    await updatePayload((prev) => ({
      ...prev,
      credentials: prev.credentials.map((c) =>
        c.id === item.id ? { ...c, deletedAt: now } : c
      ),
    }));
    pushToast('info', `${t('vault.moveToTrash')}: ${item.title}`);
  };

  const restoreFromTrash = async (item: CredentialItem) => {
    await updatePayload((prev) => ({
      ...prev,
      credentials: prev.credentials.map((c) =>
        c.id === item.id ? { ...c, deletedAt: null } : c
      ),
    }));
    pushToast('success', `${t('vault.restoreItem')}: ${item.title}`);
  };

  const deleteForever = async (item: CredentialItem) => {
    await updatePayload((prev) => ({
      ...prev,
      credentials: prev.credentials.filter((c) => c.id !== item.id),
    }));
    setConfirmTarget(null);
    pushToast('info', `${t('vault.deleteForever')}: ${item.title}`);
  };

  const emptyTrash = async () => {
    await updatePayload((prev) => ({
      ...prev,
      credentials: prev.credentials.filter((c) => !c.deletedAt),
    }));
    setConfirmTarget(null);
    pushToast('info', t('vault.emptyTrash'));
  };

  const toggleBulkId = (id: string) => {
    setBulkIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const applyBulkAction = async (
    action: 'favorite' | 'pin' | 'trash' | { markId: string }
  ) => {
    if (bulkIds.size === 0) return;
    const now = new Date().toISOString();
    await updatePayload((prev) => ({
      ...prev,
      credentials: prev.credentials.map((c) => {
        if (!bulkIds.has(c.id)) return c;
        if (action === 'favorite') {
          return { ...c, isFavorite: true, favoritedAt: c.favoritedAt ?? now };
        }
        if (action === 'pin') {
          return { ...c, isPinned: true, pinnedAt: c.pinnedAt ?? now, pinOrder: c.pinOrder ?? 1 };
        }
        if (action === 'trash') {
          return { ...c, deletedAt: now };
        }
        const has = c.markIds.includes(action.markId);
        return {
          ...c,
          markIds: has ? c.markIds : [...c.markIds, action.markId],
        };
      }),
    }));
    setBulkMarkOpen(false);
    setBulkIds(new Set());
    pushToast('success', t('common.success'));
  };

  const renderFavIcon = (active: boolean) =>
    appearance.style === 'feminine' ? (
      <Heart
        className={`w-4 h-4 ${active ? 'fill-current' : ''}`}
        style={{ color: active ? 'var(--accent-primary)' : 'var(--text-muted)' }}
      />
    ) : (
      <Star
        className={`w-4 h-4 ${active ? 'fill-current' : ''}`}
        style={{ color: active ? '#D97706' : 'var(--text-muted)' }}
      />
    );

  const renderListRow = (item: CredentialItem, allowReorder: boolean, idx: number, total: number) => {
    const isSelected = selectedItem?.id === item.id;
    const isChecked = bulkIds.has(item.id);
    const catName = item.categoryId ? categoriesMap.get(item.categoryId)?.name : null;
    const subLabel =
      item.email ||
      item.username ||
      item.extra.ssid ||
      item.extra.cardNumber ||
      t(`vault.types.${item.type}`);

    return (
      <div
        key={item.id}
        draggable={allowReorder}
        onDragStart={() => setDraggedId(item.id)}
        onDragOver={(e) => {
          if (allowReorder) e.preventDefault();
        }}
        onDrop={() => {
          if (allowReorder && draggedId && draggedId !== item.id) {
            reorderPinned(draggedId, item.id);
          }
          setDraggedId(null);
        }}
        onClick={() => {
          setSelectedId(item.id);
          setRevealedSecret(false);
          setShowHistory(false);
        }}
        className="group px-3.5 py-3 flex items-center gap-3 cursor-pointer border-b transition-colors"
        style={{
          backgroundColor: isSelected ? 'var(--accent-soft)' : 'transparent',
          borderColor: 'var(--border-subtle)',
        }}
      >
        {!isTrash && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              toggleBulkId(item.id);
            }}
            className="shrink-0 cursor-pointer"
            style={{ color: isChecked ? 'var(--accent-primary)' : 'var(--text-muted)' }}
            aria-label="Select item"
          >
            {isChecked ? <CheckSquare className="w-4 h-4" /> : <Square className="w-4 h-4 opacity-50 group-hover:opacity-100" />}
          </button>
        )}

        {allowReorder && (
          <GripVertical className="w-4 h-4 shrink-0 cursor-grab" style={{ color: 'var(--text-muted)' }} />
        )}

        <div
          className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 font-display font-bold text-sm"
          style={{
            backgroundColor: 'var(--bg-surface-subtle)',
            color: 'var(--accent-soft-text)',
          }}
        >
          {item.type === 'login' && item.title ? (
            item.title.charAt(0).toUpperCase()
          ) : (
            <TypeIcon type={item.type} className="w-4 h-4" />
          )}
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-sm font-semibold truncate">{item.title}</span>
          </div>
          <div className="text-xs truncate mt-0.5" style={{ color: 'var(--text-muted)' }}>
            <span>{subLabel}</span>
            {catName && (
              <>
                <span aria-hidden="true"> · </span>
                <span>{catName}</span>
              </>
            )}
          </div>
          {item.markIds.length > 0 && (
            <div className="flex flex-wrap items-center gap-2.5 mt-1">
              {item.markIds.slice(0, 3).map((mid) => {
                const m = marksMap.get(mid);
                return m ? <MarkInlineTag key={mid} mark={m} /> : null;
              })}
            </div>
          )}
        </div>

        {!isTrash && (
          <div
            className="flex items-center gap-1 shrink-0"
            onClick={(e) => e.stopPropagation()}
          >
            {allowReorder && (
              <>
                <button
                  type="button"
                  disabled={idx === 0}
                  onClick={() => reorderPinned(item.id, 'up')}
                  className="p-1 rounded hover:opacity-80 disabled:opacity-30 cursor-pointer"
                  title={t('vault.actions.moveUp')}
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={idx === total - 1}
                  onClick={() => reorderPinned(item.id, 'down')}
                  className="p-1 rounded hover:opacity-80 disabled:opacity-30 cursor-pointer"
                  title={t('vault.actions.moveDown')}
                >
                  <ArrowDown className="w-3.5 h-3.5" />
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => toggleFavorite(item)}
              className="p-1.5 rounded-lg cursor-pointer"
              title={
                item.isFavorite
                  ? t('vault.actions.removeFromFavorites')
                  : t('vault.actions.addToFavorites')
              }
            >
              {renderFavIcon(item.isFavorite)}
            </button>
            <button
              type="button"
              onClick={() => togglePin(item)}
              className="p-1.5 rounded-lg cursor-pointer"
              title={item.isPinned ? t('vault.actions.unpin') : t('vault.actions.pin')}
            >
              <Pin
                className={`w-4 h-4 ${item.isPinned ? 'fill-current' : ''}`}
                style={{
                  color: item.isPinned ? 'var(--accent-primary)' : 'var(--text-muted)',
                }}
              />
            </button>
          </div>
        )}
      </div>
    );
  };

  const safeWebsiteUrl = selectedItem ? getSafeHttpUrl(selectedItem.websiteUrl) : null;

  return (
    <div className="space-y-4">
      {/* Toolbar: Search, Filters, Primary Action */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex-1 min-w-[240px] relative">
          <Search
            className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2"
            style={{ color: 'var(--text-muted)' }}
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('common.search')}
            className="w-full pl-10 pr-4 py-2 text-sm border focus:outline-none focus:ring-2"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
              borderRadius: 'var(--radius-control)',
              color: 'var(--text-primary)',
            }}
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="px-3 py-2 text-xs font-medium border"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
              borderRadius: 'var(--radius-control)',
              color: 'var(--text-secondary)',
            }}
          >
            <option value="all">{t('vault.filterType')}</option>
            {(
              ['login', 'card', 'note', 'identity', 'api', 'wifi', 'license', 'recovery'] as CredentialType[]
            ).map((ct) => (
              <option key={ct} value={ct}>
                {t(`vault.types.${ct}`)}
              </option>
            ))}
          </select>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="px-3 py-2 text-xs font-medium border"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
              borderRadius: 'var(--radius-control)',
              color: 'var(--text-secondary)',
            }}
          >
            <option value="all">{t('vault.filterCategory')}</option>
            {payload.categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </select>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'updated' | 'title' | 'created')}
            className="px-3 py-2 text-xs font-medium border"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
              borderRadius: 'var(--radius-control)',
              color: 'var(--text-secondary)',
            }}
          >
            <option value="updated">{t('vault.sortUpdated')}</option>
            <option value="title">{t('vault.sortTitle')}</option>
            <option value="created">{t('vault.sortCreated')}</option>
          </select>

          {!isTrash ? (
            <button
              type="button"
              onClick={onOpenAdd}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
              style={{
                backgroundColor: 'var(--accent-primary)',
                color: 'var(--accent-primary-text)',
                borderRadius: 'var(--radius-control)',
              }}
            >
              <Plus className="w-4 h-4" />
              <span>{t('vault.addPassword')}</span>
            </button>
          ) : (
            filteredItems.length > 0 && (
              <button
                type="button"
                onClick={() => setConfirmTarget({ type: 'empty_trash' })}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
                style={{
                  backgroundColor: 'var(--status-danger)',
                  color: '#FFFFFF',
                  borderRadius: 'var(--radius-control)',
                }}
              >
                <Trash2 className="w-4 h-4" />
                <span>{t('vault.emptyTrash')}</span>
              </button>
            )
          )}
        </div>
      </div>

      {/* Mark Filter Strip when in Marked view */}
      {mode === 'marked' && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => onSelectMarkFilter?.(null)}
              className="px-3 py-1.5 text-xs font-medium border cursor-pointer"
              style={{
                backgroundColor: !selectedMarkId ? 'var(--accent-primary)' : 'var(--bg-surface)',
                color: !selectedMarkId ? 'var(--accent-primary-text)' : 'var(--text-secondary)',
                borderColor: 'var(--border-subtle)',
                borderRadius: 'var(--radius-control)',
              }}
            >
              {t('common.all')}
            </button>
            {payload.marks.map((m) => {
              const active = selectedMarkId === m.id;
              const { name } = getMarkLabel(m);
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onSelectMarkFilter?.(m.id)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border cursor-pointer"
                  style={{
                    backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg-surface)',
                    borderColor: active ? m.color : 'var(--border-subtle)',
                    color: 'var(--text-primary)',
                    borderRadius: 'var(--radius-control)',
                  }}
                >
                  <span className="w-2 h-2 rounded-full" style={{ backgroundColor: m.color }} />
                  <span>{name}</span>
                </button>
              );
            })}
          </div>
          <button
            type="button"
            onClick={onOpenManageMarks}
            className="text-xs font-medium hover:underline cursor-pointer"
            style={{ color: 'var(--accent-soft-text)' }}
          >
            {t('vault.actions.manageMarks')}
          </button>
        </div>
      )}

      {/* Trash Notice */}
      {isTrash && (
        <div
          className="p-3 text-xs border rounded-xl"
          style={{
            backgroundColor: 'var(--bg-surface-subtle)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-secondary)',
          }}
        >
          {t('vault.trashNotice')}
        </div>
      )}

      {/* Bulk Actions Bar */}
      {bulkIds.size > 0 && !isTrash && (
        <div
          className="px-4 py-2.5 border flex flex-wrap items-center justify-between gap-3"
          style={{
            backgroundColor: 'var(--accent-soft)',
            borderColor: 'var(--accent-primary)',
            borderRadius: 'var(--radius-control)',
          }}
        >
          <span className="text-xs font-semibold" style={{ color: 'var(--accent-soft-text)' }}>
            {t('common.selectedCount', { count: bulkIds.size })}
          </span>
          <div className="flex flex-wrap items-center gap-2 relative">
            <button
              type="button"
              onClick={() => applyBulkAction('favorite')}
              className="px-2.5 py-1 text-xs font-medium border bg-white/80 dark:bg-black/20 rounded-lg cursor-pointer"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              {t('vault.actions.bulkFavorite')}
            </button>
            <button
              type="button"
              onClick={() => applyBulkAction('pin')}
              className="px-2.5 py-1 text-xs font-medium border bg-white/80 dark:bg-black/20 rounded-lg cursor-pointer"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              {t('vault.actions.bulkPin')}
            </button>
            <div className="relative">
              <button
                type="button"
                onClick={() => setBulkMarkOpen((v) => !v)}
                className="px-2.5 py-1 text-xs font-medium border bg-white/80 dark:bg-black/20 rounded-lg cursor-pointer"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                {t('vault.actions.bulkMark')}
              </button>
              {bulkMarkOpen && (
                <div
                  className="absolute right-0 mt-1 w-48 border rounded-xl shadow-lg p-1.5 z-20"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  {payload.marks.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => applyBulkAction({ markId: m.id })}
                      className="w-full text-left px-2.5 py-1.5 text-xs rounded-lg hover:opacity-80 flex items-center gap-2 cursor-pointer"
                    >
                      <span className="w-2 h-2 rounded-full" style={{ backgroundColor: m.color }} />
                      <span className="truncate">{getMarkLabel(m).name}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={() => applyBulkAction('trash')}
              className="px-2.5 py-1 text-xs font-medium rounded-lg cursor-pointer text-white"
              style={{ backgroundColor: 'var(--status-danger)' }}
            >
              {t('vault.actions.bulkTrash')}
            </button>
            <button
              type="button"
              onClick={() => setBulkIds(new Set())}
              className="px-2 py-1 text-xs hover:underline cursor-pointer"
            >
              {t('common.clearSelection')}
            </button>
          </div>
        </div>
      )}

      {/* Main Master-Detail Workspace */}
      {filteredItems.length === 0 ? (
        <div
          className="border p-12 text-center space-y-3"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-subtle)',
            borderRadius: 'var(--radius-card)',
          }}
        >
          <div
            className="w-12 h-12 rounded-2xl mx-auto flex items-center justify-center"
            style={{
              backgroundColor: 'var(--accent-soft)',
              color: 'var(--accent-soft-text)',
            }}
          >
            <Lock className="w-5 h-5" />
          </div>
          <h3 className="text-base font-semibold">{t('vault.emptyTitle')}</h3>
          <p className="text-sm max-w-md mx-auto" style={{ color: 'var(--text-secondary)' }}>
            {t('vault.emptyDesc')}
          </p>
          {!isTrash && (
            <button
              type="button"
              onClick={onOpenAdd}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold cursor-pointer mt-2"
              style={{
                backgroundColor: 'var(--accent-primary)',
                color: 'var(--accent-primary-text)',
                borderRadius: 'var(--radius-control)',
              }}
            >
              <Plus className="w-4 h-4" />
              <span>{t('vault.addPassword')}</span>
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* List Column */}
          <div
            className="lg:col-span-5 border overflow-hidden"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
              borderRadius: 'var(--radius-card)',
            }}
          >
            {pinnedList.length > 0 && (
              <div>
                <div
                  className="px-3.5 py-2 text-xs font-semibold flex items-center justify-between border-b"
                  style={{
                    backgroundColor: 'var(--bg-surface-subtle)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-secondary)',
                  }}
                >
                  <span className="inline-flex items-center gap-1.5">
                    <Pin className="w-3.5 h-3.5" style={{ color: 'var(--accent-primary)' }} />
                    <span>{t('vault.pinnedGroup')}</span>
                  </span>
                  <span className="tabular-nums">{pinnedList.length}</span>
                </div>
                {pinnedList.map((item, idx) =>
                  renderListRow(item, mode === 'pinned' || !isTrash, idx, pinnedList.length)
                )}
              </div>
            )}

            {otherList.length > 0 && (
              <div>
                {pinnedList.length > 0 && (
                  <div
                    className="px-3.5 py-2 text-xs font-semibold flex items-center justify-between border-b"
                    style={{
                      backgroundColor: 'var(--bg-surface-subtle)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-secondary)',
                    }}
                  >
                    <span>{t('vault.otherGroup')}</span>
                    <span className="tabular-nums">{otherList.length}</span>
                  </div>
                )}
                {otherList.map((item, idx) =>
                  renderListRow(item, false, idx, otherList.length)
                )}
              </div>
            )}
          </div>

          {/* Detail Column */}
          <div
            className="lg:col-span-7 border p-6 space-y-5"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
              borderRadius: 'var(--radius-card)',
            }}
          >
            {!selectedItem ? (
              <p className="text-sm text-center py-12" style={{ color: 'var(--text-muted)' }}>
                {t('vault.selectPrompt')}
              </p>
            ) : (
              <>
                {/* Header */}
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="flex items-start gap-3.5 min-w-0">
                    <div
                      className="w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 font-display font-bold text-lg"
                      style={{
                        backgroundColor: 'var(--accent-soft)',
                        color: 'var(--accent-soft-text)',
                      }}
                    >
                      <TypeIcon type={selectedItem.type} className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <h2 className="text-xl font-bold truncate">{selectedItem.title}</h2>
                      <div className="text-xs mt-1 flex flex-wrap items-center gap-2" style={{ color: 'var(--text-muted)' }}>
                        <span>{t(`vault.types.${selectedItem.type}`)}</span>
                        {selectedItem.categoryId && categoriesMap.get(selectedItem.categoryId) && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{categoriesMap.get(selectedItem.categoryId)?.name}</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Quick Actions */}
                  <div className="flex items-center gap-1.5">
                    {isTrash ? (
                      <>
                        <button
                          type="button"
                          onClick={() => restoreFromTrash(selectedItem)}
                          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold cursor-pointer"
                          style={{
                            backgroundColor: 'var(--accent-primary)',
                            color: 'var(--accent-primary-text)',
                            borderRadius: 'var(--radius-control)',
                          }}
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>{t('vault.restoreItem')}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmTarget({ type: 'single', item: selectedItem })}
                          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white cursor-pointer"
                          style={{
                            backgroundColor: 'var(--status-danger)',
                            borderRadius: 'var(--radius-control)',
                          }}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>{t('vault.deleteForever')}</span>
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => toggleFavorite(selectedItem)}
                          className="p-2 border rounded-xl cursor-pointer"
                          style={{ borderColor: 'var(--border-subtle)' }}
                          title={
                            selectedItem.isFavorite
                              ? t('vault.actions.removeFromFavorites')
                              : t('vault.actions.addToFavorites')
                          }
                        >
                          {renderFavIcon(selectedItem.isFavorite)}
                        </button>
                        <button
                          type="button"
                          onClick={() => togglePin(selectedItem)}
                          className="p-2 border rounded-xl cursor-pointer"
                          style={{ borderColor: 'var(--border-subtle)' }}
                          title={selectedItem.isPinned ? t('vault.actions.unpin') : t('vault.actions.pin')}
                        >
                          <Pin
                            className={`w-4 h-4 ${selectedItem.isPinned ? 'fill-current' : ''}`}
                            style={{
                              color: selectedItem.isPinned ? 'var(--accent-primary)' : 'var(--text-muted)',
                            }}
                          />
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenEdit(selectedItem)}
                          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border cursor-pointer"
                          style={{
                            borderColor: 'var(--border-subtle)',
                            borderRadius: 'var(--radius-control)',
                          }}
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                          <span>{t('common.edit')}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => moveToTrash(selectedItem)}
                          className="p-2 border rounded-xl cursor-pointer"
                          style={{
                            borderColor: 'var(--border-subtle)',
                            color: 'var(--status-danger)',
                          }}
                          title={t('vault.moveToTrash')}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {/* Fields Grid */}
                <div className="divide-y border rounded-xl" style={{ borderColor: 'var(--border-subtle)' }}>
                  {selectedItem.username && (
                    <DetailRow
                      label={t('vault.fields.username')}
                      value={selectedItem.username}
                      onCopy={() => {
                        copySensitive(selectedItem.username, false);
                        pushToast('success', t('common.copied'));
                      }}
                    />
                  )}
                  {selectedItem.email && (
                    <DetailRow
                      label={t('vault.fields.email')}
                      value={selectedItem.email}
                      onCopy={() => {
                        copySensitive(selectedItem.email, false);
                        pushToast('success', t('common.copied'));
                      }}
                    />
                  )}
                  {selectedItem.password && (
                    <div className="p-3.5 space-y-2" style={{ borderColor: 'var(--border-subtle)' }}>
                      <div className="flex items-center justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
                            {t('vault.fields.password')}
                          </div>
                          <div className="text-sm font-mono mt-0.5 break-all">
                            {revealedSecret ? selectedItem.password : '••••••••••••••••'}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => setRevealedSecret((v) => !v)}
                            className="p-2 rounded-lg border cursor-pointer"
                            style={{ borderColor: 'var(--border-subtle)' }}
                            title={
                              revealedSecret
                                ? t('vault.actions.hidePassword')
                                : t('vault.actions.showPassword')
                            }
                          >
                            {revealedSecret ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              copySensitive(selectedItem.password, true);
                              pushToast('success', t('common.copied'));
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold cursor-pointer"
                            style={{
                              backgroundColor: 'var(--accent-primary)',
                              color: 'var(--accent-primary-text)',
                              borderRadius: 'var(--radius-control)',
                            }}
                          >
                            <Copy className="w-3.5 h-3.5" />
                            <span>{t('vault.actions.copyPassword')}</span>
                          </button>
                        </div>
                      </div>
                      <PasswordStrengthMeter password={selectedItem.password} />
                    </div>
                  )}

                  {safeWebsiteUrl && (
                    <div
                      className="p-3.5 flex items-center justify-between gap-3"
                      style={{ borderColor: 'var(--border-subtle)' }}
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
                          {t('vault.fields.website')}
                        </div>
                        <div className="text-sm truncate mt-0.5">{selectedItem.websiteUrl}</div>
                      </div>
                      <a
                        href={safeWebsiteUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border shrink-0"
                        style={{
                          borderColor: 'var(--border-subtle)',
                          borderRadius: 'var(--radius-control)',
                          color: 'var(--accent-soft-text)',
                        }}
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>{t('vault.actions.openWebsite')}</span>
                      </a>
                    </div>
                  )}

                  {/* Extra fields for Cards, Identity, API, WiFi, License, Recovery */}
                  {Object.entries(selectedItem.extra || {}).map(([key, val]) => {
                    if (!val) return null;
                    const isSecretExtra = ['cvv', 'pin', 'apiSecret', 'recoveryCodes', 'licenseKey'].includes(key);
                    return (
                      <DetailRow
                        key={key}
                        label={t(`vault.fields.${key}`)}
                        value={isSecretExtra && !revealedSecret ? '••••••••' : val}
                        mono
                        onCopy={() => {
                          copySensitive(val, isSecretExtra);
                          pushToast('success', t('common.copied'));
                        }}
                      />
                    );
                  })}
                </div>

                {/* Marks Assignment Section */}
                {!isTrash && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold flex items-center gap-1.5" style={{ color: 'var(--text-secondary)' }}>
                        <Flag className="w-3.5 h-3.5" />
                        <span>{t('marks.title')}</span>
                      </span>
                      <button
                        type="button"
                        onClick={onOpenManageMarks}
                        className="text-xs hover:underline cursor-pointer"
                        style={{ color: 'var(--accent-soft-text)' }}
                      >
                        {t('vault.actions.manageMarks')}
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {payload.marks.map((m) => {
                        const active = selectedItem.markIds.includes(m.id);
                        return (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => toggleItemMark(selectedItem, m.id)}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium border cursor-pointer transition-colors"
                            style={{
                              backgroundColor: active ? 'var(--accent-soft)' : 'transparent',
                              borderColor: active ? m.color : 'var(--border-subtle)',
                              color: active ? 'var(--text-primary)' : 'var(--text-muted)',
                              borderRadius: 'var(--radius-control)',
                            }}
                          >
                            <span
                              className="w-2 h-2 rounded-full"
                              style={{ backgroundColor: m.color }}
                            />
                            <span>{getMarkLabel(m).name}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Notes & Tags */}
                {selectedItem.notes && (
                  <div
                    className="p-3.5 rounded-xl border text-sm whitespace-pre-wrap"
                    style={{
                      backgroundColor: 'var(--bg-surface-subtle)',
                      borderColor: 'var(--border-subtle)',
                    }}
                  >
                    <div className="text-xs font-medium mb-1" style={{ color: 'var(--text-muted)' }}>
                      {t('vault.fields.notes')}
                    </div>
                    {selectedItem.notes}
                  </div>
                )}

                {selectedItem.tags.length > 0 && (
                  <div className="text-xs flex flex-wrap items-center gap-2" style={{ color: 'var(--text-muted)' }}>
                    <span className="font-medium">{t('nav.tags')}:</span>
                    <span>{selectedItem.tags.join(' · ')}</span>
                  </div>
                )}

                {/* Password History */}
                {selectedItem.passwordHistory.length > 0 && (
                  <div className="pt-2">
                    <button
                      type="button"
                      onClick={() => setShowHistory((v) => !v)}
                      className="inline-flex items-center gap-1.5 text-xs font-medium hover:underline cursor-pointer"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      <History className="w-3.5 h-3.5" />
                      <span>
                        {t('vault.passwordHistory')} ({selectedItem.passwordHistory.length})
                      </span>
                    </button>
                    {showHistory && (
                      <div className="mt-2 space-y-1.5">
                        {selectedItem.passwordHistory.map((h, i) => (
                          <div
                            key={i}
                            className="px-3 py-2 rounded-lg border text-xs flex items-center justify-between gap-2"
                            style={{ borderColor: 'var(--border-subtle)' }}
                          >
                            <span className="font-mono">{h.password}</span>
                            <span className="tabular-nums" style={{ color: 'var(--text-muted)' }}>
                              {formatDate(h.changedAt, true)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Footer Timestamps */}
                <div
                  className="pt-3 border-t flex flex-wrap items-center gap-3 text-xs tabular-nums"
                  style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}
                >
                  <span>
                    {t('vault.createdAt')}: {formatDate(selectedItem.createdAt, true)}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {t('vault.updatedAt')}: {formatDate(selectedItem.updatedAt, true)}
                  </span>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Permanent Delete Confirmation Modal (BR-011) */}
      {confirmTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50"
          role="dialog"
          aria-modal="true"
        >
          <div
            className="w-full max-w-md border p-6 space-y-4 shadow-xl"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
              borderRadius: 'var(--radius-card)',
            }}
          >
            <h3 className="text-base font-bold">{t('common.confirm')}</h3>
            <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
              {confirmTarget.type === 'empty_trash'
                ? t('vault.emptyTrashConfirm')
                : t('vault.deleteForeverConfirm', {
                    title: confirmTarget.item?.title || '',
                  })}
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmTarget(null)}
                className="px-4 py-2 text-xs font-medium border cursor-pointer"
                style={{
                  borderColor: 'var(--border-subtle)',
                  borderRadius: 'var(--radius-control)',
                }}
              >
                {t('common.cancel')}
              </button>
              <button
                type="button"
                onClick={() =>
                  confirmTarget.type === 'empty_trash'
                    ? emptyTrash()
                    : confirmTarget.item && deleteForever(confirmTarget.item)
                }
                className="px-4 py-2 text-xs font-semibold text-white cursor-pointer"
                style={{
                  backgroundColor: 'var(--status-danger)',
                  borderRadius: 'var(--radius-control)',
                }}
              >
                {t('vault.deleteForever')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

const DetailRow: React.FC<{
  label: string;
  value: string;
  mono?: boolean;
  onCopy: () => void;
}> = ({ label, value, mono = false, onCopy }) => (
  <div
    className="p-3.5 flex items-center justify-between gap-3"
    style={{ borderColor: 'var(--border-subtle)' }}
  >
    <div className="min-w-0 flex-1">
      <div className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
        {label}
      </div>
      <div className={`text-sm mt-0.5 break-all ${mono ? 'font-mono' : ''}`}>{value}</div>
    </div>
    <button
      type="button"
      onClick={onCopy}
      className="p-2 rounded-lg border shrink-0 cursor-pointer"
      style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
      aria-label={`Copy ${label}`}
    >
      <Copy className="w-4 h-4" />
    </button>
  </div>
);
