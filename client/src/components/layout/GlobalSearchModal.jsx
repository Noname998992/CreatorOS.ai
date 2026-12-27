import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, FolderKanban, BookmarkCheck, MessageSquare, Calendar, Loader2 } from 'lucide-react';
import { Dialog, DialogContent } from '@/components/ui/Dialog';
import { api } from '@/services/api';

export function GlobalSearchModal({ open, onOpenChange }) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [results, setResults] = useState(null);
  const navigate = useNavigate();
  const inputRef = useRef(null);

  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 60);
    } else {
      setQuery('');
      setResults(null);
      setError('');
    }
  }, [open]);

  useEffect(() => {
    if (!open || query.trim().length < 2) {
      setResults(null);
      setError('');
      return undefined;
    }

    const timer = setTimeout(async () => {
      setLoading(true);
      setError('');
      try {
        const res = await api.search(query.trim(), filter);
        setResults(res.data);
      } catch (err) {
        setError(err.message || 'Search failed.');
        setResults(null);
      } finally {
        setLoading(false);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [query, filter, open]);

  const go = (path) => {
    onOpenChange(false);
    navigate(path);
  };

  const groups = results?.results || {};
  const hasResults = results && results.total > 0;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl p-0 overflow-hidden gap-0">
        <div className="flex items-center gap-3 border-b border-border px-4 py-3.5">
          <Search className="h-4 w-4 text-text-muted shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search projects, drafts, AI chats, calendar entries..."
            className="w-full bg-transparent text-sm text-text-primary placeholder:text-text-muted focus:outline-none pr-6"
            aria-label="Global workspace search"
          />
          {loading && <Loader2 className="h-4 w-4 animate-spin text-accent shrink-0 mr-6" />}
        </div>

        <div className="flex flex-wrap gap-1.5 border-b border-border bg-surface px-4 py-2">
          {['all', 'projects', 'drafts', 'conversations', 'calendar'].map((tab) => (
            <button
              key={tab}
              onClick={() => setFilter(tab)}
              className={`rounded-md px-2.5 py-1 text-xs font-medium capitalize transition-colors ${
                filter === tab
                  ? 'bg-accent text-white'
                  : 'text-text-secondary hover:bg-elevated hover:text-text-primary'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        <div className="max-h-[55vh] overflow-y-auto p-4 space-y-4">
          {query.trim().length < 2 && (
            <p className="py-8 text-center text-sm text-text-muted">
              Type at least 2 characters to search across your CreatorOS.ai workspace.
            </p>
          )}
          {error && <p className="py-6 text-center text-sm text-accent">{error}</p>}
          {results && !hasResults && !loading && (
            <p className="py-8 text-center text-sm text-text-muted">
              No matches found for &ldquo;{query}&rdquo;.
            </p>
          )}

          {groups.projects?.length > 0 && (
            <div>
              <p className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-text-muted">
                <FolderKanban className="h-3.5 w-3.5" /> Projects
              </p>
              <div className="space-y-1">
                {groups.projects.map((p) => (
                  <button
                    key={p.id}
                    onClick={() => go('/projects')}
                    className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm hover:bg-elevated"
                  >
                    <span className="font-medium text-text-primary truncate">{p.title}</span>
                    <span className="text-xs text-text-muted shrink-0 ml-2">{p.status}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {groups.drafts?.length > 0 && (
            <div>
              <p className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-text-muted">
                <BookmarkCheck className="h-3.5 w-3.5" /> Saved Drafts
              </p>
              <div className="space-y-1">
                {groups.drafts.map((d) => (
                  <button
                    key={d.id}
                    onClick={() => go('/drafts')}
                    className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm hover:bg-elevated"
                  >
                    <span className="font-medium text-text-primary truncate">{d.title}</span>
                    <span className="text-xs uppercase text-accent shrink-0 ml-2">{d.type}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {groups.conversations?.length > 0 && (
            <div>
              <p className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-text-muted">
                <MessageSquare className="h-3.5 w-3.5" /> AI Conversations
              </p>
              <div className="space-y-1">
                {groups.conversations.map((c) => (
                  <button
                    key={c.id}
                    onClick={() => go('/ai-chat')}
                    className="flex w-full flex-col rounded-lg px-3 py-2 text-left text-sm hover:bg-elevated"
                  >
                    <span className="font-medium text-text-primary truncate">{c.title}</span>
                    {c.lastMessagePreview && (
                      <span className="text-xs text-text-muted truncate">{c.lastMessagePreview}</span>
                    )}
                  </button>
                ))}
              </div>
            </div>
          )}

          {groups.calendar?.length > 0 && (
            <div>
              <p className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-text-muted">
                <Calendar className="h-3.5 w-3.5" /> Content Calendar
              </p>
              <div className="space-y-1">
                {groups.calendar.map((e) => (
                  <button
                    key={e.id}
                    onClick={() => go('/calendar')}
                    className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm hover:bg-elevated"
                  >
                    <span className="font-medium text-text-primary truncate">{e.title}</span>
                    <span className="text-xs text-text-muted shrink-0 ml-2">{e.platform}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
