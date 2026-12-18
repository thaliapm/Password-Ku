import React, { useState } from 'react';
import { Folder, Plus, Tag, Trash2 } from 'lucide-react';
import { useI18n } from '../../i18n';
import { useVault } from '../../stores/VaultContext';
import { generateUuid } from '../../security/crypto';

interface CategoriesTagsPageProps {
  mode: 'categories' | 'tags';
  onSelectCategory: (categoryId: string) => void;
  onSelectTag: (tag: string) => void;
}

export const CategoriesTagsPage: React.FC<CategoriesTagsPageProps> = ({
  mode,
  onSelectCategory,
  onSelectTag,
}) => {
  const { payload, updatePayload, pushToast } = useVault();
  const { t } = useI18n();
  const [newName, setNewName] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; name: string } | null>(null);

  if (!payload) return null;

  const activeItems = payload.credentials.filter((c) => !c.deletedAt);

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    await updatePayload((prev) => ({
      ...prev,
      categories: [
        ...prev.categories,
        {
          id: `cat-${generateUuid()}`,
          name: newName.trim(),
          isSystem: false,
          createdAt: new Date().toISOString(),
        },
      ],
    }));
    setNewName('');
    pushToast('success', t('common.success'));
  };

  const confirmDeleteCategory = async () => {
    if (!deleteTarget) return;
    await updatePayload((prev) => ({
      ...prev,
      categories: prev.categories.filter((c) => c.id !== deleteTarget.id),
      credentials: prev.credentials.map((item) =>
        item.categoryId === deleteTarget.id ? { ...item, categoryId: null } : item
      ),
    }));
    setDeleteTarget(null);
    pushToast('success', t('common.success'));
  };

  const tagCounts = new Map<string, number>();
  for (const item of activeItems) {
    for (const tag of item.tags) {
      tagCounts.set(tag, (tagCounts.get(tag) || 0) + 1);
    }
  }
  const sortedTags = Array.from(tagCounts.entries()).sort((a, b) => b[1] - a[1]);

  return (
    <div className="space-y-6">
      {mode === 'categories' ? (
        <>
          <form onSubmit={handleAddCategory} className="flex flex-wrap gap-2.5">
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder={t('categories.categoryPlaceholder')}
              className="flex-1 min-w-[220px] px-3.5 py-2 text-sm border"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
                borderRadius: 'var(--radius-control)',
              }}
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold cursor-pointer"
              style={{
                backgroundColor: 'var(--accent-primary)',
                color: 'var(--accent-primary-text)',
                borderRadius: 'var(--radius-control)',
              }}
            >
              <Plus className="w-4 h-4" />
              <span>{t('categories.addCategory')}</span>
            </button>
          </form>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {payload.categories.map((cat) => {
              const count = activeItems.filter((c) => c.categoryId === cat.id).length;
              return (
                <div
                  key={cat.id}
                  className="border p-4 flex items-center justify-between gap-3"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-subtle)',
                    borderRadius: 'var(--radius-card)',
                  }}
                >
                  <button
                    type="button"
                    onClick={() => onSelectCategory(cat.id)}
                    className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer"
                  >
                    <div
                      className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                      style={{
                        backgroundColor: 'var(--accent-soft)',
                        color: 'var(--accent-soft-text)',
                      }}
                    >
                      <Folder className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold truncate">{cat.name}</div>
                      <div className="text-xs tabular-nums" style={{ color: 'var(--text-muted)' }}>
                        {t('common.itemsCount', { count })}
                      </div>
                    </div>
                  </button>
                  {!cat.isSystem && (
                    <button
                      type="button"
                      onClick={() => setDeleteTarget({ id: cat.id, name: cat.name })}
                      className="p-2 rounded-lg hover:opacity-75 cursor-pointer shrink-0"
                      style={{ color: 'var(--status-danger)' }}
                      aria-label={t('common.delete')}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </>
      ) : (
        <div
          className="border p-6 space-y-4"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-subtle)',
            borderRadius: 'var(--radius-card)',
          }}
        >
          <h3 className="text-base font-semibold">{t('categories.tagsOverview')}</h3>
          {sortedTags.length === 0 ? (
            <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
              {t('categories.noTags')}
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {sortedTags.map(([tag, count]) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => onSelectTag(tag)}
                  className="p-3.5 border rounded-xl flex items-center justify-between gap-3 text-left cursor-pointer hover:opacity-85"
                  style={{
                    backgroundColor: 'var(--bg-surface-subtle)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  <span className="inline-flex items-center gap-2 text-sm font-medium truncate">
                    <Tag className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent-primary)' }} />
                    <span className="truncate">{tag}</span>
                  </span>
                  <span className="text-xs font-mono tabular-nums" style={{ color: 'var(--text-muted)' }}>
                    {count}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50" role="dialog" aria-modal="true">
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
              {t('categories.deleteCategoryConfirm', { name: deleteTarget.name })}
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 text-xs font-medium border cursor-pointer"
                style={{ borderColor: 'var(--border-subtle)', borderRadius: 'var(--radius-control)' }}
              >
                {t('common.cancel')}
              </button>
              <button
                type="button"
                onClick={confirmDeleteCategory}
                className="px-4 py-2 text-xs font-semibold text-white cursor-pointer"
                style={{ backgroundColor: 'var(--status-danger)', borderRadius: 'var(--radius-control)' }}
              >
                {t('common.delete')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
