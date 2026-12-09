import { SettingsSection } from './SettingsSection';

/** 字幕的详细参数在字幕面板里，设置页只放一个明确入口，避免两份状态。 */
export function SubtitleLinkSection({ onOpen }: { onOpen: () => void }) {
  return (
    <SettingsSection title="字幕与翻译" defaultOpen={false}>
      <div className="settings-group-desc">
        字幕样式、跟随、翻译、校对、质检和成片在字幕面板顶部的设置里；这里不重复一份。
      </div>
      <div className="settings-inline">
        <button
          className="mini-btn"
          type="button"
          onClick={onOpen}
        >
          打开字幕面板
        </button>
      </div>
    </SettingsSection>
  );
}
