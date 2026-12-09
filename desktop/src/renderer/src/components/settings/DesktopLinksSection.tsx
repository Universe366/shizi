import { SettingsSection } from './SettingsSection';

/** 桌面助手页的入口：桌宠/字幕的详细设置各自在专属面板里，避免复制一份。 */
export function DesktopLinksSection() {
  return (
    <>
      <SettingsSection title="随身窗口" defaultOpen>
        <div className="settings-group-desc">
          双击贴边图标或按 Ctrl+Alt+C 打开；窗口大小、位置和置顶会记住。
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

      <SettingsSection title="桌宠与字幕" defaultOpen={false}>
        <div className="settings-group-desc">
          桌宠的详细外观、交互与声音在右键桌宠打开的菜单里；字幕样式、翻译和成片在字幕面板顶部的设置里。
        </div>
        <div className="settings-hint">
          这两块不在设置页重复一份，避免同一个开关有两个入口。
        </div>
      </SettingsSection>
    </>
  );
}
