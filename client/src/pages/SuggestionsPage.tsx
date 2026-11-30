import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Lightbulb, ThumbsUp, Plus, MessageSquare, CheckCircle2 } from 'lucide-react';
import { api } from '@/lib/api';
import { useAuthStore } from '@/stores/authStore';
import { toast } from '@/components/ui/toaster';
import { cn } from '@/lib/utils';

const STAFF_ROLES = ['FACULTY', 'TIMETABLE_COMMITTEE', 'HOD', 'ADMIN'];
const CATEGORIES = ['Academic', 'Campus', 'Library', 'Canteen', 'Hostel', 'Labs'];

export function SuggestionsPage() {
  const user = useAuthStore((s) => s.user);
  const queryClient = useQueryClient();
  const isStaff = user ? STAFF_ROLES.includes(user.role) : false;

  const [sort, setSort] = useState<'top' | 'recent'>('top');
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ category: 'Academic', title: '', description: '', isAnonymous: false });
  const [replyingId, setReplyingId] = useState<string | null>(null);
  const [staffStatus, setStaffStatus] = useState('UNDER_REVIEW');
  const [staffReply, setStaffReply] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['suggestions', sort],
    queryFn: async () => (await api.get('/suggestions', { params: { sort } })).data,
  });

  const createMut = useMutation({
    mutationFn: async () => (await api.post('/suggestions', form)).data,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['suggestions'] });
      setForm({ category: 'Academic', title: '', description: '', isAnonymous: false });
      setShowForm(false);
      toast({ title: 'Suggestion submitted!' });
    },
    onError: (err: any) => toast({ title: 'Error', description: err.response?.data?.error || 'Failed', variant: 'destructive' }),
  });

  const upvoteMut = useMutation({
    mutationFn: async (id: string) => (await api.post(`/suggestions/${id}/upvote`)).data,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['suggestions'] }),
  });

  const updateStatusMut = useMutation({
    mutationFn: async (id: string) =>
      (await api.patch(`/suggestions/${id}/status`, { status: staffStatus, staffReply })).data,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['suggestions'] });
      setReplyingId(null);
      setStaffReply('');
      toast({ title: 'Suggestion status updated' });
    },
  });

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Lightbulb className="h-6 w-6 text-amber-500" />
            Suggestion Box
          </h1>
          <p className="text-sm text-muted-foreground">Propose ideas for BMSIT&amp;M CSE and upvote community requests.</p>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex bg-muted p-0.5 rounded-lg text-xs">
            <button
              onClick={() => setSort('top')}
              className={cn('px-3 py-1.5 rounded-md font-medium', sort === 'top' && 'bg-background shadow-sm text-primary')}
            >
              Top
            </button>
            <button
              onClick={() => setSort('recent')}
              className={cn('px-3 py-1.5 rounded-md font-medium', sort === 'recent' && 'bg-background shadow-sm text-primary')}
            >
              Recent
            </button>
          </div>
          <button
            onClick={() => setShowForm(!showForm)}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-primary text-primary-foreground text-xs font-medium"
          >
            <Plus className="h-4 w-4" /> New Idea
          </button>
        </div>
      </div>

      {showForm && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createMut.mutate();
          }}
          className="bg-card border border-border rounded-xl p-5 space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-medium">Category</label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm mt-1"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs font-medium">Title</label>
              <input
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="Short summary of your suggestion"
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm mt-1"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-medium">Description</label>
            <textarea
              required
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Describe the improvement and why it helps..."
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm mt-1"
            />
          </div>

          <div className="flex items-center justify-between">
            <label className="flex items-center gap-2 text-xs cursor-pointer">
              <input
                type="checkbox"
                checked={form.isAnonymous}
                onChange={(e) => setForm({ ...form, isAnonymous: e.target.checked })}
              />
              Post anonymously
            </label>
            <div className="flex gap-2">
              <button type="button" onClick={() => setShowForm(false)} className="px-3 py-1.5 rounded-md border text-xs">
                Cancel
              </button>
              <button type="submit" disabled={createMut.isPending} className="px-4 py-1.5 rounded-md bg-primary text-primary-foreground text-xs font-medium">
                Submit
              </button>
            </div>
          </div>
        </form>
      )}

      {isLoading ? (
        <p className="text-center text-muted-foreground py-8">Loading suggestions...</p>
      ) : (data?.suggestions?.length ?? 0) === 0 ? (
        <div className="bg-card border border-border rounded-xl p-10 text-center text-muted-foreground text-sm">
          No suggestions yet. Be the first to share an idea!
        </div>
      ) : (
        <div className="space-y-3">
          {data.suggestions.map((s: any) => (
            <div key={s.id} className="bg-card border border-border rounded-xl p-4 flex gap-4">
              <button
                onClick={() => upvoteMut.mutate(s.id)}
                className={cn(
                  'flex flex-col items-center justify-center px-3 py-2 rounded-lg border min-w-[56px] h-fit transition-colors',
                  s.hasUpvoted
                    ? 'border-primary bg-primary/10 text-primary'
                    : 'border-border hover:bg-muted text-muted-foreground'
                )}
              >
                <ThumbsUp className="h-4 w-4" />
                <span className="text-xs font-bold mt-1">{s.upvoteCount}</span>
              </button>

              <div className="flex-1 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] px-2 py-0.5 rounded bg-muted font-medium">{s.category}</span>
                    <span
                      className={cn(
                        'text-[11px] px-2 py-0.5 rounded font-semibold',
                        s.status === 'DONE' || s.status === 'ACCEPTED'
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                          : s.status === 'DECLINED'
                          ? 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300'
                          : 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300'
                      )}
                    >
                      {s.status.replace('_', ' ')}
                    </span>
                  </div>
                  <span className="text-[11px] text-muted-foreground">
                    by {s.authorName} · {new Date(s.createdAt).toLocaleDateString('en-IN')}
                  </span>
                </div>

                <h3 className="font-semibold text-base">{s.title}</h3>
                <p className="text-sm text-muted-foreground">{s.description}</p>

                {s.staffReply && (
                  <div className="bg-primary/5 border border-primary/20 rounded-lg p-3 text-xs space-y-1">
                    <div className="font-semibold text-primary flex items-center gap-1">
                      <CheckCircle2 className="h-3.5 w-3.5" /> Official Response
                    </div>
                    <p>{s.staffReply}</p>
                  </div>
                )}

                {isStaff && (
                  <div>
                    {replyingId === s.id ? (
                      <div className="mt-2 p-3 border border-border rounded-lg space-y-2 bg-muted/30">
                        <div className="flex gap-2">
                          <select
                            value={staffStatus}
                            onChange={(e) => setStaffStatus(e.target.value)}
                            className="rounded border border-input bg-background px-2 py-1 text-xs"
                          >
                            <option value="NEW">NEW</option>
                            <option value="UNDER_REVIEW">UNDER REVIEW</option>
                            <option value="ACCEPTED">ACCEPTED</option>
                            <option value="DONE">DONE</option>
                            <option value="DECLINED">DECLINED</option>
                          </select>
                          <input
                            value={staffReply}
                            onChange={(e) => setStaffReply(e.target.value)}
                            placeholder="Public reply..."
                            className="flex-1 rounded border border-input bg-background px-2 py-1 text-xs"
                          />
                        </div>
                        <div className="flex gap-2 justify-end">
                          <button onClick={() => setReplyingId(null)} className="text-xs px-2 py-1">Cancel</button>
                          <button
                            onClick={() => updateStatusMut.mutate(s.id)}
                            className="text-xs px-3 py-1 rounded bg-primary text-primary-foreground"
                          >
                            Save
                          </button>
                        </div>
                      </div>
                    ) : (
                      <button
                        onClick={() => {
                          setReplyingId(s.id);
                          setStaffStatus(s.status);
                          setStaffReply(s.staffReply || '');
                        }}
                        className="text-xs text-primary hover:underline flex items-center gap-1 mt-1"
                      >
                        <MessageSquare className="h-3 w-3" /> Update Status / Reply
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
