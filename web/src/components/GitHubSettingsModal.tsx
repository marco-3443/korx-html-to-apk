import { useState } from 'react';
import { KeyRound, X } from 'lucide-react';
import { GitHubConfig } from '../types';

interface GitHubSettingsModalProps {
  open: boolean;
  config: GitHubConfig;
  onSave: (cfg: GitHubConfig) => void;
  onClose: () => void;
}

export function GitHubSettingsModal({ open, config, onSave, onClose }: GitHubSettingsModalProps) {
  const [draft, setDraft] = useState<GitHubConfig>(config);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl border border-obsidian-700 bg-obsidian-900 p-6 shadow-2xl">
        <div className="mb-4 flex items-center justify-between border-b border-obsidian-800 pb-3">
          <div className="flex items-center gap-2 text-sm font-bold text-white">
            <KeyRound className="h-4 w-4 text-sky-400" />
            <span>إعدادات الربط مع GitHub Actions</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-obsidian-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-3.5">
          <div>
            <label className="mb-1 block text-xs font-bold text-slate-300">GitHub Personal Access Token</label>
            <input
              type="password"
              dir="ltr"
              value={draft.token}
              onChange={(e) => setDraft({ ...draft, token: e.target.value })}
              placeholder="ghp_xxxxxxxxxxxxxxxxxxxx"
              className="w-full rounded-xl border border-obsidian-700 bg-obsidian-950 px-3.5 py-2.5 font-mono text-xs text-white focus:border-sky-500 focus:outline-none"
            />
            <p className="mt-1 text-[11px] text-slate-400">
              يُحفظ محلياً في المتصفح فقط، ويحتاج صلاحية <code className="text-sky-400">workflow</code> و{' '}
              <code className="text-sky-400">repo</code>.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-300">اسم المالك (Owner)</label>
              <input
                type="text"
                dir="ltr"
                value={draft.owner}
                onChange={(e) => setDraft({ ...draft, owner: e.target.value })}
                placeholder="username"
                className="w-full rounded-xl border border-obsidian-700 bg-obsidian-950 px-3 py-2 font-mono text-xs text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-300">اسم المستودع (Repo)</label>
              <input
                type="text"
                dir="ltr"
                value={draft.repo}
                onChange={(e) => setDraft({ ...draft, repo: e.target.value })}
                placeholder="web2apk-repo"
                className="w-full rounded-xl border border-obsidian-700 bg-obsidian-950 px-3 py-2 font-mono text-xs text-white"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-slate-300">الفرع (Branch)</label>
            <input
              type="text"
              dir="ltr"
              value={draft.branch}
              onChange={(e) => setDraft({ ...draft, branch: e.target.value })}
              placeholder="main"
              className="w-full rounded-xl border border-obsidian-700 bg-obsidian-950 px-3 py-2 font-mono text-xs text-white"
            />
          </div>
        </div>

        <div className="mt-6 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-obsidian-700 px-4 py-2 text-xs font-bold text-slate-300 hover:bg-obsidian-800"
          >
            إلغاء
          </button>
          <button
            type="button"
            onClick={() => {
              onSave(draft);
              onClose();
            }}
            className="rounded-xl bg-sky-500 px-5 py-2 text-xs font-bold text-slate-950 hover:bg-sky-400"
          >
            حفظ الإعدادات
          </button>
        </div>
      </div>
    </div>
  );
}
