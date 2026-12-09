import type { Bookmark, TabInfo } from '../../../shared/types';
import { hostOf } from './start/model';
import { SiteIcon } from './start/SiteIcon';

interface Props {
  hotOn: boolean;
  hot: string[];
  showTabs: boolean;
  tabs: TabInfo[];
  showBookmarks: boolean;
  bookmarks: Bookmark[];
  onHideTabs: () => void;
  onOpenBookmarks: () => void;
  onActivateTab: (id: string) => void;
  onNavigate: (url: string) => void;
}

/** 起始页的浏览器级小组件：一个“继续”面板 + 可选的 B 站热搜。 */
export function StartPageMainWidgets({
  hotOn,
  hot,
  showTabs,
  tabs,
  showBookmarks,
  bookmarks,
  onHideTabs,
  onOpenBookmarks,
  onActivateTab,
  onNavigate
}: Props) {
  const hasTabs = showTabs && tabs.length > 0;
  const hasBookmarks = showBookmarks && bookmarks.length > 0;

  return (
    <>
      {(hasTabs || hasBookmarks) && (
        <article className="sc-card sc-continue">
          <header>
            <span>继续</span>
            <button type="button" onClick={onOpenBookmarks}>全部书签</button>
          </header>
          <div className={`sc-browser-grid${hasTabs && hasBookmarks ? '' : ' is-single'}`}>
            {hasTabs && (
              <section className="sc-browser-col">
                <div className="sc-browser-col-head">
                  <span>打开的标签</span>
                  <button type="button" onClick={onHideTabs}>隐藏</button>
                </div>
                <div className="sc-recent-list">
                  {tabs.slice(0, 5).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      className="sc-recent-item"
                      title={item.title}
                      onClick={() => onActivateTab(item.id)}
                    >
                      <SiteIcon
                        small
                        item={{ id: item.id, label: item.title || item.url, url: item.url }}
                      />
                      <span className="sc-recent-copy">
                        <span className="sc-recent-title">{item.title || item.url}</span>
                        <span className="sc-recent-meta">{hostOf(item.url)}</span>
                      </span>
                    </button>
                  ))}
                </div>
              </section>
            )}

            {hasBookmarks && (
              <section className="sc-browser-col">
                <div className="sc-browser-col-head">
                  <span>书签</span>
                </div>
                <div className="sc-recent-list">
                  {bookmarks.slice(0, 5).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      className="sc-recent-item"
                      title={item.title || item.url}
                      onClick={() => onNavigate(item.url)}
                    >
                      <SiteIcon
                        small
                        item={{ id: String(item.id), label: item.title || item.url, url: item.url }}
                      />
                      <span className="sc-recent-copy">
                        <span className="sc-recent-title">{item.title || item.url}</span>
                        <span className="sc-recent-meta">{hostOf(item.url)}</span>
                      </span>
                    </button>
                  ))}
                </div>
              </section>
            )}
          </div>
        </article>
      )}

      {hotOn && hot.length > 0 && (
        <article className="sc-card sc-card-hot">
          <header>
            <span>B 站热搜</span>
            <button
              type="button"
              onClick={() => onNavigate('https://www.bilibili.com/v/popular/rank/all')}
            >
              榜单
            </button>
          </header>
          <div className="sc-rank-list">
            {hot.slice(0, 4).map((item, index) => (
              <button
                key={item}
                type="button"
                onClick={() =>
                  onNavigate(
                    `https://search.bilibili.com/all?keyword=${encodeURIComponent(item)}`
                  )
                }
              >
                <span className={`sc-rank${index < 3 ? ' is-hot' : ''}`}>{index + 1}</span>
                <span>{item}</span>
              </button>
            ))}
          </div>
        </article>
      )}
    </>
  );
}
