import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '@/stores/authStore';
import { toast } from '@/components/ui/toaster';
import bmsitLogo from '@/assets/bmsit-logo.svg';

export function LoginPage() {
  const [mode, setMode] = useState<'email' | 'usn'>('email');
  const [email, setEmail] = useState('');
  const [usn, setUsn] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const login = useAuthStore((s) => s.login);
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await login(mode === 'email' ? { email, password } : { usn, password });
      navigate('/');
    } catch (err: any) {
      toast({
        title: 'Login failed',
        description: err.response?.data?.error || 'Invalid credentials',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-brand-navy via-primary to-brand-blue p-4">
      <div className="w-full max-w-md bg-white dark:bg-card rounded-xl shadow-2xl p-8 space-y-6">
        <div className="text-center space-y-2">
          <img src={bmsitLogo} alt="BMSIT&M" className="h-16 mx-auto" />
          <h1 className="text-2xl font-bold text-primary">CampusHub</h1>
          <p className="text-sm text-muted-foreground">BMS Institute of Technology &amp; Management</p>
        </div>

        <div className="flex rounded-lg border border-border overflow-hidden">
          <button
            type="button"
            onClick={() => setMode('email')}
            className={`flex-1 py-2 text-sm font-medium transition-colors ${
              mode === 'email' ? 'bg-primary text-white' : 'bg-muted text-muted-foreground hover:bg-muted/80'
            }`}
          >
            Email
          </button>
          <button
            type="button"
            onClick={() => setMode('usn')}
            className={`flex-1 py-2 text-sm font-medium transition-colors ${
              mode === 'usn' ? 'bg-primary text-white' : 'bg-muted text-muted-foreground hover:bg-muted/80'
            }`}
          >
            USN
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'email' ? (
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-foreground">Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                placeholder="student@bmsit.ac.in"
                required
              />
            </div>
          ) : (
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-foreground">USN</label>
              <input
                type="text"
                value={usn}
                onChange={(e) => setUsn(e.target.value)}
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                placeholder="1BY24CS001"
                required
              />
            </div>
          )}

          <div className="space-y-1.5">
            <label className="text-sm font-medium text-foreground">Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              placeholder="••••••••"
              required
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 rounded-md bg-primary text-primary-foreground font-medium text-sm hover:bg-primary/90 disabled:opacity-50 transition-colors"
          >
            {loading ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        <p className="text-center text-xs text-muted-foreground">
          Doddaballapur Main Road, Avalahalli, Yelahanka, Bengaluru - 560119
        </p>
      </div>
    </div>
  );
}
