import type { Bookmark, TabInfo } from '../../../shared/types';
import { hostOf } from './start/model';

interface Props {
  hotOn: boolean;
  hot: string[];
  showTabs: boolean;
  tabs: TabInfo[];
  showBookmarks: boolean;
  bookmarks: Bookmark[];
  onHideTabs: () => void;
  onOpenBookmarks: () => void;
  onClose: () => void;
  onNavigate: (url: string) => void;
}

/** 起始页的浏览器级小组件：打开的标签、书签，以及可选的 B 站热搜。 */
export function StartPageMainWidgets({
  hotOn,
  hot,
  showTabs,
  tabs,
  showBookmarks,
  bookmarks,
  onHideTabs,
  onOpenBookmarks,
  onClose,
  onNavigate
}: Props) {
  return (
    <>
      {showTabs && tabs.length > 0 && (
        <article className="sc-card">
          <header>
            <span>打开的标签</span>
            <button type="button" onClick={onHideTabs}>隐藏</button>
          </header>
          <div className="sc-recent-list">
            {tabs.slice(0, 5).map((item) => (
              <button
                key={item.id}
                type="button"
                title={item.title}
                onClick={() => {
                  onClose();
                  onNavigate(item.url);
                }}
              >
                <span className="sc-recent-title">{item.title || item.url}</span>
                <span className="sc-recent-meta">{hostOf(item.url)}</span>
              </button>
            ))}
          </div>
        </article>
      )}

      {showBookmarks && bookmarks.length > 0 && (
        <article className="sc-card">
          <header>
            <span>书签</span>
            <button type="button" onClick={onOpenBookmarks}>全部</button>
          </header>
          <div className="sc-recent-list">
            {bookmarks.slice(0, 5).map((item) => (
              <button
                key={item.id}
                type="button"
                title={item.title || item.url}
                onClick={() => {
                  onClose();
                  onNavigate(item.url);
                }}
              >
                <span className="sc-recent-title">{item.title || item.url}</span>
                <span className="sc-recent-meta">{hostOf(item.url)}</span>
              </button>
            ))}
          </div>
        </article>
      )}

      {hotOn && hot.length > 0 && (
        <article className="sc-card sc-card-hot">
          <header>
            <span>B 站热搜</span>
            <button
              type="button"
              onClick={() => {
                onClose();
                onNavigate('https://www.bilibili.com/v/popular/rank/all');
              }}
            >
              榜单
            </button>
          </header>
          <div className="sc-rank-list">
            {hot.slice(0, 4).map((item, index) => (
              <button
                key={item}
                type="button"
                onClick={() => {
                  onClose();
                  onNavigate(
                    `https://search.bilibili.com/all?keyword=${encodeURIComponent(item)}`
                  );
                }}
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
