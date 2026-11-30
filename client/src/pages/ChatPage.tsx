import { useState, useEffect, useRef } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Send,
  Paperclip,
  FileText,
  Download,
  Pin,
  Trash2,
  Flag,
  Reply,
  Search,
  Hash,
  Megaphone,
  BookOpen,
  MessageSquare,
  X,
  Eye,
} from 'lucide-react';
import { api } from '@/lib/api';
import { getSocket } from '@/lib/socket';
import { useAuthStore } from '@/stores/authStore';
import { toast } from '@/components/ui/toaster';
import { cn } from '@/lib/utils';

const ANNOUNCEMENT_ROLES = ['CR', 'FACULTY', 'TIMETABLE_COMMITTEE', 'HOD', 'ADMIN'];
const MODERATOR_ROLES = ['FACULTY', 'HOD', 'ADMIN'];

export function ChatPage() {
  const user = useAuthStore((s) => s.user);
  const queryClient = useQueryClient();

  const [selectedChannelId, setSelectedChannelId] = useState<string>('');
  const [subTab, setSubTab] = useState<'messages' | 'files'>('messages');
  const [text, setText] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [replyTo, setReplyTo] = useState<any | null>(null);
  const [typingUser, setTypingUser] = useState<string | null>(null);
  const [fileSearch, setFileSearch] = useState('');
  const [previewFile, setPreviewFile] = useState<any | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const { data: channelsData } = useQuery({
    queryKey: ['chat-channels'],
    queryFn: async () => (await api.get('/chat/channels')).data,
  });

  const channels: any[] = channelsData?.channels || [];
  const activeChannelId = selectedChannelId || channels[0]?.id || '';
  const activeChannel = channels.find((c) => c.id === activeChannelId);

  const { data: messagesData } = useQuery({
    queryKey: ['chat-messages', activeChannelId],
    queryFn: async () => (await api.get(`/chat/channels/${activeChannelId}/messages`)).data,
    enabled: !!activeChannelId && subTab === 'messages',
  });

  const { data: filesData } = useQuery({
    queryKey: ['chat-files', activeChannelId, fileSearch],
    queryFn: async () => (await api.get(`/chat/channels/${activeChannelId}/files`, { params: { q: fileSearch } })).data,
    enabled: !!activeChannelId && subTab === 'files',
  });

  useEffect(() => {
    if (!activeChannelId) return;
    const socket = getSocket();
    socket.emit('join:channel', activeChannelId);

    const onMsg = (msg: any) => {
      if (msg.channelId === activeChannelId) {
        queryClient.invalidateQueries({ queryKey: ['chat-messages', activeChannelId] });
      }
    };
    const onTyping = (payload: { channelId: string; userName: string }) => {
      if (payload.channelId === activeChannelId && payload.userName !== user?.name) {
        setTypingUser(payload.userName);
        setTimeout(() => setTypingUser(null), 2500);
      }
    };

    socket.on('chat:message', onMsg);
    socket.on('chat:typing', onTyping);
    return () => {
      socket.emit('leave:channel', activeChannelId);
      socket.off('chat:message', onMsg);
      socket.off('chat:typing', onTyping);
    };
  }, [activeChannelId, queryClient, user?.name]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messagesData?.messages?.length]);

  const addFiles = (incoming: FileList | File[]) => {
    const arr = Array.from(incoming);
    const combined = [...files, ...arr].slice(0, 5);
    setFiles(combined);
  };

  const handlePaste = (e: React.ClipboardEvent) => {
    if (e.clipboardData.files.length > 0) {
      addFiles(e.clipboardData.files);
    }
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim() && files.length === 0) return;

    const formData = new FormData();
    formData.append('content', text);
    if (replyTo) formData.append('replyToId', replyTo.id);
    for (const f of files) formData.append('files', f);

    const controller = new AbortController();
    abortRef.current = controller;
    setUploadProgress(files.length > 0 ? 0 : null);

    try {
      await api.post(`/chat/channels/${activeChannelId}/messages`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        signal: controller.signal,
        onUploadProgress: (ev) => {
          if (ev.total) setUploadProgress(Math.round((ev.loaded * 100) / ev.total));
        },
      });
      setText('');
      setFiles([]);
      setReplyTo(null);
      queryClient.invalidateQueries({ queryKey: ['chat-messages', activeChannelId] });
      queryClient.invalidateQueries({ queryKey: ['chat-files', activeChannelId] });
    } catch (err: any) {
      if (err.name !== 'CanceledError') {
        toast({
          title: 'Failed to send',
          description: err.response?.data?.error || 'Upload rejected or network error',
          variant: 'destructive',
        });
      }
    } finally {
      setUploadProgress(null);
      abortRef.current = null;
    }
  };

  const startDm = async (targetUserId: string) => {
    if (!targetUserId) return;
    const { data } = await api.post('/chat/dm', { targetUserId });
    await queryClient.invalidateQueries({ queryKey: ['chat-channels'] });
    setSelectedChannelId(data.channel.id);
  };

  const canPost =
    activeChannel?.type !== 'SECTION_ANNOUNCEMENTS' ||
    (user && ANNOUNCEMENT_ROLES.includes(user.role));

  return (
    <div className="grid grid-cols-1 md:grid-cols-12 gap-4 h-[calc(100vh-11rem)] min-h-[540px]">
      {/* Channel Sidebar */}
      <aside className="md:col-span-3 bg-card border border-border rounded-xl p-3 flex flex-col gap-3 overflow-y-auto">
        <div className="text-xs font-bold uppercase tracking-wider text-muted-foreground px-2">Channels</div>
        <div className="space-y-1">
          {channels.map((ch) => {
            const Icon =
              ch.type === 'SECTION_ANNOUNCEMENTS'
                ? Megaphone
                : ch.type === 'SUBJECT_NOTES'
                ? BookOpen
                : ch.type === 'DM'
                ? MessageSquare
                : Hash;
            return (
              <button
                key={ch.id}
                onClick={() => {
                  setSelectedChannelId(ch.id);
                  setSubTab('messages');
                }}
                className={cn(
                  'w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs font-medium text-left transition-colors',
                  ch.id === activeChannelId
                    ? 'bg-primary text-primary-foreground'
                    : 'hover:bg-muted text-foreground'
                )}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{ch.name}</span>
              </button>
            );
          })}
        </div>

        <div className="border-t border-border pt-3 mt-auto">
          <label className="text-[11px] font-semibold text-muted-foreground block mb-1.5">
            Direct Message
          </label>
          <select
            onChange={(e) => {
              startDm(e.target.value);
              e.target.value = '';
            }}
            defaultValue=""
            className="w-full rounded-md border border-input bg-background px-2 py-1.5 text-xs"
          >
            <option value="">Start 1:1 DM with...</option>
            {channelsData?.dmTargets?.map((u: any) => (
              <option key={u.id} value={u.id}>
                {u.name} ({u.role})
              </option>
            ))}
          </select>
        </div>
      </aside>

      {/* Main Chat / Files Area */}
      <section
        className="md:col-span-9 bg-card border border-border rounded-xl flex flex-col overflow-hidden"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          if (e.dataTransfer.files.length > 0) addFiles(e.dataTransfer.files);
        }}
      >
        {/* Channel Header */}
        <div className="px-4 py-3 border-b border-border flex items-center justify-between">
          <div>
            <h2 className="font-bold text-sm">{activeChannel?.name || 'Select a channel'}</h2>
            <p className="text-[11px] text-muted-foreground">{activeChannel?.type}</p>
          </div>
          <div className="flex gap-1 bg-muted p-0.5 rounded-lg text-xs">
            <button
              onClick={() => setSubTab('messages')}
              className={cn('px-3 py-1 rounded-md font-medium', subTab === 'messages' && 'bg-background shadow-sm text-primary')}
            >
              Chat
            </button>
            <button
              onClick={() => setSubTab('files')}
              className={cn('px-3 py-1 rounded-md font-medium', subTab === 'files' && 'bg-background shadow-sm text-primary')}
            >
              Files
            </button>
          </div>
        </div>

        {subTab === 'messages' ? (
          <>
            {/* Message List */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {(messagesData?.messages || []).map((msg: any) => (
                <div
                  key={msg.id}
                  className={cn(
                    'group rounded-lg p-3 border text-sm space-y-1.5',
                    msg.isPinned ? 'border-amber-400/60 bg-amber-50/40 dark:bg-amber-950/20' : 'border-border/60 bg-background/40'
                  )}
                >
                  {msg.replyTo && (
                    <div className="text-[11px] text-muted-foreground border-l-2 border-primary pl-2">
                      Replying to <strong>{msg.replyTo.sender?.name}</strong>: {msg.replyTo.content}
                    </div>
                  )}
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-xs">{msg.sender?.name}</span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-muted text-muted-foreground">
                        {msg.sender?.role}
                      </span>
                      {msg.isPinned && <Pin className="h-3 w-3 text-amber-500" />}
                      <span className="text-[10px] text-muted-foreground">
                        {new Date(msg.createdAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                    <div className="hidden group-hover:flex items-center gap-1">
                      <button onClick={() => setReplyTo(msg)} className="p-1 hover:bg-muted rounded" title="Reply">
                        <Reply className="h-3.5 w-3.5" />
                      </button>
                      {user && ANNOUNCEMENT_ROLES.includes(user.role) && (
                        <button
                          onClick={async () => {
                            await api.patch(`/chat/messages/${msg.id}/pin`);
                            queryClient.invalidateQueries({ queryKey: ['chat-messages', activeChannelId] });
                          }}
                          className="p-1 hover:bg-muted rounded"
                          title="Pin"
                        >
                          <Pin className="h-3.5 w-3.5" />
                        </button>
                      )}
                      {(msg.senderId === user?.id || (user && MODERATOR_ROLES.includes(user.role))) && (
                        <button
                          onClick={async () => {
                            await api.delete(`/chat/messages/${msg.id}`);
                            queryClient.invalidateQueries({ queryKey: ['chat-messages', activeChannelId] });
                          }}
                          className="p-1 hover:bg-destructive/10 text-destructive rounded"
                          title="Delete"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                      <button
                        onClick={async () => {
                          await api.post(`/chat/messages/${msg.id}/report`);
                          toast({ title: 'Message reported', description: 'Moderators have been alerted.' });
                        }}
                        className="p-1 hover:bg-muted rounded text-muted-foreground"
                        title="Report"
                      >
                        <Flag className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                  {msg.content && <p className="text-xs leading-relaxed whitespace-pre-wrap">{msg.content}</p>}

                  {/* Attachments */}
                  {msg.attachments?.length > 0 && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      {msg.attachments.map((att: any) => {
                        const isImage = att.mimeType.startsWith('image/');
                        const isPdf = att.mimeType === 'application/pdf';
                        return isImage ? (
                          <button
                            key={att.id}
                            type="button"
                            onClick={() => setPreviewFile(att)}
                            className="rounded-lg overflow-hidden border border-border hover:ring-2 hover:ring-primary"
                          >
                            <img
                              src={`/api/chat/files/${att.id}?inline=1`}
                              alt={att.originalName}
                              className="h-28 w-auto object-cover"
                            />
                          </button>
                        ) : (
                          <div
                            key={att.id}
                            className="flex items-center gap-2 px-3 py-2 rounded-lg border border-border bg-card text-xs"
                          >
                            <FileText className="h-4 w-4 text-primary shrink-0" />
                            <div className="max-w-[160px] truncate font-medium">{att.originalName}</div>
                            {isPdf && (
                              <button
                                type="button"
                                onClick={() => setPreviewFile(att)}
                                className="p-1 hover:bg-muted rounded text-primary"
                                title="Preview PDF"
                              >
                                <Eye className="h-3.5 w-3.5" />
                              </button>
                            )}
                            <a
                              href={`/api/chat/files/${att.id}`}
                              className="p-1 hover:bg-muted rounded text-muted-foreground"
                              title="Download"
                            >
                              <Download className="h-3.5 w-3.5" />
                            </a>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              ))}
              <div ref={messagesEndRef} />
            </div>

            {typingUser && (
              <div className="px-4 py-1 text-[11px] text-muted-foreground italic">{typingUser} is typing...</div>
            )}

            {/* Composer */}
            {canPost ? (
              <form onSubmit={handleSend} className="p-3 border-t border-border space-y-2">
                {replyTo && (
                  <div className="flex items-center justify-between bg-muted/60 px-3 py-1 rounded text-xs">
                    <span>Replying to <strong>{replyTo.sender?.name}</strong></span>
                    <button type="button" onClick={() => setReplyTo(null)}><X className="h-3.5 w-3.5" /></button>
                  </div>
                )}

                {files.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {files.map((f, i) => (
                      <div key={i} className="flex items-center gap-1.5 bg-muted px-2 py-1 rounded text-xs">
                        <span className="truncate max-w-[140px]">{f.name}</span>
                        <span className="text-[10px] text-muted-foreground">({(f.size / 1024).toFixed(0)} KB)</span>
                        <button type="button" onClick={() => setFiles(files.filter((_, idx) => idx !== i))}>
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {uploadProgress !== null && (
                  <div className="flex items-center gap-2 text-xs">
                    <div className="flex-1 h-2 bg-muted rounded-full overflow-hidden">
                      <div className="h-full bg-primary transition-all" style={{ width: `${uploadProgress}%` }} />
                    </div>
                    <span>{uploadProgress}%</span>
                    <button type="button" onClick={() => abortRef.current?.abort()} className="text-destructive hover:underline">
                      Cancel
                    </button>
                  </div>
                )}

                <div className="flex items-center gap-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    multiple
                    className="hidden"
                    onChange={(e) => e.target.files && addFiles(e.target.files)}
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="p-2 rounded-lg border border-border hover:bg-muted"
                    title="Attach up to 5 files (PDF, Docs, Images, max 25MB)"
                  >
                    <Paperclip className="h-4 w-4" />
                  </button>
                  <input
                    type="text"
                    value={text}
                    onPaste={handlePaste}
                    onChange={(e) => {
                      setText(e.target.value);
                      getSocket().emit('chat:typing', { channelId: activeChannelId, userName: user?.name });
                    }}
                    placeholder="Type a message, drag & drop files, or paste a screenshot..."
                    className="flex-1 rounded-lg border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 flex items-center gap-1.5"
                  >
                    <Send className="h-4 w-4" />
                  </button>
                </div>
              </form>
            ) : (
              <div className="p-3 border-t border-border text-center text-xs text-muted-foreground bg-muted/30">
                Only Faculty, CRs, and Timetable Committee can post in Announcements.
              </div>
            )}
          </>
        ) : (
          /* Files Tab */
          <div className="flex-1 p-4 space-y-4 overflow-y-auto">
            <div className="relative">
              <Search className="h-4 w-4 absolute left-3 top-2.5 text-muted-foreground" />
              <input
                type="text"
                value={fileSearch}
                onChange={(e) => setFileSearch(e.target.value)}
                placeholder="Search shared notes & files..."
                className="w-full pl-9 pr-3 py-2 rounded-lg border border-input bg-background text-sm"
              />
            </div>

            <div className="space-y-2">
              {(filesData?.files || []).length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-8">No files shared in this channel yet.</p>
              ) : (
                filesData.files.map((f: any) => (
                  <div key={f.id} className="flex items-center justify-between p-3 rounded-lg border border-border bg-background/50 text-xs">
                    <div className="flex items-center gap-3 min-w-0">
                      <FileText className="h-5 w-5 text-primary shrink-0" />
                      <div className="min-w-0">
                        <div className="font-semibold truncate flex items-center gap-1.5">
                          {f.originalName}
                          {f.isPinned && <Pin className="h-3 w-3 text-amber-500 shrink-0" />}
                        </div>
                        <div className="text-muted-foreground">
                          {(f.fileSize / 1024).toFixed(1)} KB · {new Date(f.createdAt).toLocaleDateString('en-IN')}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {user && ANNOUNCEMENT_ROLES.includes(user.role) && (
                        <button
                          onClick={async () => {
                            await api.patch(`/chat/files/${f.id}/pin`);
                            queryClient.invalidateQueries({ queryKey: ['chat-files', activeChannelId] });
                          }}
                          className="p-1.5 hover:bg-muted rounded"
                          title="Pin file"
                        >
                          <Pin className="h-4 w-4" />
                        </button>
                      )}
                      {(f.mimeType.startsWith('image/') || f.mimeType === 'application/pdf') && (
                        <button onClick={() => setPreviewFile(f)} className="p-1.5 hover:bg-muted rounded text-primary" title="Preview">
                          <Eye className="h-4 w-4" />
                        </button>
                      )}
                      <a href={`/api/chat/files/${f.id}`} className="p-1.5 hover:bg-muted rounded" title="Download">
                        <Download className="h-4 w-4" />
                      </a>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </section>

      {/* Lightbox / In-App PDF Viewer Modal */}
      {previewFile && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4" onClick={() => setPreviewFile(null)}>
          <div className="bg-card rounded-xl max-w-4xl w-full max-h-[90vh] flex flex-col overflow-hidden" onClick={(e) => e.stopPropagation()}>
            <div className="px-4 py-3 border-b border-border flex items-center justify-between">
              <span className="font-semibold text-sm truncate">{previewFile.originalName}</span>
              <button onClick={() => setPreviewFile(null)} className="p-1 hover:bg-muted rounded"><X className="h-4 w-4" /></button>
            </div>
            <div className="flex-1 overflow-auto p-4 flex items-center justify-center bg-muted/20">
              {previewFile.mimeType.startsWith('image/') ? (
                <img src={`/api/chat/files/${previewFile.id}?inline=1`} alt={previewFile.originalName} className="max-h-[75vh] object-contain" />
              ) : (
                <iframe
                  src={`/api/chat/files/${previewFile.id}?inline=1`}
                  title={previewFile.originalName}
                  className="w-full h-[75vh] border-0 rounded"
                />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
