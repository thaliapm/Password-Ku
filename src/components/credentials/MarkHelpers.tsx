import React, { useState } from 'react';
import {
  AlertCircle,
  Archive,
  Bookmark,
  Briefcase,
  Check,
  CheckCircle2,
  Clock,
  Edit2,
  Flag,
  Heart,
  Plus,
  RefreshCw,
  Shield,
  Star,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import { MarkDefinition, MarkIconName } from '../../types/vault';
import { useI18n } from '../../i18n';
import { useVault } from '../../stores/VaultContext';
import { generateUuid } from '../../security/crypto';

export const MARK_ICON_OPTIONS: MarkIconName[] = [
  'flag',
  'alert',
  'clock',
  'refresh',
  'check',
  'briefcase',
  'heart',
  'archive',
  'star',
  'shield',
  'bookmark',
  'tag',
];

export const MARK_COLOR_OPTIONS = [
  '#DB2777',
  '#BE527D',
  '#9333EA',
  '#2563EB',
  '#0D9488',
  '#16A34A',
  '#D97706',
  '#EA580C',
  '#DC2626',
  '#64748B',
];

export const MarkIcon: React.FC<{ icon: MarkIconName; className?: string; style?: React.CSSProperties }> = ({
  icon,
  className = 'w-3.5 h-3.5',
  style,
}) => {
  switch (icon) {
    case 'alert':
      return <AlertCircle className={className} style={style} />;
    case 'clock':
      return <Clock className={className} style={style} />;
    case 'refresh':
      return <RefreshCw className={className} style={style} />;
    case 'check':
      return <CheckCircle2 className={className} style={style} />;
    case 'briefcase':
      return <Briefcase className={className} style={style} />;
    case 'heart':
      return <Heart className={className} style={style} />;
    case 'archive':
      return <Archive className={className} style={style} />;
    case 'star':
      return <Star className={className} style={style} />;
    case 'shield':
      return <Shield className={className} style={style} />;
    case 'bookmark':
      return <Bookmark className={className} style={style} />;
    case 'tag':
      return <Tag className={className} style={style} />;
    default:
      return <Flag className={className} style={style} />;
  }
};

export function useLocalizedMarkLabel() {
  const { t } = useI18n();
  return (mark: MarkDefinition) => {
    if (mark.isSystem && mark.presetKey) {
      const translated = t(`marks.presets.${mark.presetKey}.name`);
      if (translated && !translated.startsWith('marks.presets.')) {
        return {
          name: translated,
          description: t(`marks.presets.${mark.presetKey}.desc`),
        };
      }
    }
    return { name: mark.name, description: mark.description };
  };
}

export const MarkInlineTag: React.FC<{ mark: MarkDefinition }> = ({ mark }) => {
  const getLabel = useLocalizedMarkLabel();
  const { name } = getLabel(mark);

  return (
    <span
      className="inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap"
      style={{ color: 'var(--text-secondary)' }}
    >
      <span
        className="w-2 h-2 rounded-full shrink-0"
        style={{ backgroundColor: mark.color }}
        aria-hidden="true"
      />
      <span>{name}</span>
    </span>
  );
};

interface ManageMarksModalProps {
  open: boolean;
  onClose: () => void;
}

export const ManageMarksModal: React.FC<ManageMarksModalProps> = ({ open, onClose }) => {
  const { payload, updatePayload, pushToast } = useVault();
  const { t } = useI18n();
  const getLabel = useLocalizedMarkLabel();

  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [color, setColor] = useState(MARK_COLOR_OPTIONS[0]);
  const [icon, setIcon] = useState<MarkIconName>('flag');
  const [description, setDescription] = useState('');

  if (!open || !payload) return null;

  const startNew = () => {
    setEditingId('NEW');
    setName('');
    setColor(MARK_COLOR_OPTIONS[0]);
    setIcon('flag');
    setDescription('');
  };

  const startEdit = (m: MarkDefinition) => {
    const loc = getLabel(m);
    setEditingId(m.id);
    setName(m.isSystem ? loc.name : m.name);
    setColor(m.color);
    setIcon(m.icon);
    setDescription(m.isSystem ? loc.description : m.description);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      pushToast('error', t('errors.ERR_REQUIRED_NAME'));
      return;
    }
    const now = new Date().toISOString();
    if (editingId === 'NEW') {
      const newMark: MarkDefinition = {
        id: `mark-custom-${generateUuid()}`,
        presetKey: null,
        name: name.trim(),
        color,
        icon,
        description: description.trim(),
        isSystem: false,
        createdAt: now,
        updatedAt: now,
      };
      await updatePayload((prev) => ({
        ...prev,
        marks: [...prev.marks, newMark],
      }));
    } else if (editingId) {
      await updatePayload((prev) => ({
        ...prev,
        marks: prev.marks.map((m) =>
          m.id === editingId
            ? {
                ...m,
                name: name.trim(),
                color,
                icon,
                description: description.trim(),
                presetKey: null,
                isSystem: false,
                updatedAt: now,
              }
            : m
        ),
      }));
    }
    setEditingId(null);
    pushToast('success', t('common.success'));
  };

  const handleDelete = async (m: MarkDefinition) => {
    const loc = getLabel(m);
    await updatePayload((prev) => ({
      ...prev,
      marks: prev.marks.filter((item) => item.id !== m.id),
      credentials: prev.credentials.map((c) => ({
        ...c,
        markIds: c.markIds.filter((id) => id !== m.id),
      })),
    }));
    pushToast('success', `${t('marks.deleteMark')}: ${loc.name}`);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
    >
      <div
        className="w-full max-w-2xl max-h-[85vh] flex flex-col border shadow-xl"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
          borderRadius: 'var(--radius-card)',
        }}
      >
        <div
          className="px-6 py-4 border-b flex items-center justify-between"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div>
            <h2 className="text-lg font-bold">{t('vault.actions.manageMarks')}</h2>
            <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
              {t('marks.manualDisclaimer')}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg hover:opacity-75 cursor-pointer"
            aria-label={t('common.close')}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {editingId ? (
            <form onSubmit={handleSave} className="space-y-4">
              <h3 className="text-sm font-semibold">
                {editingId === 'NEW' ? t('marks.createMark') : t('marks.editMark')}
              </h3>
              <div>
                <label className="block text-xs font-medium mb-1">{t('marks.markName')}</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  className="w-full px-3 py-2 text-sm border"
                  style={{
                    backgroundColor: 'var(--bg-input)',
                    borderColor: 'var(--border-subtle)',
                    borderRadius: 'var(--radius-control)',
                  }}
                />
              </div>

              <div>
                <label className="block text-xs font-medium mb-1.5">{t('marks.markColor')}</label>
                <div className="flex flex-wrap gap-2">
                  {MARK_COLOR_OPTIONS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setColor(c)}
                      className="w-7 h-7 rounded-full flex items-center justify-center cursor-pointer transition-transform"
                      style={{
                        backgroundColor: c,
                        outline: color === c ? '2px solid var(--text-primary)' : 'none',
                        outlineOffset: '2px',
                      }}
                    >
                      {color === c && <Check className="w-3.5 h-3.5 text-white" />}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium mb-1.5">{t('marks.markIcon')}</label>
                <div className="flex flex-wrap gap-2">
                  {MARK_ICON_OPTIONS.map((ic) => (
                    <button
                      key={ic}
                      type="button"
                      onClick={() => setIcon(ic)}
                      className="p-2 border rounded-lg cursor-pointer"
                      style={{
                        backgroundColor: icon === ic ? 'var(--accent-soft)' : 'var(--bg-input)',
                        borderColor: icon === ic ? 'var(--accent-primary)' : 'var(--border-subtle)',
                        color: icon === ic ? 'var(--accent-soft-text)' : 'var(--text-secondary)',
                      }}
                    >
                      <MarkIcon icon={ic} className="w-4 h-4" />
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium mb-1">{t('marks.markDescription')}</label>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-3 py-2 text-sm border"
                  style={{
                    backgroundColor: 'var(--bg-input)',
                    borderColor: 'var(--border-subtle)',
                    borderRadius: 'var(--radius-control)',
                  }}
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingId(null)}
                  className="px-4 py-2 text-xs font-medium border cursor-pointer"
                  style={{
                    borderColor: 'var(--border-subtle)',
                    borderRadius: 'var(--radius-control)',
                  }}
                >
                  {t('common.cancel')}
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold cursor-pointer"
                  style={{
                    backgroundColor: 'var(--accent-primary)',
                    color: 'var(--accent-primary-text)',
                    borderRadius: 'var(--radius-control)',
                  }}
                >
                  {t('common.save')}
                </button>
              </div>
            </form>
          ) : (
            <>
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={startNew}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold cursor-pointer"
                  style={{
                    backgroundColor: 'var(--accent-primary)',
                    color: 'var(--accent-primary-text)',
                    borderRadius: 'var(--radius-control)',
                  }}
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{t('marks.createMark')}</span>
                </button>
              </div>

              <div className="divide-y border rounded-xl overflow-hidden" style={{ borderColor: 'var(--border-subtle)' }}>
                {payload.marks.map((m) => {
                  const loc = getLabel(m);
                  const count = payload.credentials.filter(
                    (c) => !c.deletedAt && c.markIds.includes(m.id)
                  ).length;
                  return (
                    <div
                      key={m.id}
                      className="px-4 py-3 flex items-center justify-between gap-3"
                      style={{ borderColor: 'var(--border-subtle)' }}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 text-white"
                          style={{ backgroundColor: m.color }}
                        >
                          <MarkIcon icon={m.icon} className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-semibold truncate">{loc.name}</div>
                          <div className="text-xs truncate" style={{ color: 'var(--text-muted)' }}>
                            {m.isSystem ? t('marks.systemBadge') : t('marks.customBadge')} ·{' '}
                            {t('marks.assignedCount', { count })}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => startEdit(m)}
                          className="p-2 rounded-lg hover:opacity-75 cursor-pointer"
                          style={{ color: 'var(--text-secondary)' }}
                          title={t('marks.editMark')}
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        {!m.isSystem && (
                          <button
                            type="button"
                            onClick={() => handleDelete(m)}
                            className="p-2 rounded-lg hover:opacity-75 cursor-pointer"
                            style={{ color: 'var(--status-danger)' }}
                            title={t('marks.deleteMark')}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
