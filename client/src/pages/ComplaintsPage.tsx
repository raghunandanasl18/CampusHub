import { useState, useRef } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  ShieldCheck,
  Search,
  Send,
  Copy,
  ExternalLink,
  Lock,
  Paperclip,
  FileText,
  Download,
  X,
} from 'lucide-react';
import { api } from '@/lib/api';
import { useAuthStore } from '@/stores/authStore';
import { toast } from '@/components/ui/toaster';
import { cn } from '@/lib/utils';

const REVIEWER_ROLES = ['HOD', 'ADMIN', 'FACULTY'];
const SUBMITTER_ROLES = ['STUDENT', 'CR', 'FACULTY'];

export function ComplaintsPage() {
  const user = useAuthStore((s) => s.user);
  const queryClient = useQueryClient();
  const isReviewer = user ? REVIEWER_ROLES.includes(user.role) : false;
  const canSubmit = user ? SUBMITTER_ROLES.includes(user.role) : false;
  const isStudent = user?.role === 'STUDENT' || user?.role === 'CR';

  const [tab, setTab] = useState<'submit' | 'track' | 'mine' | 'review'>(
    isReviewer && !canSubmit ? 'review' : 'submit'
  );
  const [form, setForm] = useState({
    category: 'ACADEMIC',
    severity: 'MEDIUM',
    title: '',
    description: '',
    targetRole: 'HOD' as 'HOD' | 'FACULTY',
    targetFacultyId: '',
    isAnonymous: true,
  });
  const [attachments, setAttachments] = useState<File[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [issuedCode, setIssuedCode] = useState<string | null>(null);
  const [trackCode, setTrackCode] = useState('');
  const [trackedComplaint, setTrackedComplaint] = useState<any | null>(null);
  const [followUpMsg, setFollowUpMsg] = useState('');

  const { data: masterData } = useQuery({
    queryKey: ['timetable-master'],
    queryFn: async () => (await api.get('/timetable/master')).data,
    enabled: isStudent && tab === 'submit',
  });

  const { data: myComplaints } = useQuery({
    queryKey: ['my-complaints'],
    queryFn: async () => (await api.get('/complaints/mine')).data,
    enabled: tab === 'mine' && canSubmit,
  });

  const { data: reviewComplaints } = useQuery({
    queryKey: ['review-complaints'],
    queryFn: async () => (await api.get('/complaints/review')).data,
    enabled: tab === 'review' && isReviewer,
  });

  const submitMut = useMutation({
    mutationFn: async () => {
      const fd = new FormData();
      fd.append('category', form.category);
      fd.append('severity', form.severity);
      fd.append('title', form.title);
      fd.append('description', form.description);
      fd.append('targetRole', isStudent ? form.targetRole : 'HOD');
      if (isStudent && form.targetRole === 'FACULTY' && form.targetFacultyId) {
        fd.append('targetFacultyId', form.targetFacultyId);
      }
      fd.append('isAnonymous', String(form.isAnonymous));
      for (const f of attachments) fd.append('files', f);
      return (
        await api.post('/complaints', fd, {
          headers: { 'Content-Type': 'multipart/form-data' },
        })
      ).data;
    },
    onSuccess: (res) => {
      setIssuedCode(res.trackingCode);
      setForm({
        category: 'ACADEMIC',
        severity: 'MEDIUM',
        title: '',
        description: '',
        targetRole: 'HOD',
        targetFacultyId: '',
        isAnonymous: true,
      });
      setAttachments([]);
      toast({ title: 'Complaint submitted', description: 'Save your tracking code safely!' });
    },
    onError: (err: any) =>
      toast({ title: 'Submission failed', description: err.response?.data?.error || 'Error', variant: 'destructive' }),
  });

  const lookupTrackingCode = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const { data } = await api.get(`/complaints/track/${encodeURIComponent(trackCode.trim())}`);
      setTrackedComplaint(data.complaint);
    } catch {
      setTrackedComplaint(null);
      toast({ title: 'Not found', description: 'Invalid tracking code.', variant: 'destructive' });
    }
  };

  const sendTrackMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!followUpMsg.trim()) return;
    await api.post(`/complaints/track/${encodeURIComponent(trackCode.trim())}/messages`, { message: followUpMsg });
    setFollowUpMsg('');
    const { data } = await api.get(`/complaints/track/${encodeURIComponent(trackCode.trim())}`);
    setTrackedComplaint(data.complaint);
  };

  const tabs = [
    ...(canSubmit
      ? [
          { id: 'submit', label: 'Submit' },
          { id: 'track', label: 'Track Code' },
          { id: 'mine', label: 'My Complaints' },
        ]
      : []),
    ...(isReviewer ? [{ id: 'review', label: user?.role === 'FACULTY' ? 'Assigned to Faculty' : 'Reviewer Portal' }] : []),
  ];

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <AlertTriangle className="h-6 w-6 text-brand-red" />
            {isReviewer && !canSubmit ? 'Complaints Review Portal' : 'Complaints & Reports'}
          </h1>
          <p className="text-sm text-muted-foreground">
            {isReviewer && !canSubmit
              ? 'Review, investigate, and resolve student & faculty complaints.'
              : 'Safe reporting with optional zero-trace cryptographic anonymity and document/photo uploads.'}
          </p>
        </div>

        {tabs.length > 1 && (
          <div className="flex flex-wrap gap-1 bg-muted p-1 rounded-lg text-xs">
            {tabs.map((t) => (
              <button
                key={t.id}
                onClick={() => setTab(t.id as any)}
                className={cn('px-3 py-1.5 rounded-md font-medium', tab === t.id && 'bg-background shadow-sm text-primary')}
              >
                {t.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Serious Cases Helpline Banner */}
      <div className="bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 rounded-xl p-4 text-xs space-y-1">
        <p className="font-semibold text-red-800 dark:text-red-300">
          For ragging or harassment you can also contact the institute's Anti-Ragging cell or the 24x7 Women Helpline 080-26146852.
        </p>
        <a
          href="https://bmsit.ac.in"
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 text-red-700 dark:text-red-400 underline font-medium"
        >
          Visit BMSIT&amp;M Grievance Portal <ExternalLink className="h-3 w-3" />
        </a>
      </div>

      {/* ── SUBMIT TAB (Students & Faculty only) ──────────────────────────────── */}
      {tab === 'submit' && canSubmit && (
        <div className="bg-card border border-border rounded-xl p-6 space-y-5">
          {issuedCode && (
            <div className="bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-300 dark:border-emerald-800 rounded-xl p-4 space-y-2">
              <div className="font-bold text-sm text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
                <ShieldCheck className="h-4 w-4" /> Save Your Tracking Code (Shown Only Once!)
              </div>
              <p className="text-xs text-muted-foreground">
                We store only a cryptographic hash of this code. Use it in the "Track Code" tab to check status or reply anonymously.
              </p>
              <div className="flex items-center gap-2">
                <code className="px-3 py-1.5 rounded bg-background border font-mono font-bold text-base">
                  {issuedCode}
                </code>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(issuedCode);
                    toast({ title: 'Copied to clipboard' });
                  }}
                  className="p-2 rounded border hover:bg-muted"
                >
                  <Copy className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              submitMut.mutate();
            }}
            className="space-y-4"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-medium">Category</label>
                <select
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm mt-1"
                >
                  <option value="ACADEMIC">Academic</option>
                  <option value="FACILITY">Facility</option>
                  <option value="FACULTY_CONDUCT">Faculty Conduct</option>
                  <option value="HARASSMENT">Harassment</option>
                  <option value="RAGGING">Ragging</option>
                  <option value="OTHER">Other</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-medium">Severity</label>
                <select
                  value={form.severity}
                  onChange={(e) => setForm({ ...form, severity: e.target.value })}
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm mt-1"
                >
                  <option value="LOW">Low</option>
                  <option value="MEDIUM">Medium</option>
                  <option value="HIGH">High</option>
                  <option value="CRITICAL">Critical</option>
                </select>
              </div>
            </div>

            {isStudent && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-medium">Send Complaint To</label>
                  <select
                    value={form.targetRole}
                    onChange={(e) => setForm({ ...form, targetRole: e.target.value as 'HOD' | 'FACULTY', targetFacultyId: '' })}
                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm mt-1"
                  >
                    <option value="HOD">HOD (Head of Department)</option>
                    <option value="FACULTY">Faculty / Teacher</option>
                  </select>
                </div>
                {form.targetRole === 'FACULTY' && (
                  <div>
                    <label className="text-xs font-medium">Select Faculty (Optional)</label>
                    <select
                      value={form.targetFacultyId}
                      onChange={(e) => setForm({ ...form, targetFacultyId: e.target.value })}
                      className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm mt-1"
                    >
                      <option value="">Any / General Faculty</option>
                      {masterData?.faculty?.map((f: any) => (
                        <option key={f.id} value={f.id}>
                          {f.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>
            )}

            <div>
              <label className="text-xs font-medium">Subject / Title</label>
              <input
                required
                minLength={3}
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="Brief summary of the issue"
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm mt-1"
              />
            </div>

            <div>
              <label className="text-xs font-medium">Detailed Description</label>
              <textarea
                required
                minLength={10}
                rows={4}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Provide dates, locations, and details..."
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm mt-1"
              />
            </div>

            {/* File / Photo Attachments */}
            <div className="space-y-2">
              <label className="text-xs font-medium block">Attachments (Documents or Photos, max 5 files · 25 MB each)</label>
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt,.jpg,.jpeg,.png,.webp"
                className="hidden"
                onChange={(e) => {
                  if (e.target.files) {
                    setAttachments((prev) => [...prev, ...Array.from(e.target.files!)].slice(0, 5));
                  }
                }}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-dashed border-border hover:border-primary text-xs font-medium"
              >
                <Paperclip className="h-4 w-4 text-primary" /> Attach Documents / Photos
              </button>
              {attachments.length > 0 && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {attachments.map((f, i) => (
                    <div key={i} className="flex items-center gap-1.5 bg-muted px-2.5 py-1 rounded-md text-xs">
                      <FileText className="h-3.5 w-3.5 text-primary" />
                      <span className="truncate max-w-[160px]">{f.name}</span>
                      <button type="button" onClick={() => setAttachments(attachments.filter((_, idx) => idx !== i))}>
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-muted/40 border border-border rounded-lg p-3 space-y-1.5">
              <div className="flex flex-wrap items-center gap-4 text-sm font-medium">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    checked={form.isAnonymous}
                    onChange={() => setForm({ ...form, isAnonymous: true })}
                  />
                  Submit anonymously
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    checked={!form.isAnonymous}
                    onChange={() => setForm({ ...form, isAnonymous: false })}
                  />
                  Submit with my name
                </label>
              </div>
              {form.isAnonymous && (
                <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                  <Lock className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                  Anonymous means we do not store who you are. No user ID, IP, or User-Agent is saved.
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={submitMut.isPending}
              className="px-5 py-2.5 rounded-lg bg-brand-red text-white text-sm font-medium hover:opacity-90"
            >
              {submitMut.isPending ? 'Submitting...' : 'Submit Complaint'}
            </button>
          </form>
        </div>
      )}

      {/* ── TRACK CODE TAB ────────────────────────────────────────────────────── */}
      {tab === 'track' && canSubmit && (
        <div className="bg-card border border-border rounded-xl p-6 space-y-4">
          <form onSubmit={lookupTrackingCode} className="flex gap-2">
            <input
              required
              value={trackCode}
              onChange={(e) => setTrackCode(e.target.value)}
              placeholder="Enter tracking code (e.g. BMSIT-A1B2-C3D4)"
              className="flex-1 rounded-md border border-input bg-background px-3 py-2 text-sm font-mono uppercase"
            />
            <button type="submit" className="px-4 py-2 rounded-md bg-primary text-primary-foreground text-sm font-medium flex items-center gap-1.5">
              <Search className="h-4 w-4" /> Track
            </button>
          </form>

          {trackedComplaint && (
            <div className="border-t border-border pt-4 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-base">{trackedComplaint.title}</h3>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-primary/10 text-primary">
                  {trackedComplaint.status}
                </span>
              </div>
              <p className="text-sm text-muted-foreground">{trackedComplaint.description}</p>

              {trackedComplaint.attachments?.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {trackedComplaint.attachments.map((att: any) => (
                    <a
                      key={att.id}
                      href={`/api/complaints/files/${att.id}?code=${encodeURIComponent(trackCode.trim())}`}
                      className="flex items-center gap-1.5 px-2.5 py-1.5 rounded border border-border text-xs hover:bg-muted"
                    >
                      <Download className="h-3.5 w-3.5 text-primary" /> {att.originalName}
                    </a>
                  ))}
                </div>
              )}

              <div className="space-y-2">
                <div className="text-xs font-semibold">Case Messages</div>
                {trackedComplaint.messages?.map((m: any) => (
                  <div
                    key={m.id}
                    className={cn(
                      'p-2.5 rounded-lg text-xs',
                      m.senderRole === 'OFFICER' ? 'bg-primary/10 border border-primary/20' : 'bg-muted'
                    )}
                  >
                    <strong>{m.senderRole}:</strong> {m.message}
                  </div>
                ))}
              </div>

              <form onSubmit={sendTrackMessage} className="flex gap-2">
                <input
                  value={followUpMsg}
                  onChange={(e) => setFollowUpMsg(e.target.value)}
                  placeholder="Send a follow-up message anonymously..."
                  className="flex-1 rounded-md border border-input bg-background px-3 py-1.5 text-sm"
                />
                <button type="submit" className="px-3 py-1.5 rounded-md bg-primary text-primary-foreground text-xs font-medium">
                  <Send className="h-3.5 w-3.5" />
                </button>
              </form>
            </div>
          )}
        </div>
      )}

      {/* ── MY COMPLAINTS TAB ─────────────────────────────────────────────────── */}
      {tab === 'mine' && canSubmit && (
        <div className="space-y-3">
          {(myComplaints?.complaints || []).length === 0 ? (
            <div className="bg-card border border-border rounded-xl p-8 text-center text-sm text-muted-foreground">
              No named complaints found. Anonymous complaints are tracked via their tracking code.
            </div>
          ) : (
            myComplaints.complaints.map((c: any) => (
              <div key={c.id} className="bg-card border border-border rounded-xl p-4 space-y-2">
                <div className="flex justify-between items-center">
                  <h3 className="font-semibold text-sm">{c.title}</h3>
                  <span className="text-xs font-semibold px-2 py-0.5 rounded bg-primary/10 text-primary">{c.status}</span>
                </div>
                <p className="text-xs text-muted-foreground">{c.description}</p>
                {c.attachments?.length > 0 && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {c.attachments.map((att: any) => (
                      <a
                        key={att.id}
                        href={`/api/complaints/files/${att.id}`}
                        className="flex items-center gap-1.5 px-2.5 py-1 rounded border border-border text-xs hover:bg-muted"
                      >
                        <Download className="h-3.5 w-3.5 text-primary" /> {att.originalName}
                      </a>
                    ))}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* ── REVIEWER PORTAL (HOD / ADMIN) ─────────────────────────────────────── */}
      {tab === 'review' && isReviewer && (
        <div className="space-y-3">
          {(reviewComplaints?.complaints || []).length === 0 ? (
            <div className="bg-card border border-border rounded-xl p-8 text-center text-sm text-muted-foreground">
              No complaints to review.
            </div>
          ) : (
            reviewComplaints.complaints.map((c: any) => (
              <ReviewerComplaintCard
                key={c.id}
                complaint={c}
                onUpdated={() => queryClient.invalidateQueries({ queryKey: ['review-complaints'] })}
              />
            ))
          )}
        </div>
      )}
    </div>
  );
}

function ReviewerComplaintCard({ complaint, onUpdated }: { complaint: any; onUpdated: () => void }) {
  const [status, setStatus] = useState(complaint.status);
  const [internalNotes, setInternalNotes] = useState(complaint.internalNotes || '');
  const [reply, setReply] = useState('');

  const saveReview = async () => {
    await api.patch(`/complaints/review/${complaint.id}`, { status, internalNotes });
    onUpdated();
    toast({ title: 'Complaint updated' });
  };

  const sendReply = async () => {
    if (!reply.trim()) return;
    await api.post(`/complaints/review/${complaint.id}/messages`, { message: reply });
    setReply('');
    onUpdated();
    toast({ title: 'Reply sent to submitter' });
  };

  return (
    <div className="bg-card border border-border rounded-xl p-4 space-y-3">
      <div className="flex flex-wrap justify-between items-center gap-2">
        <div>
          <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-red-100 text-red-800 mr-2">{complaint.severity}</span>
          <span className="text-xs font-medium text-muted-foreground">{complaint.category}</span>
          <h3 className="font-bold text-sm mt-1">{complaint.title}</h3>
        </div>
        <div className="text-xs text-muted-foreground text-right">
          <div>
            {complaint.isAnonymous
              ? 'Anonymous Submitter'
              : `${complaint.author?.name} (${complaint.author?.usn || complaint.author?.email})`}
          </div>
          <div className="text-[11px] text-primary font-medium">
            To: {complaint.targetRole}
            {complaint.targetFaculty?.name ? ` (${complaint.targetFaculty.name})` : ''}
          </div>
        </div>
      </div>

      <p className="text-xs text-muted-foreground">{complaint.description}</p>

      {complaint.attachments?.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {complaint.attachments.map((att: any) => (
            <a
              key={att.id}
              href={`/api/complaints/files/${att.id}`}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded border border-border text-xs hover:bg-muted"
            >
              <Download className="h-3.5 w-3.5 text-primary" /> {att.originalName}
            </a>
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <select value={status} onChange={(e) => setStatus(e.target.value)} className="rounded border border-input bg-background px-2 py-1 text-xs">
          <option value="RECEIVED">RECEIVED</option>
          <option value="IN_REVIEW">IN_REVIEW</option>
          <option value="ACTION_TAKEN">ACTION_TAKEN</option>
          <option value="CLOSED">CLOSED</option>
        </select>
        <input
          value={internalNotes}
          onChange={(e) => setInternalNotes(e.target.value)}
          placeholder="Internal reviewer notes (hidden from submitter)"
          className="rounded border border-input bg-background px-2 py-1 text-xs"
        />
      </div>

      <div className="flex justify-end">
        <button onClick={saveReview} className="px-3 py-1 rounded bg-primary text-primary-foreground text-xs font-medium">
          Save Status &amp; Notes
        </button>
      </div>

      {complaint.messages?.length > 0 && (
        <div className="space-y-1 border-t border-border pt-2">
          {complaint.messages.map((m: any) => (
            <div key={m.id} className="text-xs bg-muted/40 p-2 rounded">
              <strong>{m.senderRole}:</strong> {m.message}
            </div>
          ))}
        </div>
      )}

      <div className="flex gap-2">
        <input
          value={reply}
          onChange={(e) => setReply(e.target.value)}
          placeholder="Send message to submitter..."
          className="flex-1 rounded border border-input bg-background px-2 py-1 text-xs"
        />
        <button onClick={sendReply} className="px-3 py-1 rounded bg-secondary text-secondary-foreground text-xs font-medium">
          Send
        </button>
      </div>
    </div>
  );
}
