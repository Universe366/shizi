import { useEffect, useRef, useState } from 'react';
import type { ChatMessage, PageInfo, StoredChatMessage, WebReference } from '../../shared/types';
import { Markdown } from './components/Markdown';

const PORTABLE_KEY = '__pet__';

function desktopInfo(): PageInfo {
  return {
    kind: 'page', bvid: null, aid: null, cid: null, epId: null, seasonId: null,
    page: 1, partTitle: '', parts: [], title: '随身助手', owner: '', desc: '',
    duration: 0, url: '', signature: 'companion'
  } as PageInfo;
}

interface Line { role: 'user' | 'assistant'; text: string; sources?: WebReference[]; images?: string[] }

export function CompanionWindow() {
  const [tab, setTab] = useState<'chat' | 'web'>('chat');
  const [lines, setLines] = useState<Line[]>([]);
  const [input, setInput] = useState('');
  const [stream, setStream] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [pages, setPages] = useState<Array<{ id: string; title: string; url: string }>>([]);
  const [convs, setConvs] = useState<Array<{ id: number; title: string; updatedAt: number }>>([]);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [address, setAddress] = useState('');
  const [images, setImages] = useState<string[]>([]);
  const [webOn, setWebOn] = useState(false);
  const [platforms, setPlatforms] = useState<Array<{ id: string; name: string; model: string }>>([]);
  const [override, setOverride] = useState<{ platformId: string; model: string } | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const conversationRef = useRef<number | null>(null);
  const requestRef = useRef('');
  const listRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    let alive = true;
    void (async () => {
      const latest = await window.bsub.chatHistoryLatest?.(PORTABLE_KEY);
      if (!alive) return;
      if (latest?.ok && latest.data) {
        conversationRef.current = latest.data.id;
        const rows = await window.bsub.chatHistoryMessages?.(latest.data.id);
        if (alive && rows?.ok) {
          setLines(rows.data.filter((r: StoredChatMessage) => r.role === 'user' || r.role === 'assistant').map((r) => ({ role: r.role as 'user' | 'assistant', text: String(r.content || ''), sources: r.sources })));
        }
      } else {
        const created = await window.bsub.chatHistoryCreate?.({ title: '随身对话', videoKey: PORTABLE_KEY });
        if (alive && created?.ok) conversationRef.current = created.data.id;
      }
    })();
    void window.bsub.chatHistoryList?.(60).then((result) => {
      if (alive && result?.ok) {
        setConvs(
          result.data
            .filter((item) => item.videoKey === PORTABLE_KEY)
            .map((item) => ({ id: item.id, title: item.title, updatedAt: item.updatedAt }))
        );
      }
    });
    void window.bsub.getSettings?.().then((result) => {
      if (alive && result?.ok) {
        setPages(result.data.settings.general.sidebarPages || []);
        setPlatforms(
          result.data.settings.ai.platforms
            .filter((platform) => platform.enabled !== false)
            .map((platform) => ({ id: platform.id, name: platform.name, model: platform.model }))
        );
      }
    });
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    const offDelta = window.bsub.onChatDelta((event) => { if (event.requestId === requestRef.current) setStream((v) => v + event.delta); });
    const offDone = window.bsub.onChatDone((event) => {
      if (event.requestId !== requestRef.current) return;
      requestRef.current = '';
      setBusy(false);
      setStream('');
      setLines((items) => [...items, { role: 'assistant', text: event.text, sources: event.references }]);
      if (conversationRef.current) void window.bsub.chatHistoryAppend?.(conversationRef.current, { role: 'assistant', content: event.text });
    });
    const offError = window.bsub.onChatError((event) => {
      if (event.requestId !== requestRef.current) return;
      requestRef.current = '';
      setBusy(false);
      setStream('');
      setError(event.error);
    });
    return () => { offDelta(); offDone(); offError(); };
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') void window.bsub.companionClose?.();
    };
    window.addEventListener('keydown', onKey);
    const timer = window.setTimeout(() => inputRef.current?.focus(), 120);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.clearTimeout(timer);
    };
  }, []);

  useEffect(() => {
    const node = listRef.current;
    if (node) node.scrollTop = node.scrollHeight;
  }, [lines, stream]);

  const openConversation = async (id: number) => {
    if (requestRef.current) void window.bsub.cancelChat(requestRef.current);
    requestRef.current = '';
    setBusy(false);
    setStream('');
    setError('');
    setHistoryOpen(false);
    setTab('chat');
    conversationRef.current = id;
    const rows = await window.bsub.chatHistoryMessages?.(id);
    if (rows?.ok) {
      setLines(
        rows.data
          .filter((row: StoredChatMessage) => row.role === 'user' || row.role === 'assistant')
          .map((row) => ({
            role: row.role as 'user' | 'assistant',
            text: String(row.content || ''),
            sources: row.sources,
            images: row.images
          }))
      );
    }
  };

  const newChat = async () => {
    if (requestRef.current) void window.bsub.cancelChat(requestRef.current);
    requestRef.current = '';
    setBusy(false);
    setStream('');
    setError('');
    setLines([]);
    conversationRef.current = null;
    const created = await window.bsub.chatHistoryCreate?.({ title: '随身对话', videoKey: PORTABLE_KEY });
    if (created?.ok) conversationRef.current = created.data.id;
  };

  const send = async () => {
    const text = input.trim();
    if (!text || busy) return;
    if (!conversationRef.current) {
      const created = await window.bsub.chatHistoryCreate?.({ title: '随身对话', videoKey: PORTABLE_KEY });
      if (created?.ok) conversationRef.current = created.data.id;
    }
    const requestId = `companion-${Date.now()}`;
    requestRef.current = requestId;
    setBusy(true);
    setError('');
    setInput('');
    const sendingImages = [...images];
    setLines((items) => [
      ...items,
      { role: 'user', text, ...(sendingImages.length ? { images: sendingImages } : {}) }
    ]);
    setImages([]);
    if (conversationRef.current) {
      void window.bsub.chatHistoryAppend?.(conversationRef.current, {
        role: 'user',
        content: text,
        images: sendingImages
      });
    }
    const messages: ChatMessage[] = [
      ...lines.slice(-6).map((line) => ({ role: line.role, content: line.text })),
      { role: 'user', content: text, ...(sendingImages.length ? { images: sendingImages } : {}) }
    ];
    const started = await window.bsub.chat({
      requestId,
      info: desktopInfo(),
      lines: [],
      messages,
      conversationId: conversationRef.current || undefined,
      surface: 'pet',
      webMode: webOn ? 'auto' : 'off',
      platformId: override?.platformId,
      model: override?.model
    });
    if (!started.ok) { setBusy(false); setError(started.error); }
  };

  return (
    <div className="companion">
      <header className="companion-bar">
        <span className="companion-title">拾字 · 随身</span>
        <div className="companion-tabs">
          <button className={tab === 'chat' ? 'is-active' : ''} onClick={() => { void window.bsub.companionClosePage?.(); setTab('chat'); }}>对话</button>
          <button className={tab === 'web' ? 'is-active' : ''} onClick={() => setTab('web')}>网页</button>
        </div>
        <button className="companion-action" title="展开主窗口" onClick={() => void window.bsub.companionRestoreMain?.()}>展开</button>
        <button className="companion-close" title="关闭" onClick={() => void window.bsub.companionClose?.()}>×</button>
      </header>
      {historyOpen ? (
        <div className="companion-history">
          {convs.length ? convs.map((item) => (
            <button key={item.id} className="companion-history-item" onClick={() => void openConversation(item.id)}>
              <span>{item.title || '随身对话'}</span>
              <small>{new Date(item.updatedAt).toLocaleString()}</small>
            </button>
          )) : <div className="companion-empty">还没有历史对话</div>}
        </div>
      ) : tab === 'chat' ? (
        <div className="companion-chat">
          <div className="companion-lines" ref={listRef}>
            {lines.length === 0 && !stream ? (
              <div className="companion-welcome">
                <div className="companion-logo">拾</div>
                <div className="companion-welcome-title">随身助手</div>
                <div className="companion-welcome-sub">问一句、解释选中、看屏幕，都可以</div>
                <div className="companion-suggestions">
                  {['帮我总结一下当前页面', '解释一个概念', '用三句话讲讲这个视频'].map((text) => (
                    <button
                      key={text}
                      type="button"
                      onClick={() => {
                        setInput(text);
                        inputRef.current?.focus();
                      }}
                    >
                      {text}
                    </button>
                  ))}
                </div>
              </div>
            ) : null}
            {lines.map((line, index) => (
              <div key={index} className={`companion-line ${line.role}`}>
                {line.role === 'assistant' ? (
                  <Markdown content={line.text} citations={line.sources} />
                ) : (
                  <>
                    <span>{line.text}</span>
                    {line.images?.length ? (
                      <div className="companion-attachments">
                        {line.images.map((src, imageIndex) => (
                          <img key={imageIndex} src={src} alt="" />
                        ))}
                      </div>
                    ) : null}
                  </>
                )}
              </div>
            ))}
            {stream ? (
              <div className="companion-line assistant">
                <Markdown content={stream} />
              </div>
            ) : null}
            {error ? <div className="companion-error">{error}</div> : null}
          </div>
          <div className="companion-input">
            <div className="companion-tools">
              <button type="button" onClick={() => setHistoryOpen((value) => !value)}>历史</button>
              <button type="button" onClick={() => void newChat()}>新对话</button>
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                multiple
                hidden
                onChange={(event) => {
                  const files = [...(event.target.files || [])].slice(0, 3 - images.length);
                  event.target.value = '';
                  for (const file of files) {
                    const reader = new FileReader();
                    reader.onload = () => {
                      const src = String(reader.result || '');
                      if (src) setImages((items) => (items.length >= 3 ? items : [...items, src]));
                    };
                    reader.readAsDataURL(file);
                  }
                }}
              />
              <button type="button" onClick={() => fileRef.current?.click()} disabled={images.length >= 3}>图片</button>
              <button type="button" className={webOn ? 'is-active' : ''} onClick={() => setWebOn((value) => !value)}>
                联网
              </button>
              <select
                value={override?.platformId || ''}
                onChange={(event) => {
                  const id = event.target.value;
                  if (!id) {
                    setOverride(null);
                    return;
                  }
                  const platform = platforms.find((item) => item.id === id);
                  if (platform) setOverride({ platformId: platform.id, model: platform.model });
                }}
              >
                <option value="">默认模型</option>
                {platforms.map((platform) => (
                  <option key={platform.id} value={platform.id}>
                    {platform.name} · {platform.model}
                  </option>
                ))}
              </select>
            </div>
            {images.length ? (
              <div className="companion-previews">
                {images.map((src, index) => (
                  <div key={index} className="companion-preview">
                    <img src={src} alt="" />
                    <button type="button" onClick={() => setImages((items) => items.filter((_, i) => i !== index))}>×</button>
                  </div>
                ))}
              </div>
            ) : null}
            <textarea
              ref={inputRef}
              value={input}
              placeholder="随手问一句…"
              onChange={(event) => setInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); void send(); }
              }}
            />
            {busy ? (
              <button
                className="companion-stop"
                onClick={() => {
                  if (requestRef.current) void window.bsub.cancelChat(requestRef.current);
                  requestRef.current = '';
                  setBusy(false);
                  setStream('');
                }}
              >
                停止
              </button>
            ) : (
              <button onClick={() => void send()} disabled={!input.trim()}>发送</button>
            )}
          </div>
        </div>
      ) : (
        <div className="companion-web">
          <form
            className="companion-address"
            onSubmit={(event) => {
              event.preventDefault();
              const url = address.trim();
              if (url) void window.bsub.companionOpenUrl?.(url);
            }}
          >
            <button
              type="button"
              title="回到起始页"
              onClick={() => {
                setAddress('');
                void window.bsub.companionClosePage?.();
              }}
            >
              ⌂
            </button>
            <input
              value={address}
              onChange={(event) => setAddress(event.target.value)}
              placeholder="输入网址，回车打开"
            />
            <button type="submit">打开</button>
          </form>
          <div className="companion-start">
            <div className="companion-start-title">起始页</div>
            <div className="companion-start-grid">
              {pages.map((page) => (
                <button
                  key={page.id}
                  className="companion-page"
                  title={page.url}
                  onClick={() => {
                    setAddress(page.url);
                    void window.bsub.companionOpenPage?.(page.id);
                  }}
                >
                  <span>{page.title || page.url}</span>
                  <small>{page.url}</small>
                </button>
              ))}
            </div>
            {pages.length ? null : <div className="companion-empty">还没有侧栏网页，去主窗口的侧栏添加。</div>}
          </div>
        </div>
      )}
    </div>
  );
}
