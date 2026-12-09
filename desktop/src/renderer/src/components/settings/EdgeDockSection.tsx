import type { AppSettings } from '../../../../shared/types';
import { SettingsSection } from './SettingsSection';

interface Props {
  value: AppSettings['general'];
  onChange: (patch: Partial<AppSettings['general']>) => void;
}

/** 贴边图标：一个常驻桌面的小交互层，不是一个开关。 */
export function EdgeDockSection({ value, onChange }: Props) {
  const enabled = value.edgeDock !== false && value.edgeDockIconVisible !== false;
  return (
    <>
      <SettingsSection title="贴边图标" defaultOpen>
        <div className="settings-group-desc">
          桌面边缘常驻的小图标：单击显示/隐藏主窗口，双击打开随身窗口，右键有更多操作。
        </div>
        <label className="settings-check">
          <input
            type="checkbox"
            checked={enabled}
            onChange={(event) =>
              onChange({
                edgeDock: event.target.checked,
                edgeDockIconVisible: event.target.checked
              })
            }
          />
          启用贴边图标
        </label>
        <div className="settings-hint">
          关闭后会同时停用贴边功能和隐藏图标；右键菜单里的「隐藏贴边图标」也会关闭这里。
        </div>
        <label className="settings-range">
          <span>闲置透明度</span>
          <input
            type="range"
            min={30}
            max={100}
            step={5}
            value={Math.round((value.edgeDockIconOpacity ?? 0.55) * 100)}
            onChange={(event) =>
              onChange({ edgeDockIconOpacity: Number(event.target.value) / 100 })
            }
          />
          <span>{Math.round((value.edgeDockIconOpacity ?? 0.55) * 100)}%</span>
        </label>
        <label className="settings-check">
          <input
            type="checkbox"
            checked={value.edgeDockIconPeek !== false}
            onChange={(event) => onChange({ edgeDockIconPeek: event.target.checked })}
          />
          停在屏幕边缘时半隐藏图标
        </label>
        <label className="settings-check">
          <input
            type="checkbox"
            checked={value.edgeDockDoubleClick !== false}
            onChange={(event) => onChange({ edgeDockDoubleClick: event.target.checked })}
          />
          双击图标打开随身窗口
        </label>
        <div className="settings-hint">
          关闭双击打开后，双击和单击都只显示/隐藏主窗口；拖拽图标可换位置，位置会自动记住。
        </div>
      </SettingsSection>

      <SettingsSection title="随身窗口" defaultOpen>
        <div className="settings-group-desc">
          贴边图标双击或按 Ctrl+Alt+C 打开；窗口大小和位置会记住，置顶在窗口标题栏切换。
        </div>
        <div className="settings-inline">
          <button
            className="mini-btn primary"
            type="button"
            onClick={() => void window.bsub.companionOpen?.()}
          >
            打开随身窗口
          </button>
        </div>
      </SettingsSection>

      <SettingsSection title="交互说明" defaultOpen={false}>
        <ul className="settings-hint">
          <li>单击：显示或收起主窗口。</li>
          <li>双击：打开随身窗口（可在上面关闭）。</li>
          <li>右键：打开随身窗口、展开/收起主窗口、隐藏贴边图标。</li>
          <li>拖动：沿屏幕边缘移动并吸附；位置自动保存。</li>
          <li>悬停：图标恢复不透明；停靠边缘时可半隐藏。</li>
        </ul>
      </SettingsSection>
    </>
  );
}
