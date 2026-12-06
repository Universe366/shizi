import { useEffect, useRef, useState } from 'react';
import './companion.css';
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

interface Line { role: 'user' | 'assistant'; text: string; sources?: WebReference[] }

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
      if (alive && result?.ok) setPages(result.data.settings.general.sidebarPages || []);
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
            sources: row.sources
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
    setLines((items) => [...items, { role: 'user', text }]);
    if (conversationRef.current) void window.bsub.chatHistoryAppend?.(conversationRef.current, { role: 'user', content: text });
    const messages: ChatMessage[] = [...lines.slice(-6).map((line) => ({ role: line.role, content: line.text })), { role: 'user', content: text }];
    const started = await window.bsub.chat({ requestId, info: desktopInfo(), lines: [], messages, conversationId: conversationRef.current || undefined, surface: 'pet' });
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
        <button className="companion-action" title="历史随身对话" onClick={() => setHistoryOpen((value) => !value)}>历史</button>
        <button className="companion-action" title="开始新的随身对话" onClick={() => void newChat()}>新对话</button>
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
            {lines.map((line, index) => (
              <div key={index} className={`companion-line ${line.role}`}>
                {line.role === 'assistant' ? (
                  <Markdown content={line.text} citations={line.sources} />
                ) : (
                  line.text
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
          {pages.length ? pages.map((page) => (
            <button key={page.id} className="companion-page" title={page.url} onClick={() => { void window.bsub.companionOpenPage?.(page.id); }}>
              <span>{page.title || page.url}</span>
              <small>{page.url}</small>
            </button>
          )) : <div className="companion-empty">还没有侧栏网页，去主窗口的侧栏添加。</div>}
        </div>
      )}
    </div>
  );
}
