import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { toast } from 'sonner';
import { getStoredAppUser, setStoredAppUser, AppUserRole } from '@/lib/appAuth';
import { getAPIBaseURL } from '@/lib/config';

export default function LoginPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<AppUserRole>('student');
  const [loading, setLoading] = useState(true);
  const [storedUser, setStoredUser] = useState<any>(null);
  const [isLogin, setIsLogin] = useState(true);

  useEffect(() => {
    const stored = getStoredAppUser();
    if (stored) {
      setStoredUser(stored);
      setEmail(stored.email);
      setRole(stored.role);
    }
    setLoading(false);
  }, []);

  const handleLogin = async () => {
    if (!email.trim() || (!storedUser && !password.trim())) {
      toast.error('Please fill in all fields.');
      return;
    }

    // If user is already logged in, just switch role
    if (storedUser) {
      setStoredAppUser({ email: email.trim(), role });
      navigate(role === 'teacher' ? '/teacher' : '/student');
      return;
    }

    // Otherwise, authenticate with backend
    setLoading(true);
    try {
      const endpoint = isLogin ? '/api/v1/auth/login' : '/api/v1/auth/register';
      const payload = isLogin
        ? { email: email.trim(), password }
        : { email: email.trim(), password, full_name: email.split('@')[0], role };
      const backendUrl = getAPIBaseURL();

      const response = await fetch(`${backendUrl}${endpoint}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || data.message || 'Authentication failed');
      }

      if (isLogin) {
        // Store auth token and user info
        localStorage.setItem('auth_token', data.access_token);
        setStoredAppUser({ email: email.trim(), role });
        toast.success('Login successful!');
        navigate(role === 'teacher' ? '/teacher' : '/student');
      } else {
        toast.success('Registration successful! Please login.');
        setIsLogin(true);
      }
    } catch (error: any) {
      const message =
        error?.message === 'Failed to fetch'
          ? `Cannot connect to backend at ${getAPIBaseURL()}. Make sure the backend server is running and accessible.`
          : error.message || 'Authentication failed';
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('auth_token');
    localStorage.removeItem('smartattend_app_user');
    setStoredUser(null);
    setEmail('');
    setPassword('');
    setRole('student');
    toast.success('Logged out successfully');
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 text-white flex items-center justify-center">
        <div>Loading...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-white flex items-center justify-center px-4 py-10">
      <Card className="w-full max-w-2xl bg-slate-900/90 border border-slate-700 shadow-xl">
        <CardHeader className="pb-0">
          <CardTitle className="text-3xl">Welcome to SmartAttend</CardTitle>
          <p className="text-slate-400 mt-2">
            {storedUser ? 'Switch role or continue with your current account' : (isLogin ? 'Sign in to your account' : 'Create a new account')}
          </p>
          {storedUser && (
            <div className="mt-4 p-3 bg-slate-800 rounded-lg border border-slate-600">
              <p className="text-sm text-slate-300">
                Currently logged in as: <span className="font-semibold text-white">{storedUser.email}</span>
                <span className="ml-2 capitalize">({storedUser.role})</span>
              </p>
            </div>
          )}
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => setRole('student')}
              className={`rounded-2xl border p-4 text-left transition ${
                role === 'student'
                  ? 'border-blue-500 bg-blue-500/10 text-white'
                  : 'border-slate-700 bg-slate-800 text-slate-300 hover:border-slate-500'
              }`}
            >
              <Badge className="bg-blue-500/20 text-blue-300 border-blue-500/30 mb-2">Student</Badge>
              <p className="font-semibold text-lg">Student Access</p>
              <p className="text-sm text-slate-400 mt-1">Attend classes, join sessions, and get attendance marked.</p>
            </button>
            <button
              type="button"
              onClick={() => setRole('teacher')}
              className={`rounded-2xl border p-4 text-left transition ${
                role === 'teacher'
                  ? 'border-emerald-500 bg-emerald-500/10 text-white'
                  : 'border-slate-700 bg-slate-800 text-slate-300 hover:border-slate-500'
              }`}
            >
              <Badge className="bg-emerald-500/20 text-emerald-300 border-emerald-500/30 mb-2">Teacher</Badge>
              <p className="font-semibold text-lg">Teacher Access</p>
              <p className="text-sm text-slate-400 mt-1">Manage sessions and view student attendance performance.</p>
            </button>
          </div>

          <div className="space-y-2">
            <label className="block text-sm text-slate-400">Email address</label>
            <Input
              type="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="bg-slate-900 border-slate-700 text-white"
            />
          </div>

          {!storedUser && (
            <div className="space-y-2">
              <label className="block text-sm text-slate-400">Password</label>
              <Input
                type="password"
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="bg-slate-900 border-slate-700 text-white"
              />
            </div>
          )}

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm text-slate-400">Selected role:</p>
              <p className="font-semibold text-white capitalize">{role}</p>
            </div>
            <div className="flex gap-2">
              {storedUser && (
                <Button
                  variant="outline"
                  onClick={handleLogout}
                  className="border-slate-600 text-slate-300 hover:bg-slate-800"
                >
                  Logout
                </Button>
              )}
              <Button className="w-full sm:w-auto bg-blue-600 hover:bg-blue-500 text-white" onClick={handleLogin}>
                {storedUser ? 'Switch Role' : (isLogin ? 'Sign In' : 'Create Account')}
              </Button>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-700 bg-slate-950/80 p-4 text-slate-300">
            <p className="text-sm">
              {storedUser
                ? 'You can switch between student and teacher roles, or logout to sign in with a different account.'
                : 'This login is a front-end access flow for the student and teacher dashboards. Once signed in, students can attend sessions and mark attendance. Teachers can manage sessions and review attendance performance.'
              }
            </p>
          </div>

          {!storedUser && (
            <div className="text-center">
              <button
                type="button"
                onClick={() => setIsLogin(!isLogin)}
                className="text-blue-400 hover:text-blue-300 text-sm"
              >
                {isLogin ? "Don't have an account? Sign up" : 'Already have an account? Sign in'}
              </button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

