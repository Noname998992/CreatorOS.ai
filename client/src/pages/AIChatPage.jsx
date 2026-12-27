import React, { useState, useEffect, useRef, useCallback } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  Plus,
  Send,
  Search,
  MessageSquare,
  Copy,
  Check,
  RotateCcw,
  Trash2,
  Pencil,
  ArrowDown,
  Loader2,
  Sparkles,
  PanelLeft,
  BookmarkPlus,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/FormControls';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { ConfigBanner } from '@/components/shared/StateViews';
import { useAuth } from '@/contexts/AuthContext';
import { api } from '@/services/api';
import { copyToClipboard } from '@/utils/exportUtils';
import { formatRelative } from '@/utils/formatters';

const STARTER_PROMPTS = [
  'Write a 60-second Instagram Reel script using the PAS framework about overcoming creator burnout.',
  'Give me 5 Contrarian YouTube Shorts hooks about growing a personal brand from zero.',
  'Turn this idea into a Story-Loop Reel script with visual B-roll cues: "My first viral post taught me..."',
  'Create 5 POV hooks and a Listicle caption outline for college tech influencers.',
];

export function AIChatPage() {
  const { backendStatus } = useAuth();
  const [conversations, setConversations] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [search, setSearch] = useState('');
  const [sending, setSending] = useState(false);
  const [loadingConv, setLoadingConv] = useState(false);
  const [copiedIdx, setCopiedIdx] = useState(null);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [renamingId, setRenamingId] = useState(null);
  const [renameText, setRenameText] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [showScrollBtn, setShowScrollBtn] = useState(false);

  const scrollRef = useRef(null);
  const textareaRef = useRef(null);

  const loadConversations = useCallback(async () => {
    try {
      const res = await api.listConversations();
      setConversations(res.data || []);
    } catch {
      // silent if backend unconfigured
    }
  }, []);

  useEffect(() => {
    loadConversations();
  }, [loadConversations]);

  const scrollToBottom = (smooth = true) => {
    if (!scrollRef.current) return;
    scrollRef.current.scrollTo({
      top: scrollRef.current.scrollHeight,
      behavior: smooth ? 'smooth' : 'auto',
    });
  };

  useEffect(() => {
    scrollToBottom(true);
  }, [messages.length, sending]);

  const handleScroll = () => {
    if (!scrollRef.current) return;
    const { scrollTop, scrollHeight, clientHeight } = scrollRef.current;
    setShowScrollBtn(scrollHeight - scrollTop - clientHeight > 140);
  };

  const selectConversation = async (id) => {
    setActiveId(id);
    setLoadingConv(true);
    try {
      const res = await api.getConversation(id);
      setMessages(res.data?.messages || []);
    } catch (err) {
      toast.error(err.message || 'Failed to load conversation.');
    } finally {
      setLoadingConv(false);
    }
  };

  const startNewChat = () => {
    setActiveId(null);
    setMessages([]);
    setInput('');
    textareaRef.current?.focus();
  };

  const sendMessage = async (textOverride = null) => {
    const text = (textOverride ?? input).trim();
    if (!text || sending) return;

    const userMsg = {
      id: `local-u-${Date.now()}`,
      role: 'user',
      content: text,
      createdAt: new Date().toISOString(),
    };
    const tempAssistantId = `local-a-${Date.now()}`;
    const placeholderMsg = {
      id: tempAssistantId,
      role: 'assistant',
      content: '',
      streaming: true,
      createdAt: new Date().toISOString(),
    };

    const historyPayload = messages
      .filter((m) => m.content)
      .slice(-20)
      .map((m) => ({ role: m.role, content: m.content }));

    setMessages((prev) => [...prev, userMsg, placeholderMsg]);
    setInput('');
    setSending(true);

    let resolvedConvId = activeId;

    await api.chatStream(
      {
        conversationId: activeId,
        message: text,
        history: historyPayload,
      },
      {
        onMeta: (meta) => {
          if (meta?.conversationId) {
            resolvedConvId = meta.conversationId;
            setActiveId(meta.conversationId);
          }
        },
        onChunk: (chunkText) => {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === tempAssistantId ? { ...m, content: m.content + chunkText } : m
            )
          );
        },
        onDone: (done) => {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === tempAssistantId
                ? { ...m, id: done?.messageId || m.id, streaming: false, usage: done?.usage }
                : m
            )
          );
          setSending(false);
          if (resolvedConvId) loadConversations();
        },
        onError: (err) => {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === tempAssistantId
                ? {
                    ...m,
                    streaming: false,
                    isError: true,
                    content: err?.message || 'Failed to generate AI response.',
                  }
                : m
            )
          );
          setSending(false);
          toast.error(err?.message || 'AI request failed.');
        },
      }
    );
  };

  const regenerateLast = () => {
    const lastUser = [...messages].reverse().find((m) => m.role === 'user');
    if (lastUser) sendMessage(lastUser.content);
  };

  const handleRename = async (id) => {
    if (!renameText.trim()) {
      setRenamingId(null);
      return;
    }
    try {
      await api.renameConversation(id, renameText.trim());
      setConversations((prev) =>
        prev.map((c) => (c.id === id ? { ...c, title: renameText.trim() } : c))
      );
      toast.success('Conversation renamed.');
    } catch (err) {
      toast.error(err.message || 'Rename failed.');
    } finally {
      setRenamingId(null);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await api.deleteConversation(deleteTarget);
      setConversations((prev) => prev.filter((c) => c.id !== deleteTarget));
      if (activeId === deleteTarget) startNewChat();
      toast.success('Conversation deleted.');
    } catch (err) {
      toast.error(err.message || 'Delete failed.');
    } finally {
      setDeleteTarget(null);
    }
  };

  const saveAsDraft = async (content) => {
    try {
      await api.createDraft({
        title: content.slice(0, 60).replace(/[#*\n]/g, '').trim() || 'AI Chat Output',
        type: 'chat',
        content: { markdown: content },
        plainText: content,
        platform: 'General',
      });
      toast.success('Saved response to Drafts.');
    } catch (err) {
      toast.error(err.message || 'Could not save draft.');
    }
  };

  const filteredConversations = conversations.filter((c) =>
    c.title?.toLowerCase().includes(search.trim().toLowerCase())
  );

  return (
    <div className="flex h-[calc(100vh-4rem)] overflow-hidden bg-background">
      {/* Left Conversation History Panel */}
      <aside
        className={`${
          sidebarOpen ? 'w-72 border-r border-border' : 'w-0 overflow-hidden'
        } shrink-0 bg-surface flex flex-col transition-all duration-200 max-md:fixed max-md:top-16 max-md:bottom-0 max-md:left-0 max-md:z-30`}
      >
        <div className="p-3 border-b border-border space-y-2.5">
          <Button className="w-full justify-start" size="sm" onClick={startNewChat}>
            <Plus className="h-4 w-4" /> New Conversation
          </Button>
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-text-muted" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search chats..."
              className="h-8 pl-8 text-xs"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {filteredConversations.length === 0 ? (
            <p className="px-3 py-8 text-center text-xs text-text-muted">
              No saved conversations yet. Start chatting to build your history.
            </p>
          ) : (
            filteredConversations.map((conv) => (
              <div
                key={conv.id}
                className={`group flex items-center justify-between gap-1 rounded-lg px-2.5 py-2 text-sm transition-colors ${
                  activeId === conv.id ? 'bg-accent/15 text-text-primary' : 'text-text-secondary hover:bg-elevated'
                }`}
              >
                {renamingId === conv.id ? (
                  <Input
                    autoFocus
                    value={renameText}
                    onChange={(e) => setRenameText(e.target.value)}
                    onBlur={() => handleRename(conv.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleRename(conv.id);
                      if (e.key === 'Escape') setRenamingId(null);
                    }}
                    className="h-7 text-xs"
                  />
                ) : (
                  <>
                    <button
                      onClick={() => selectConversation(conv.id)}
                      className="flex min-w-0 flex-1 items-center gap-2 text-left"
                    >
                      <MessageSquare className="h-3.5 w-3.5 shrink-0 text-accent" />
                      <span className="truncate text-xs font-medium">{conv.title}</span>
                    </button>
                    <div className="hidden group-hover:flex items-center gap-0.5 shrink-0">
                      <button
                        onClick={() => {
                          setRenamingId(conv.id);
                          setRenameText(conv.title);
                        }}
                        className="p-1 text-text-muted hover:text-text-primary"
                        aria-label="Rename conversation"
                      >
                        <Pencil className="h-3 w-3" />
                      </button>
                      <button
                        onClick={() => setDeleteTarget(conv.id)}
                        className="p-1 text-text-muted hover:text-accent"
                        aria-label="Delete conversation"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  </>
                )}
              </div>
            ))
          )}
        </div>
      </aside>

      {/* Main Chat Workspace */}
      <div className="relative flex min-w-0 flex-1 flex-col">
        {/* Chat Sub-Header */}
        <div className="flex h-12 shrink-0 items-center justify-between border-b border-border bg-surface/60 px-4">
          <div className="flex items-center gap-2.5">
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              onClick={() => setSidebarOpen((o) => !o)}
              aria-label="Toggle chat history"
            >
              <PanelLeft className="h-4 w-4" />
            </Button>
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-accent" />
              <span className="text-sm font-semibold text-text-primary">CreatorOS Strategist</span>
            </div>
          </div>
          {backendStatus?.integrations?.geminiModel && (
            <span className="hidden sm:inline font-mono text-[11px] text-text-muted">
              {backendStatus.integrations.geminiModel}
            </span>
          )}
        </div>

        {/* Messages Scroll Area */}
        <div
          ref={scrollRef}
          onScroll={handleScroll}
          className="flex-1 overflow-y-auto px-4 py-6 sm:px-6"
        >
          <div className="mx-auto max-w-3xl space-y-6">
            {backendStatus && !backendStatus.integrations?.gemini && (
              <ConfigBanner missing={['GEMINI_API_KEY (in server/.env)']} compact />
            )}

            {loadingConv ? (
              <div className="flex justify-center py-12">
                <Loader2 className="h-6 w-6 animate-spin text-accent" />
              </div>
            ) : messages.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-center">
                <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-accent/15 text-accent">
                  <Sparkles className="h-7 w-7" />
                </div>
                <h1 className="font-display text-2xl sm:text-3xl font-bold text-text-primary">
                  What are we creating today?
                </h1>
                <p className="mt-2 max-w-lg text-sm text-text-secondary">
                  Ask your AI strategist about Instagram Reels, YouTube Shorts, storytelling hooks, content calendars, or personal branding.
                </p>
                <div className="mt-8 grid w-full gap-2.5 sm:grid-cols-2">
                  {STARTER_PROMPTS.map((prompt) => (
                    <button
                      key={prompt}
                      onClick={() => sendMessage(prompt)}
                      className="rounded-xl border border-border bg-card p-3.5 text-left text-xs sm:text-sm text-text-secondary transition-colors hover:border-accent/50 hover:text-text-primary"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((msg, idx) => (
                <div
                  key={msg.id || idx}
                  className={`flex gap-3 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  {msg.role !== 'user' && (
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent text-white mt-0.5">
                      <Sparkles className="h-4 w-4" />
                    </div>
                  )}

                  <div
                    className={`max-w-[85%] rounded-2xl px-4 py-3 ${
                      msg.role === 'user'
                        ? 'bg-accent text-white'
                        : msg.isError
                          ? 'border border-accent/40 bg-accent/10 text-red-300'
                          : 'border border-border bg-card text-text-primary'
                    }`}
                  >
                    {msg.role === 'user' ? (
                      <p className="whitespace-pre-wrap text-sm leading-relaxed">{msg.content}</p>
                    ) : msg.streaming && !msg.content ? (
                      <div className="flex items-center gap-2 text-xs text-text-muted py-1">
                        <Loader2 className="h-3.5 w-3.5 animate-spin text-accent" /> Thinking...
                      </div>
                    ) : (
                      <div className="creator-prose">
                        <ReactMarkdown remarkPlugins={[remarkGfm]}>{msg.content}</ReactMarkdown>
                      </div>
                    )}

                    <div className={`mt-2 flex flex-wrap items-center justify-between gap-3 text-[10px] ${
                      msg.role === 'user' ? 'text-white/75' : 'text-text-muted'
                    }`}>
                      <span>{formatRelative(msg.createdAt)}</span>
                      {msg.role !== 'user' && !msg.streaming && msg.content && !msg.isError && (
                        <div className="flex items-center gap-2">
                          <button
                            onClick={async () => {
                              await copyToClipboard(msg.content);
                              setCopiedIdx(idx);
                              toast.success('Copied to clipboard');
                              setTimeout(() => setCopiedIdx(null), 1500);
                            }}
                            className="inline-flex items-center gap-1 hover:text-text-primary"
                          >
                            {copiedIdx === idx ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                            Copy
                          </button>
                          <button
                            onClick={() => saveAsDraft(msg.content)}
                            className="inline-flex items-center gap-1 hover:text-text-primary"
                          >
                            <BookmarkPlus className="h-3 w-3" /> Save
                          </button>
                          {idx === messages.length - 1 && (
                            <button
                              onClick={regenerateLast}
                              className="inline-flex items-center gap-1 hover:text-text-primary"
                            >
                              <RotateCcw className="h-3 w-3" /> Regenerate
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Scroll-to-bottom control */}
        {showScrollBtn && (
          <button
            onClick={() => scrollToBottom(true)}
            className="absolute bottom-28 right-6 flex h-9 w-9 items-center justify-center rounded-full border border-border bg-elevated text-text-primary shadow-lg hover:border-accent"
            aria-label="Scroll to latest message"
          >
            <ArrowDown className="h-4 w-4" />
          </button>
        )}

        {/* Composer */}
        <div className="shrink-0 border-t border-border bg-surface/90 px-4 py-3 sm:px-6">
          <div className="mx-auto max-w-3xl">
            <div className="flex items-end gap-2 rounded-xl border border-border bg-background p-2 focus-within:border-accent">
              <textarea
                ref={textareaRef}
                rows={1}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    sendMessage();
                  }
                }}
                placeholder="Ask CreatorOS Strategist anything... (Enter to send, Shift+Enter for new line)"
                className="max-h-36 min-h-[42px] flex-1 resize-none bg-transparent px-2 py-2 text-sm text-text-primary placeholder:text-text-muted focus:outline-none"
                maxLength={4000}
              />
              <Button
                size="icon"
                className="h-10 w-10 shrink-0"
                disabled={!input.trim() || sending}
                onClick={() => sendMessage()}
                aria-label="Send message"
              >
                {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              </Button>
            </div>
            <div className="mt-1.5 flex items-center justify-between text-[11px] text-text-muted px-1">
              <span>Responses are AI-generated. Verify facts before publishing.</span>
              <span>{input.length} / 4000</span>
            </div>
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="Delete conversation?"
        description="This will permanently remove this conversation and all its messages from Firestore."
        confirmLabel="Delete"
        onConfirm={handleDelete}
      />
    </div>
  );
}
