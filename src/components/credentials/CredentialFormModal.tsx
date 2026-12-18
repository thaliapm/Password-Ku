import React, { useEffect, useState } from 'react';
import { Dices, Eye, EyeOff, Heart, Pin, Star, X } from 'lucide-react';
import {
  CredentialExtraFields,
  CredentialItem,
  CredentialType,
} from '../../types/vault';
import { useI18n } from '../../i18n';
import { useVault } from '../../stores/VaultContext';
import { useTheme } from '../../themes/ThemeProvider';
import { generateSecret, generateUuid } from '../../security/crypto';
import { PasswordStrengthMeter } from '../common/PasswordStrengthMeter';
import { useLocalizedMarkLabel } from './MarkHelpers';

interface CredentialFormModalProps {
  open: boolean;
  editingItem: CredentialItem | null;
  onClose: () => void;
  onSaved?: (item: CredentialItem) => void;
}

const CREDENTIAL_TYPES: CredentialType[] = [
  'login',
  'card',
  'note',
  'identity',
  'api',
  'wifi',
  'license',
  'recovery',
];

export const CredentialFormModal: React.FC<CredentialFormModalProps> = ({
  open,
  editingItem,
  onClose,
  onSaved,
}) => {
  const { payload, updatePayload, pushToast } = useVault();
  const { appearance } = useTheme();
  const { t } = useI18n();
  const getMarkLabel = useLocalizedMarkLabel();

  const [type, setType] = useState<CredentialType>('login');
  const [title, setTitle] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [websiteUrl, setWebsiteUrl] = useState('');
  const [categoryId, setCategoryId] = useState<string>('');
  const [tagsText, setTagsText] = useState('');
  const [notes, setNotes] = useState('');
  const [extra, setExtra] = useState<CredentialExtraFields>({});
  const [isFavorite, setIsFavorite] = useState(false);
  const [isPinned, setIsPinned] = useState(false);
  const [markIds, setMarkIds] = useState<string[]>([]);

  useEffect(() => {
    if (!open) return;
    if (editingItem) {
      setType(editingItem.type);
      setTitle(editingItem.title);
      setUsername(editingItem.username);
      setEmail(editingItem.email);
      setPassword(editingItem.password);
      setWebsiteUrl(editingItem.websiteUrl);
      setCategoryId(editingItem.categoryId || '');
      setTagsText(editingItem.tags.join(', '));
      setNotes(editingItem.notes);
      setExtra(editingItem.extra || {});
      setIsFavorite(editingItem.isFavorite);
      setIsPinned(editingItem.isPinned);
      setMarkIds(editingItem.markIds);
    } else {
      setType('login');
      setTitle('');
      setUsername('');
      setEmail('');
      setPassword('');
      setWebsiteUrl('');
      setCategoryId(payload?.categories[0]?.id || '');
      setTagsText('');
      setNotes('');
      setExtra({});
      setIsFavorite(false);
      setIsPinned(false);
      setMarkIds([]);
    }
    setShowPass(false);
  }, [open, editingItem, payload]);

  if (!open || !payload) return null;

  const handleGenerateInline = () => {
    const { value } = generateSecret({
      mode: 'password',
      length: 24,
      uppercase: true,
      lowercase: true,
      numbers: true,
      symbols: true,
      excludeAmbiguous: false,
      wordCount: 5,
      separator: '-',
      capitalize: true,
    });
    setPassword(value);
    setShowPass(true);
  };

  const toggleMark = (id: string) => {
    setMarkIds((prev) =>
      prev.includes(id) ? prev.filter((m) => m !== id) : [...prev, id]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      pushToast('error', t('errors.ERR_REQUIRED_TITLE'));
      return;
    }

    const now = new Date().toISOString();
    const tags = tagsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const maxPinOrder = payload.credentials.reduce(
      (max, c) => (c.pinOrder && c.pinOrder > max ? c.pinOrder : max),
      0
    );

    let savedItem: CredentialItem;
    if (editingItem) {
      const passwordChanged =
        editingItem.password && editingItem.password !== password;
      const nextHistory = passwordChanged
        ? [
            { password: editingItem.password, changedAt: now },
            ...editingItem.passwordHistory.slice(0, 9),
          ]
        : editingItem.passwordHistory;

      savedItem = {
        ...editingItem,
        type,
        title: title.trim(),
        username: username.trim(),
        email: email.trim(),
        password,
        websiteUrl: websiteUrl.trim(),
        notes,
        categoryId: categoryId || null,
        tags,
        extra,
        isFavorite,
        favoritedAt: isFavorite ? editingItem.favoritedAt ?? now : null,
        isPinned,
        pinnedAt: isPinned ? editingItem.pinnedAt ?? now : null,
        pinOrder: isPinned ? editingItem.pinOrder ?? maxPinOrder + 1 : null,
        markIds,
        organizationUpdatedAt: now,
        passwordHistory: nextHistory,
        updatedAt: now,
      };

      await updatePayload((prev) => ({
        ...prev,
        credentials: prev.credentials.map((c) =>
          c.id === editingItem.id ? savedItem : c
        ),
      }));
    } else {
      savedItem = {
        id: generateUuid(),
        type,
        title: title.trim(),
        username: username.trim(),
        email: email.trim(),
        password,
        websiteUrl: websiteUrl.trim(),
        notes,
        categoryId: categoryId || null,
        tags,
        extra,
        isFavorite,
        favoritedAt: isFavorite ? now : null,
        isPinned,
        pinnedAt: isPinned ? now : null,
        pinOrder: isPinned ? maxPinOrder + 1 : null,
        markIds,
        organizationUpdatedAt: now,
        passwordHistory: [],
        createdAt: now,
        updatedAt: now,
        deletedAt: null,
      };

      await updatePayload((prev) => ({
        ...prev,
        credentials: [savedItem, ...prev.credentials],
      }));
    }

    pushToast('success', t('common.success'));
    onSaved?.(savedItem);
    onClose();
  };

  const inputStyle = {
    backgroundColor: 'var(--bg-input)',
    borderColor: 'var(--border-subtle)',
    borderRadius: 'var(--radius-control)',
    color: 'var(--text-primary)',
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
    >
      <div
        className="w-full max-w-2xl max-h-[90vh] flex flex-col border shadow-xl"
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
          <h2 className="text-lg font-bold">
            {editingItem ? t('vault.editPassword') : t('vault.addPassword')}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg hover:opacity-75 cursor-pointer"
            aria-label={t('common.close')}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-4">
          {/* Entry Type & Quick Org Toggles */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex-1 min-w-[200px]">
              <label className="block text-xs font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
                {t('vault.typeLabel')}
              </label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as CredentialType)}
                className="w-full px-3 py-2 text-sm border"
                style={inputStyle}
              >
                {CREDENTIAL_TYPES.map((ct) => (
                  <option key={ct} value={ct}>
                    {t(`vault.types.${ct}`)}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2 pt-5">
              <button
                type="button"
                onClick={() => setIsFavorite((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border cursor-pointer"
                style={{
                  backgroundColor: isFavorite ? 'var(--accent-soft)' : 'var(--bg-input)',
                  borderColor: isFavorite ? 'var(--accent-primary)' : 'var(--border-subtle)',
                  color: isFavorite ? 'var(--accent-soft-text)' : 'var(--text-secondary)',
                  borderRadius: 'var(--radius-control)',
                }}
              >
                {appearance.style === 'feminine' ? (
                  <Heart className={`w-3.5 h-3.5 ${isFavorite ? 'fill-current' : ''}`} />
                ) : (
                  <Star className={`w-3.5 h-3.5 ${isFavorite ? 'fill-current' : ''}`} />
                )}
                <span>{t('nav.favorites')}</span>
              </button>

              <button
                type="button"
                onClick={() => setIsPinned((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border cursor-pointer"
                style={{
                  backgroundColor: isPinned ? 'var(--accent-soft)' : 'var(--bg-input)',
                  borderColor: isPinned ? 'var(--accent-primary)' : 'var(--border-subtle)',
                  color: isPinned ? 'var(--accent-soft-text)' : 'var(--text-secondary)',
                  borderRadius: 'var(--radius-control)',
                }}
              >
                <Pin className={`w-3.5 h-3.5 ${isPinned ? 'fill-current' : ''}`} />
                <span>{t('vault.actions.pin')}</span>
              </button>
            </div>
          </div>

          {/* Title */}
          <div>
            <label className="block text-xs font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
              {t('vault.fields.title')} *
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={t('vault.fields.titlePlaceholder')}
              className="w-full px-3.5 py-2 text-sm border"
              style={inputStyle}
            />
          </div>

          {/* Type-specific Fields */}
          {type === 'login' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
                  {t('vault.fields.username')}
                </label>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full px-3 py-2 text-sm border"
                  style={inputStyle}
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
                  {t('vault.fields.email')}
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3 py-2 text-sm border"
                  style={inputStyle}
                />
              </div>
            </div>
          )}

          {type === 'card' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium mb-1">{t('vault.fields.cardholderName')}</label>
                <input
                  type="text"
                  value={extra.cardholderName || ''}
                  onChange={(e) => setExtra((p) => ({ ...p, cardholderName: e.target.value }))}
                  className="w-full px-3 py-2 text-sm border"
                  style={inputStyle}
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">{t('vault.fields.cardNumber')}</label>
                <input
                  type="text"
                  value={extra.cardNumber || ''}
                  onChange={(e) => setExtra((p) => ({ ...p, cardNumber: e.target.value }))}
                  className="w-full px-3 py-2 text-sm font-mono border"
                  style={inputStyle}
                />
              </div>
              <div className="grid grid-cols-3 gap-2 sm:col-span-2">
                <div>
                  <label className="block text-xs font-medium mb-1">{t('vault.fields.expiryMonth')}</label>
                  <input
                    type="text"
                    maxLength={2}
                    placeholder="MM"
                    value={extra.expiryMonth || ''}
                    onChange={(e) => setExtra((p) => ({ ...p, expiryMonth: e.target.value }))}
                    className="w-full px-3 py-2 text-sm font-mono border"
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">{t('vault.fields.expiryYear')}</label>
                  <input
                    type="text"
                    maxLength={2}
                    placeholder="YY"
                    value={extra.expiryYear || ''}
                    onChange={(e) => setExtra((p) => ({ ...p, expiryYear: e.target.value }))}
                    className="w-full px-3 py-2 text-sm font-mono border"
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">{t('vault.fields.cvv')}</label>
                  <input
                    type="password"
                    maxLength={4}
                    value={extra.cvv || ''}
                    onChange={(e) => setExtra((p) => ({ ...p, cvv: e.target.value }))}
                    className="w-full px-3 py-2 text-sm font-mono border"
                    style={inputStyle}
                  />
                </div>
              </div>
            </div>
          )}

          {type === 'identity' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium mb-1">{t('vault.fields.fullName')}</label>
                <input
                  type="text"
                  value={extra.fullName || ''}
                  onChange={(e) => setExtra((p) => ({ ...p, fullName: e.target.value }))}
                  className="w-full px-3 py-2 text-sm border"
                  style={inputStyle}
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">{t('vault.fields.idNumber')}</label>
                <input
                  type="text"
                  value={extra.idNumber || ''}
                  onChange={(e) => setExtra((p) => ({ ...p, idNumber: e.target.value }))}
                  className="w-full px-3 py-2 text-sm font-mono border"
                  style={inputStyle}
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">{t('vault.fields.phone')}</label>
                <input
                  type="text"
                  value={extra.phone || ''}
                  onChange={(e) => setExtra((p) => ({ ...p, phone: e.target.value }))}
                  className="w-full px-3 py-2 text-sm border"
                  style={inputStyle}
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">{t('vault.fields.address')}</label>
                <input
                  type="text"
                  value={extra.address || ''}
                  onChange={(e) => setExtra((p) => ({ ...p, address: e.target.value }))}
                  className="w-full px-3 py-2 text-sm border"
                  style={inputStyle}
                />
              </div>
            </div>
          )}

          {type === 'api' && (
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium mb-1">{t('vault.fields.apiKey')}</label>
                <input
                  type="text"
                  value={extra.apiKey || ''}
                  onChange={(e) => setExtra((p) => ({ ...p, apiKey: e.target.value }))}
                  className="w-full px-3 py-2 text-sm font-mono border"
                  style={inputStyle}
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">{t('vault.fields.apiSecret')}</label>
                <input
                  type="password"
                  value={extra.apiSecret || ''}
                  onChange={(e) => setExtra((p) => ({ ...p, apiSecret: e.target.value }))}
                  className="w-full px-3 py-2 text-sm font-mono border"
                  style={inputStyle}
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">{t('vault.fields.endpoint')}</label>
                <input
                  type="url"
                  value={extra.endpoint || ''}
                  onChange={(e) => setExtra((p) => ({ ...p, endpoint: e.target.value }))}
                  className="w-full px-3 py-2 text-sm border"
                  style={inputStyle}
                />
              </div>
            </div>
          )}

          {type === 'wifi' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium mb-1">{t('vault.fields.ssid')}</label>
                <input
                  type="text"
                  value={extra.ssid || ''}
                  onChange={(e) => setExtra((p) => ({ ...p, ssid: e.target.value }))}
                  className="w-full px-3 py-2 text-sm border"
                  style={inputStyle}
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">{t('vault.fields.securityType')}</label>
                <input
                  type="text"
                  placeholder="WPA3"
                  value={extra.securityType || ''}
                  onChange={(e) => setExtra((p) => ({ ...p, securityType: e.target.value }))}
                  className="w-full px-3 py-2 text-sm border"
                  style={inputStyle}
                />
              </div>
            </div>
          )}

          {type === 'license' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium mb-1">{t('vault.fields.licenseKey')}</label>
                <input
                  type="text"
                  value={extra.licenseKey || ''}
                  onChange={(e) => setExtra((p) => ({ ...p, licenseKey: e.target.value }))}
                  className="w-full px-3 py-2 text-sm font-mono border"
                  style={inputStyle}
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">{t('vault.fields.licensedTo')}</label>
                <input
                  type="text"
                  value={extra.licensedTo || ''}
                  onChange={(e) => setExtra((p) => ({ ...p, licensedTo: e.target.value }))}
                  className="w-full px-3 py-2 text-sm border"
                  style={inputStyle}
                />
              </div>
            </div>
          )}

          {type === 'recovery' && (
            <div>
              <label className="block text-xs font-medium mb-1">{t('vault.fields.recoveryCodes')}</label>
              <textarea
                rows={4}
                value={extra.recoveryCodes || ''}
                onChange={(e) => setExtra((p) => ({ ...p, recoveryCodes: e.target.value }))}
                className="w-full px-3 py-2 text-xs font-mono border"
                style={inputStyle}
              />
            </div>
          )}

          {/* Password field for login & wifi */}
          {(type === 'login' || type === 'wifi') && (
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                  {t('vault.fields.password')}
                </label>
                <button
                  type="button"
                  onClick={handleGenerateInline}
                  className="inline-flex items-center gap-1 text-xs font-medium hover:underline cursor-pointer"
                  style={{ color: 'var(--accent-soft-text)' }}
                >
                  <Dices className="w-3.5 h-3.5" />
                  <span>{t('vault.actions.generateInline')}</span>
                </button>
              </div>
              <div className="relative">
                <input
                  type={showPass ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-3.5 py-2 pr-10 text-sm font-mono border"
                  style={inputStyle}
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer"
                  style={{ color: 'var(--text-muted)' }}
                >
                  {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {password && <PasswordStrengthMeter password={password} />}
            </div>
          )}

          {/* Website, Category & Tags */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {type === 'login' && (
              <div>
                <label className="block text-xs font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
                  {t('vault.fields.website')}
                </label>
                <input
                  type="text"
                  placeholder="https://example.com"
                  value={websiteUrl}
                  onChange={(e) => setWebsiteUrl(e.target.value)}
                  className="w-full px-3 py-2 text-sm border"
                  style={inputStyle}
                />
              </div>
            )}
            <div>
              <label className="block text-xs font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
                {t('vault.fields.category')}
              </label>
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="w-full px-3 py-2 text-sm border"
                style={inputStyle}
              >
                <option value="">{t('common.none')}</option>
                {payload.categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>
            <div className={type === 'login' ? 'sm:col-span-2' : ''}>
              <label className="block text-xs font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
                {t('vault.fields.tags')}
              </label>
              <input
                type="text"
                value={tagsText}
                onChange={(e) => setTagsText(e.target.value)}
                placeholder="email, finance, 2fa"
                className="w-full px-3 py-2 text-sm border"
                style={inputStyle}
              />
            </div>
          </div>

          {/* Marks Selector (Multiple Marks allowed per BR-054) */}
          <div>
            <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--text-secondary)' }}>
              {t('marks.selectMarks')}
            </label>
            <div className="flex flex-wrap gap-2">
              {payload.marks.map((m) => {
                const active = markIds.includes(m.id);
                const { name } = getMarkLabel(m);
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => toggleMark(m.id)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium border transition-colors cursor-pointer"
                    style={{
                      backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg-input)',
                      borderColor: active ? m.color : 'var(--border-subtle)',
                      color: 'var(--text-primary)',
                      borderRadius: 'var(--radius-control)',
                    }}
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: m.color }}
                    />
                    <span>{name}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Notes */}
          <div>
            <label className="block text-xs font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
              {t('vault.fields.notes')}
            </label>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-3.5 py-2 text-sm border"
              style={inputStyle}
            />
          </div>

          <div
            className="pt-3 border-t flex items-center justify-end gap-2.5"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 text-xs font-medium border cursor-pointer"
              style={{
                borderColor: 'var(--border-subtle)',
                borderRadius: 'var(--radius-control)',
              }}
            >
              {t('common.cancel')}
            </button>
            <button
              type="submit"
              className="px-5 py-2.5 text-xs font-semibold cursor-pointer"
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
      </div>
    </div>
  );
};
