import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Loader2, X } from 'lucide-react';
import type { AppSettings } from '../../../shared/types';

/**
 * 功能现场用的「设置弹窗」：加载当前设置 → 局部修改 → 自动保存。
 * 关闭时如果有尚未落盘的修改，会先保存再关闭；不再要求用户每次点保存。
 */
export function SettingsDialog({
  title,
  description,
  onClose,
  children
}: {
  title: string;
  description?: string;
  onClose: () => void;
  children: (
    draft: AppSettings,
    patch: (updater: (draft: AppSettings) => AppSettings) => void
  ) => ReactNode;
}) {
  const [draft, setDraft] = useState<AppSettings | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const draftRef = useRef<AppSettings | null>(null);
  const savedJsonRef = useRef('');
  const saveBlockedRef = useRef(false);
  const saveRef = useRef<(snapshot: AppSettings | null) => Promise<boolean>>(async () => false);

  useEffect(() => {
    draftRef.current = draft;
    saveBlockedRef.current = false;
  }, [draft]);

  useEffect(() => {
    let alive = true;
    void window.bsub.getSettings().then((response) => {
      if (!alive) return;
      if (response.ok) {
        setDraft(response.data.settings);
        savedJsonRef.current = JSON.stringify(response.data.settings);
      } else {
        setError(response.error);
      }
    });
    return () => {
      alive = false;
    };
  }, []);

  const save = async (snapshot: AppSettings | null): Promise<boolean> => {
    if (!snapshot) return false;
    saveBlockedRef.current = false;
    setBusy(true);
    setError('');
    try {
      const response = await window.bsub.saveSettings(snapshot);
      if (!response.ok) {
        saveBlockedRef.current = true;
        setError(response.error);
        return false;
      }
      savedJsonRef.current = JSON.stringify(response.data.settings);
      return true;
    } finally {
      setBusy(false);
    }
  };
  saveRef.current = save;

  useEffect(() => {
    if (!draft || busy || saveBlockedRef.current) return;
    if (JSON.stringify(draft) === savedJsonRef.current) return;
    const timer = window.setTimeout(() => void saveRef.current(draft), 600);
    return () => window.clearTimeout(timer);
  }, [draft, busy]);

  const finish = async () => {
    const current = draftRef.current;
    if (current && JSON.stringify(current) !== savedJsonRef.current) {
      const ok = await saveRef.current(current);
      if (!ok) return;
    }
    onClose();
  };

  return (
    <div className="confirm-backdrop" onClick={() => void finish()}>
      <div
        className="confirm-card settings-dialog"
        role="dialog"
        aria-label={title}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="hub-head">
          <div className="hub-title-row">
            <strong>{title}</strong>
          </div>
          <button className="icon-btn" title="完成" disabled={busy} onClick={() => void finish()}>
            <X size={14} />
          </button>
        </div>
        {description && <div className="settings-hint">{description}（修改会自动保存）</div>}
        {error && <div className="settings-hint">{error}</div>}
        {!draft && (
          <div className="status-line">
            <Loader2 size={13} className="spin" /> 读取设置…
          </div>
        )}
        <div className="settings-dialog-body">
          {draft && children(draft, (updater) => setDraft((current) => (current ? updater(current) : current)))}
        </div>
        <div className="confirm-actions settings-dialog-actions">
          <span className="settings-hint">{busy ? '保存中…' : '修改会自动保存'}</span>
          <button className="mini-btn primary" disabled={!draft || busy} onClick={() => void finish()}>
            {busy ? '保存中…' : '完成'}
          </button>
        </div>
      </div>
    </div>
  );
}
