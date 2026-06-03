import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { client, makeAuthenticatedRequest } from '../lib/api';
import { getStoredAppUser, clearStoredAppUser } from '../lib/appAuth';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Progress } from '@/components/ui/progress';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { toast } from 'sonner';
import {
  Eye, LogOut, Plus, Users, BarChart3, Clock, CheckCircle,
  AlertTriangle, XCircle, RefreshCw, User, Trash2, Pencil,
} from 'lucide-react';

export default function TeacherDashboard() {
  const navigate = useNavigate();
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [sessions, setSessions] = useState<any[]>([]);
  const [selectedSession, setSelectedSession] = useState<any>(null);
  const [sessionStats, setSessionStats] = useState<any[]>([]);
  const [statsLoading, setStatsLoading] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [newSession, setNewSession] = useState<any>({
    title: '',
    description: '',
    duration_minutes: 60,
    check_interval_seconds: 10,
    video_url: '',
    scheduled_quizzes: [],
    // To update dialog: make DialogHeader fixed/sticky at top, DialogContent scrollable (overflow-y-auto), and
    // footer (with Create Session button) fixed/sticky at bottom so the button is always visible regardless of scroll.
    // All layout changes should be made in the Dialog JSX, not here.
  });
  const [newQuiz, setNewQuiz] = useState({
    question: '',
    options: '',
    correctIndex: 0,
    timestampSeconds: 0,
    topic: '',
    type: 'attention',
  });
  const [manageQuizzesOpen, setManageQuizzesOpen] = useState(false);
  const [sessionQuizzesDraft, setSessionQuizzesDraft] = useState<any[]>([]);
  const [manageQuizForm, setManageQuizForm] = useState({
    question: '',
    options: '',
    correctIndex: 0,
    timestampSeconds: 0,
    topic: '',
    type: 'attention',
  });
  const [manageQuizEditIndex, setManageQuizEditIndex] = useState<number | null>(null);
  const [savingQuizzes, setSavingQuizzes] = useState(false);

  useEffect(() => {
    const checkAuth = async () => {
      const storedUser = getStoredAppUser();
      if (storedUser && storedUser.role === 'teacher') {
        setUser(storedUser);
      } else {
        navigate('/login');
      }
      setLoading(false);
    };
    checkAuth();
  }, [navigate]);

  // Load sessions
  useEffect(() => {
    if (!user) return;
    loadSessions();
  }, [user]);

  useEffect(() => {
    setManageQuizzesOpen(false);
  }, [selectedSession?.id]);

  const loadSessions = async () => {
    try {
      const res = await makeAuthenticatedRequest(
        '/api/v1/entities/class_sessions?sort=-created_at&limit=50',
        'GET'
      );
      setSessions(res?.items || []);
    } catch (err) {
      console.error('Error loading sessions:', err);
    }
  };

  const isValidVideoUrl = (value: string) => {
    if (!value.trim()) return true;
    try {
      const url = new URL(value.trim());
      const allowedSchemes = ['http:', 'https:'];
      const youtubePatterns = [/youtube\.com\//i, /youtu\.be\//i];
      const validVideoExtension = /\.(mp4|webm|ogg)$/i;
      const isYoutube = youtubePatterns.some((pattern) => pattern.test(url.href));
      return allowedSchemes.includes(url.protocol) && (isYoutube || validVideoExtension.test(url.pathname));
    } catch (error) {
      return false;
    }
  };

  const getYoutubeVideoId = (value: string) => {
    try {
      const url = new URL(value.trim());
      const hostname = url.hostname.toLowerCase();
      if (hostname.includes('youtu.be')) {
        return url.pathname.slice(1);
      }
      if (hostname.includes('youtube.com')) {
        const videoId = url.searchParams.get('v');
        if (videoId) return videoId;
        const parts = url.pathname.split('/');
        const embedIndex = parts.indexOf('embed');
        if (embedIndex !== -1 && parts[embedIndex + 1]) {
          return parts[embedIndex + 1];
        }
      }
    } catch {
      return null;
    }
    return null;
  };

  const previewVideoId = useMemo(() => getYoutubeVideoId(newSession.video_url), [newSession.video_url]);
  const previewIsVideoFile = useMemo(() => {
    try {
      if (!newSession.video_url.trim()) return false;
      const url = new URL(newSession.video_url.trim());
      return /\.(mp4|webm|ogg)$/i.test(url.pathname);
    } catch {
      return false;
    }
  }, [newSession.video_url]);

  const handleCreateSession = async () => {
    if (!newSession.title.trim()) {
      toast.error('Please enter a session title');
      return;
    }
    if (newSession.video_url && !isValidVideoUrl(newSession.video_url)) {
      toast.error('Please enter a valid YouTube or video URL (http/https)');
      return;
    }
    try {
      await makeAuthenticatedRequest(
        '/api/v1/entities/class_sessions',
        'POST',
        {
          title: newSession.title,
          description: newSession.description || null,
          duration_minutes: newSession.duration_minutes,
          check_interval_seconds: newSession.check_interval_seconds,
          video_url: newSession.video_url || null,
          scheduled_quizzes: newSession.scheduled_quizzes,
          status: 'active',
        }
      );
      toast.success('Session created!');
      setCreateOpen(false);
      setNewSession({ title: '', description: '', duration_minutes: 60, check_interval_seconds: 10, video_url: '', scheduled_quizzes: [] });
      setNewQuiz({ question: '', options: '', correctIndex: 0, timestampSeconds: 0, topic: '', type: 'attention' });
      loadSessions();
    } catch (err: any) {
      console.error('Session creation error:', err);
      toast.error(err?.data?.detail || 'Failed to create session');
    }
  };

  const handleAddQuiz = () => {
    if (!newQuiz.question.trim() || !newQuiz.options.trim()) {
      toast.error('Please enter a question and options');
      return;
    }

    const options = newQuiz.options.split(',').map((option) => option.trim()).filter(Boolean);
    if (options.length < 2) {
      toast.error('Please provide at least two options separated by commas');
      return;
    }
    if (newQuiz.correctIndex < 0 || newQuiz.correctIndex >= options.length) {
      toast.error('Correct index must be between 0 and the number of options minus 1');
      return;
    }

    setNewSession((prev: any) => ({
      ...prev,
      scheduled_quizzes: [
        ...(prev.scheduled_quizzes || []),
        {
          question: newQuiz.question,
          options,
          correctIndex: newQuiz.correctIndex,
          timestampSeconds: newQuiz.timestampSeconds,
          type: newQuiz.type,
          topic: newQuiz.topic || undefined,
        },
      ],
    }));

    setNewQuiz({ question: '', options: '', correctIndex: 0, timestampSeconds: 0, topic: '', type: 'attention' });
  };

  const handleRemoveQuiz = (index: number) => {
    setNewSession((prev: any) => ({
      ...prev,
      scheduled_quizzes: (prev.scheduled_quizzes || []).filter((_: any, i: number) => i !== index),
    }));
  };

  const openManageQuizzes = () => {
    if (!selectedSession) return;
    setSessionQuizzesDraft(
      [...(selectedSession.scheduled_quizzes || [])].map((q: any) => ({ ...q }))
    );
    setManageQuizForm({
      question: '',
      options: '',
      correctIndex: 0,
      timestampSeconds: 0,
      topic: '',
      type: 'attention',
    });
    setManageQuizEditIndex(null);
    setManageQuizzesOpen(true);
  };

  const handleManageQuizAddOrUpdate = () => {
    if (!manageQuizForm.question.trim() || !manageQuizForm.options.trim()) {
      toast.error('Please enter a question and options');
      return;
    }
    const options = manageQuizForm.options.split(',').map((o) => o.trim()).filter(Boolean);
    if (options.length < 2) {
      toast.error('Please provide at least two options separated by commas');
      return;
    }
    if (manageQuizForm.correctIndex < 0 || manageQuizForm.correctIndex >= options.length) {
      toast.error('Correct index must be between 0 and the number of options minus 1');
      return;
    }
    const entry = {
      question: manageQuizForm.question.trim(),
      options,
      correctIndex: manageQuizForm.correctIndex,
      timestampSeconds: manageQuizForm.timestampSeconds,
      type: manageQuizForm.type,
      topic: manageQuizForm.topic.trim() || undefined,
    };
    if (manageQuizEditIndex !== null) {
      setSessionQuizzesDraft((prev) =>
        prev.map((q, i) => (i === manageQuizEditIndex ? entry : q))
      );
    } else {
      setSessionQuizzesDraft((prev) => [...prev, entry]);
    }
    setManageQuizForm({
      question: '',
      options: '',
      correctIndex: 0,
      timestampSeconds: 0,
      topic: '',
      type: 'attention',
    });
    setManageQuizEditIndex(null);
  };

  const handleRemoveDraftQuiz = (index: number) => {
    setSessionQuizzesDraft((prev) => prev.filter((_, i) => i !== index));
    if (manageQuizEditIndex === index) {
      setManageQuizEditIndex(null);
      setManageQuizForm({
        question: '',
        options: '',
        correctIndex: 0,
        timestampSeconds: 0,
        topic: '',
        type: 'attention',
      });
    }
  };

  const startEditDraftQuiz = (index: number) => {
    const q = sessionQuizzesDraft[index];
    if (!q) return;
    setManageQuizForm({
      question: q.question,
      options: Array.isArray(q.options) ? q.options.join(', ') : '',
      correctIndex: q.correctIndex ?? 0,
      timestampSeconds: q.timestampSeconds ?? 0,
      topic: q.topic || '',
      type: q.type || 'attention',
    });
    setManageQuizEditIndex(index);
  };

  const handleSaveSessionQuizzes = async () => {
    if (!selectedSession) return;
    setSavingQuizzes(true);
    try {
      const updated = await makeAuthenticatedRequest(
        `/api/v1/entities/class_sessions/${selectedSession.id}`,
        'PUT',
        { scheduled_quizzes: sessionQuizzesDraft }
      );
      toast.success('Session quizzes updated');
      setManageQuizzesOpen(false);
      setSelectedSession(updated);
      setSessions((prev) => prev.map((s) => (s.id === updated.id ? { ...s, ...updated } : s)));
    } catch (err: any) {
      toast.error(err?.data?.detail || 'Failed to update quizzes');
    } finally {
      setSavingQuizzes(false);
    }
  };

  const handleDeleteSession = async (id: number) => {
    try {
      await makeAuthenticatedRequest(
        `/api/v1/entities/class_sessions/${id}`,
        'DELETE'
      );
      toast.success('Session deleted');
      if (selectedSession?.id === id) {
        setSelectedSession(null);
        setSessionStats([]);
      }
      loadSessions();
    } catch (err) {
      toast.error('Failed to delete session');
    }
  };

  const handleViewStats = async (session: any) => {
    setSelectedSession(session);
    setStatsLoading(true);
    try {
      const res = await makeAuthenticatedRequest(
        `/api/v1/attendance/session-stats/${session.id}`,
        'GET'
      );
      setSessionStats(Array.isArray(res) ? res : res?.data || []);
    } catch (err) {
      console.error('Error loading stats:', err);
      setSessionStats([]);
    } finally {
      setStatsLoading(false);
    }
  };

  const handleRefreshStats = () => {
    if (selectedSession) handleViewStats(selectedSession);
  };

  const handleEndSession = async (session: any) => {
    try {
      await makeAuthenticatedRequest(
        `/api/v1/entities/class_sessions/${session.id}`,
        'PUT',
        { status: 'completed' }
      );
      toast.success('Session ended');
      loadSessions();
      if (selectedSession?.id === session.id) {
        setSelectedSession({ ...selectedSession, status: 'completed' });
      }
    } catch (err) {
      toast.error('Failed to end session');
    }
  };

  const handleLogout = async () => {
    await client.auth.logout();
  };

  const getStatusColor = (status?: string) => {
    switch (status) {
      case 'active':
        return 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30';
      case 'completed':
        return 'bg-slate-500/20 text-slate-300 border-slate-500/30';
      default:
        return 'bg-blue-500/20 text-blue-300 border-blue-500/30';
    }
  };

  const getAttendanceStatusIcon = (status?: string) => {
    switch (status) {
      case 'present':
        return <CheckCircle className="w-4 h-4 text-emerald-400" />;
      case 'partial':
        return <AlertTriangle className="w-4 h-4 text-amber-400" />;
      case 'absent':
        return <XCircle className="w-4 h-4 text-red-400" />;
      default:
        return <Clock className="w-4 h-4 text-slate-400" />;
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-white">
      {/* Header */}
      <header className="border-b border-slate-800 bg-slate-950/80 backdrop-blur-sm sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center">
              <Eye className="w-4 h-4 text-white" />
            </div>
            <span className="font-bold text-lg">SmartAttend</span>
            <Badge className="bg-purple-500/20 text-purple-300 border-purple-500/30">Teacher</Badge>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 text-slate-400">
              <User className="w-4 h-4" />
              <span className="text-sm hidden sm:inline">{user?.email || 'Teacher'}</span>
            </div>
            <Button
              variant="outline"
              size="sm"
              className="border-slate-700 text-slate-300 hover:bg-slate-800 hover:text-white"
              onClick={() => navigate('/student')}
            >
              Student View
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="border-slate-700 text-slate-300 hover:bg-slate-800 hover:text-white"
              onClick={handleLogout}
            >
              <LogOut className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-6">
        <div className="grid lg:grid-cols-3 gap-6">
          {/* Left: Sessions List */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold">Class Sessions</h2>
              <Dialog open={createOpen} onOpenChange={setCreateOpen}>
                <DialogTrigger asChild>
                  <Button size="sm" className="bg-blue-600 hover:bg-blue-500 text-white">
                    <Plus className="w-4 h-4 mr-1" />
                    New Session
                  </Button>
                </DialogTrigger>
                <DialogContent className="bg-slate-900 border-slate-700 text-white flex flex-col max-h-[90vh] gap-0 overflow-hidden p-0 sm:max-w-lg">
                  <DialogHeader className="shrink-0 space-y-0 px-6 pt-6 pb-3 pr-12 text-left">
                    <DialogTitle className="text-white">Create Class Session</DialogTitle>
                  </DialogHeader>
                  <div className="min-h-0 flex-1 overflow-y-auto overscroll-y-contain px-6 py-1 space-y-4">
                    <div>
                      <label className="text-sm text-slate-400 mb-1 block">Title</label>
                      <Input
                        placeholder="e.g. Mathematics 101"
                        value={newSession.title}
                        onChange={(e) => setNewSession({ ...newSession, title: e.target.value })}
                        className="bg-slate-800 border-slate-700 text-white"
                      />
                    </div>
                    <div>
                      <label className="text-sm text-slate-400 mb-1 block">Description</label>
                      <Textarea
                        placeholder="Optional description..."
                        value={newSession.description}
                        onChange={(e) => setNewSession({ ...newSession, description: e.target.value })}
                        className="bg-slate-800 border-slate-700 text-white"
                      />
                    </div>
                    <div>
                      <label className="text-sm text-slate-400 mb-1 block">Video URL</label>
                      <Input
                        placeholder="https://youtu.be/abc123 or https://example.com/video.mp4"
                        value={newSession.video_url}
                        onChange={(e) => setNewSession({ ...newSession, video_url: e.target.value })}
                        className="bg-slate-800 border-slate-700 text-white"
                      />
                      <p className="text-xs text-slate-500 mt-1">
                        Optional: set a session video URL for timed quizzes. YouTube or direct video links work best.
                      </p>
                      {newSession.video_url.trim() && (
                        <div className="mt-3 rounded-xl border border-slate-700 bg-slate-950/80 p-3">
                          <p className="text-sm font-medium text-slate-200 mb-2">Video preview</p>
                          {isValidVideoUrl(newSession.video_url) ? (
                            previewVideoId ? (
                              <div className="relative aspect-video overflow-hidden rounded-lg bg-black">
                                <iframe
                                  className="absolute inset-0 w-full h-full"
                                  src={`https://www.youtube.com/embed/${previewVideoId}?rel=0&modestbranding=1`}
                                  title="YouTube preview"
                                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                                  allowFullScreen
                                />
                              </div>
                            ) : previewIsVideoFile ? (
                              <video
                                controls
                                className="w-full aspect-video rounded-lg bg-black"
                                src={newSession.video_url.trim()}
                              />
                            ) : (
                              <div className="rounded-lg border border-slate-700 bg-slate-900 p-3 text-slate-300">
                                Link looks valid but cannot preview this format. The session will still save the URL.
                              </div>
                            )
                          ) : (
                            <div className="rounded-lg border border-red-500 bg-red-500/10 p-3 text-red-300">
                              Invalid video URL. Please use a valid YouTube or direct video link.
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="text-sm text-slate-400 mb-1 block">Duration (min)</label>
                        <Input
                          type="number"
                          value={newSession.duration_minutes}
                          onChange={(e) => setNewSession({ ...newSession, duration_minutes: parseInt(e.target.value) || 60 })}
                          className="bg-slate-800 border-slate-700 text-white"
                        />
                      </div>
                      <div>
                        <label className="text-sm text-slate-400 mb-1 block">Check Interval (s)</label>
                        <Input
                          type="number"
                          value={newSession.check_interval_seconds}
                          onChange={(e) =>
                            setNewSession({ ...newSession, check_interval_seconds: parseInt(e.target.value) || 10 })
                          }
                          className="bg-slate-800 border-slate-700 text-white"
                        />
                      </div>
                    </div>

                    <div className="space-y-3 pt-4 border-t border-slate-700">
                      <div className="text-sm text-slate-300">Add timed quiz questions to this session</div>
                      <div className="grid gap-3">
                        <Input
                          placeholder="Question text"
                          value={newQuiz.question}
                          onChange={(e) => setNewQuiz({ ...newQuiz, question: e.target.value })}
                          className="bg-slate-800 border-slate-700 text-white"
                        />
                        <Input
                          placeholder="Options (comma separated)"
                          value={newQuiz.options}
                          onChange={(e) => setNewQuiz({ ...newQuiz, options: e.target.value })}
                          className="bg-slate-800 border-slate-700 text-white"
                        />
                        <div className="grid grid-cols-3 gap-3">
                          <Input
                            type="number"
                            placeholder="Correct index"
                            value={newQuiz.correctIndex}
                            onChange={(e) => setNewQuiz({ ...newQuiz, correctIndex: parseInt(e.target.value) || 0 })}
                            className="bg-slate-800 border-slate-700 text-white"
                          />
                          <Input
                            type="number"
                            placeholder="Timestamp (seconds)"
                            value={newQuiz.timestampSeconds}
                            onChange={(e) => setNewQuiz({ ...newQuiz, timestampSeconds: parseInt(e.target.value) || 0 })}
                            className="bg-slate-800 border-slate-700 text-white"
                          />
                          <Input
                            placeholder="Topic"
                            value={newQuiz.topic}
                            onChange={(e) => setNewQuiz({ ...newQuiz, topic: e.target.value })}
                            className="bg-slate-800 border-slate-700 text-white"
                          />
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                          <select
                            value={newQuiz.type}
                            onChange={(e) => setNewQuiz({ ...newQuiz, type: e.target.value })}
                            className="bg-slate-800 border border-slate-700 text-white rounded-lg px-3 py-2"
                          >
                            <option value="attention">Attention</option>
                            <option value="math">Math</option>
                            <option value="action">Action</option>
                          </select>
                          <Button
                            variant="outline"
                            className="w-full text-white border-slate-700 hover:bg-slate-800"
                            onClick={handleAddQuiz}
                          >
                            Add Quiz
                          </Button>
                        </div>
                      </div>

                      {(newSession.scheduled_quizzes || []).length > 0 && (
                        <div className="space-y-2">
                          <p className="text-sm text-slate-300">Scheduled quizzes</p>
                          {newSession.scheduled_quizzes.map((quiz: any, index: number) => (
                            <div key={index} className="rounded-xl border border-slate-700 bg-slate-900 p-3 flex items-start justify-between gap-3">
                              <div className="min-w-0">
                                <p className="text-sm text-white font-medium truncate">{quiz.question}</p>
                                <p className="text-xs text-slate-500">{quiz.timestampSeconds}s · {quiz.topic || 'No topic'} · {quiz.type}</p>
                              </div>
                              <Button
                                size="sm"
                                variant="outline"
                                className="border-red-500/30 text-red-300 hover:bg-red-500/10 hover:text-red-200 h-8 text-xs"
                                onClick={() => handleRemoveQuiz(index)}
                              >
                                Remove
                              </Button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="shrink-0 border-t border-slate-800 bg-slate-900 px-6 py-4">
                    <Button className="w-full bg-blue-600 hover:bg-blue-500 text-white" onClick={handleCreateSession}>
                      Create Session
                    </Button>
                  </div>
                </DialogContent>
              </Dialog>
            </div>

            {sessions.length === 0 ? (
              <Card className="bg-slate-800/60 border-slate-700">
                <CardContent className="p-8 text-center">
                  <Users className="w-12 h-12 text-slate-600 mx-auto mb-3" />
                  <p className="text-slate-400">No sessions yet</p>
                  <p className="text-slate-500 text-sm mt-1">Create your first class session</p>
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-3">
                {sessions.map((session) => (
                  <Card
                    key={session.id}
                    className={`bg-slate-800/60 border-slate-700 cursor-pointer transition-all hover:border-slate-600 ${
                      selectedSession?.id === session.id ? 'border-blue-500/50 bg-slate-800' : ''
                    }`}
                    onClick={() => handleViewStats(session)}
                  >
                    <CardContent className="p-4">
                      <div className="flex items-start justify-between mb-2">
                        <div>
                          <h3 className="font-medium text-white">{session.title}</h3>
                          <p className="text-xs text-slate-500 mt-0.5">
                            ID: {session.id} · {session.duration_minutes}min · Every {session.check_interval_seconds}s
                          </p>
                        </div>
                        <Badge className={getStatusColor(session.status)}>{session.status}</Badge>
                      </div>
                      <div className="flex items-center gap-2 mt-3">
                        {session.status === 'active' && (
                          <Button
                            size="sm"
                            variant="outline"
                            className="border-red-500/30 text-red-300 hover:bg-red-500/10 hover:text-red-200 h-7 text-xs"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleEndSession(session);
                            }}
                          >
                            End Session
                          </Button>
                        )}
                        <Button
                          size="sm"
                          variant="outline"
                          className="border-slate-600 text-slate-400 hover:bg-slate-700 hover:text-white h-7 text-xs"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteSession(session.id);
                          }}
                        >
                          <Trash2 className="w-3 h-3" />
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </div>

          {/* Right: Session Stats */}
          <div className="lg:col-span-2 space-y-4">
            {selectedSession ? (
              <>
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-xl font-bold">{selectedSession.title}</h2>
                    <p className="text-sm text-slate-400">
                      Session #{selectedSession.id} · {sessionStats.length} students
                    </p>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    className="border-slate-700 text-slate-300 hover:bg-slate-800 hover:text-white"
                    onClick={handleRefreshStats}
                  >
                    <RefreshCw className="w-4 h-4 mr-1" />
                    Refresh
                  </Button>
                </div>

                {/* Summary Cards */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  <Card className="bg-slate-800/60 border-slate-700">
                    <CardContent className="p-3 text-center">
                      <Users className="w-5 h-5 text-blue-400 mx-auto mb-1" />
                      <p className="text-xl font-bold text-white">{sessionStats.length}</p>
                      <p className="text-xs text-slate-400">Total Students</p>
                    </CardContent>
                  </Card>
                  <Card className="bg-slate-800/60 border-slate-700">
                    <CardContent className="p-3 text-center">
                      <CheckCircle className="w-5 h-5 text-emerald-400 mx-auto mb-1" />
                      <p className="text-xl font-bold text-emerald-400">
                        {sessionStats.filter((s) => s.final_status === 'present').length}
                      </p>
                      <p className="text-xs text-slate-400">Present</p>
                    </CardContent>
                  </Card>
                  <Card className="bg-slate-800/60 border-slate-700">
                    <CardContent className="p-3 text-center">
                      <AlertTriangle className="w-5 h-5 text-amber-400 mx-auto mb-1" />
                      <p className="text-xl font-bold text-amber-400">
                        {sessionStats.filter((s) => s.final_status === 'partial').length}
                      </p>
                      <p className="text-xs text-slate-400">Partial</p>
                    </CardContent>
                  </Card>
                  <Card className="bg-slate-800/60 border-slate-700">
                    <CardContent className="p-3 text-center">
                      <XCircle className="w-5 h-5 text-red-400 mx-auto mb-1" />
                      <p className="text-xl font-bold text-red-400">
                        {sessionStats.filter((s) => s.final_status === 'absent').length}
                      </p>
                      <p className="text-xs text-slate-400">Absent</p>
                    </CardContent>
                  </Card>
                </div>

                <Card className="bg-slate-800/60 border-slate-700">
                  <CardHeader className="pb-3 flex flex-row items-center justify-between gap-3 space-y-0">
                    <CardTitle className="text-white text-base">Scheduled Video Quizzes</CardTitle>
                    <Button
                      size="sm"
                      variant="outline"
                      className="border-slate-600 text-slate-200 hover:bg-slate-700 hover:text-white shrink-0"
                      onClick={openManageQuizzes}
                    >
                      <Pencil className="w-3.5 h-3.5 mr-1" />
                      Manage
                    </Button>
                  </CardHeader>
                  <CardContent>
                    {(selectedSession.scheduled_quizzes || []).length === 0 ? (
                      <p className="text-sm text-slate-500">
                        No quizzes scheduled yet. Use Manage to add timed questions for the session video.
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {selectedSession.scheduled_quizzes.map((quiz: any, index: number) => (
                          <div key={index} className="rounded-xl border border-slate-700 bg-slate-900 p-3">
                            <div className="flex items-center justify-between gap-3">
                              <p className="text-sm text-slate-300">At {quiz.timestampSeconds}s</p>
                              <Badge className="bg-slate-700 text-slate-200 border-slate-600 text-xs">
                                {quiz.type}
                              </Badge>
                            </div>
                            <p className="text-white font-medium mt-2">{quiz.question}</p>
                            <p className="text-xs text-slate-500 mt-1">{quiz.topic || 'No topic'}</p>
                            {Array.isArray(quiz.options) && quiz.options.length > 0 && (
                              <ul className="mt-2 text-xs text-slate-400 list-disc pl-4 space-y-0.5">
                                {quiz.options.map((opt: string, i: number) => (
                                  <li key={i} className={i === quiz.correctIndex ? 'text-emerald-400 font-medium' : ''}>
                                    {opt}
                                    {i === quiz.correctIndex ? ' (correct)' : ''}
                                  </li>
                                ))}
                              </ul>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>

                <Dialog open={manageQuizzesOpen} onOpenChange={setManageQuizzesOpen}>
                  <DialogContent className="bg-slate-900 border-slate-700 text-white max-h-[90vh] overflow-y-auto">
                    <DialogHeader>
                      <DialogTitle className="text-white">
                        Update quizzes · {selectedSession.title}
                      </DialogTitle>
                    </DialogHeader>
                    <div className="space-y-4 mt-2">
                      <div className="grid gap-3">
                        <Input
                          placeholder="Question text"
                          value={manageQuizForm.question}
                          onChange={(e) => setManageQuizForm({ ...manageQuizForm, question: e.target.value })}
                          className="bg-slate-800 border-slate-700 text-white"
                        />
                        <Input
                          placeholder="Options (comma separated)"
                          value={manageQuizForm.options}
                          onChange={(e) => setManageQuizForm({ ...manageQuizForm, options: e.target.value })}
                          className="bg-slate-800 border-slate-700 text-white"
                        />
                        <div className="grid grid-cols-3 gap-3">
                          <Input
                            type="number"
                            placeholder="Correct index"
                            value={manageQuizForm.correctIndex}
                            onChange={(e) =>
                              setManageQuizForm({
                                ...manageQuizForm,
                                correctIndex: parseInt(e.target.value, 10) || 0,
                              })
                            }
                            className="bg-slate-800 border-slate-700 text-white"
                          />
                          <Input
                            type="number"
                            placeholder="Timestamp (seconds)"
                            value={manageQuizForm.timestampSeconds}
                            onChange={(e) =>
                              setManageQuizForm({
                                ...manageQuizForm,
                                timestampSeconds: parseInt(e.target.value, 10) || 0,
                              })
                            }
                            className="bg-slate-800 border-slate-700 text-white"
                          />
                          <Input
                            placeholder="Topic"
                            value={manageQuizForm.topic}
                            onChange={(e) => setManageQuizForm({ ...manageQuizForm, topic: e.target.value })}
                            className="bg-slate-800 border-slate-700 text-white"
                          />
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                          <select
                            value={manageQuizForm.type}
                            onChange={(e) => setManageQuizForm({ ...manageQuizForm, type: e.target.value })}
                            className="bg-slate-800 border border-slate-700 text-white rounded-lg px-3 py-2"
                          >
                            <option value="attention">Attention</option>
                            <option value="math">Math</option>
                            <option value="action">Action</option>
                          </select>
                          <Button
                            variant="outline"
                            className="text-white border-slate-700 hover:bg-slate-800"
                            onClick={handleManageQuizAddOrUpdate}
                          >
                            {manageQuizEditIndex !== null ? 'Save quiz edit' : 'Add to list'}
                          </Button>
                        </div>
                      </div>

                      {sessionQuizzesDraft.length > 0 && (
                        <div className="space-y-2 border-t border-slate-700 pt-4">
                          <p className="text-sm text-slate-300">Quiz list ({sessionQuizzesDraft.length})</p>
                          {sessionQuizzesDraft.map((quiz: any, index: number) => (
                            <div
                              key={index}
                              className="rounded-xl border border-slate-700 bg-slate-950 p-3 flex items-start justify-between gap-3"
                            >
                              <div className="min-w-0">
                                <p className="text-sm text-white font-medium truncate">{quiz.question}</p>
                                <p className="text-xs text-slate-500">
                                  {quiz.timestampSeconds}s · {quiz.topic || 'No topic'} · {quiz.type}
                                </p>
                              </div>
                              <div className="flex flex-col gap-1 shrink-0">
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="h-8 text-xs border-slate-600 text-slate-200 hover:bg-slate-800"
                                  onClick={() => startEditDraftQuiz(index)}
                                >
                                  Edit
                                </Button>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="h-8 text-xs border-red-500/30 text-red-300 hover:bg-red-500/10"
                                  onClick={() => handleRemoveDraftQuiz(index)}
                                >
                                  Remove
                                </Button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}

                      <div className="flex flex-col sm:flex-row gap-2 pt-2">
                        <Button
                          className="flex-1 bg-blue-600 hover:bg-blue-500 text-white"
                          disabled={savingQuizzes}
                          onClick={handleSaveSessionQuizzes}
                        >
                          {savingQuizzes ? 'Saving…' : 'Save to session'}
                        </Button>
                        <Button
                          variant="outline"
                          className="border-slate-600 text-slate-200 hover:bg-slate-800"
                          onClick={() => setManageQuizzesOpen(false)}
                        >
                          Cancel
                        </Button>
                      </div>
                    </div>
                  </DialogContent>
                </Dialog>

                {/* Students Table */}
                <Card className="bg-slate-800/60 border-slate-700">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-white text-base flex items-center gap-2">
                      <BarChart3 className="w-5 h-5 text-blue-400" />
                      Student Attendance Details
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    {statsLoading ? (
                      <div className="flex items-center justify-center py-8">
                        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500" />
                      </div>
                    ) : sessionStats.length === 0 ? (
                      <div className="text-center py-8">
                        <Users className="w-12 h-12 text-slate-600 mx-auto mb-3" />
                        <p className="text-slate-400">No students have joined yet</p>
                        <p className="text-slate-500 text-sm mt-1">
                          Share Session ID <span className="text-blue-400 font-mono">{selectedSession.id}</span> with students
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {sessionStats.map((stat) => (
                          <div
                            key={stat.id}
                            className="flex items-center justify-between p-3 bg-slate-900/50 rounded-lg border border-slate-700/50"
                          >
                            <div className="flex items-center gap-3 flex-1 min-w-0">
                              {getAttendanceStatusIcon(stat.final_status)}
                              <div className="min-w-0">
                                <p className="text-sm font-medium text-white truncate">
                                  Student {stat.user_id?.substring(0, 8)}...
                                </p>
                                <p className="text-xs text-slate-500">
                                  Checks: {stat.present_checks}/{stat.total_checks} · Quiz: {stat.quiz_score}
                                </p>
                              </div>
                            </div>
                            <div className="flex items-center gap-3 flex-shrink-0">
                              <div className="w-24">
                                <Progress value={stat.attendance_percentage} className="h-2 bg-slate-700" />
                              </div>
                              <span className="text-sm font-bold text-white w-14 text-right">
                                {stat.attendance_percentage.toFixed(1)}%
                              </span>
                              <Badge
                                className={
                                  stat.final_status === 'present'
                                    ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
                                    : stat.final_status === 'partial'
                                      ? 'bg-amber-500/20 text-amber-300 border-amber-500/30'
                                      : stat.final_status === 'absent'
                                        ? 'bg-red-500/20 text-red-300 border-red-500/30'
                                        : 'bg-slate-500/20 text-slate-300 border-slate-500/30'
                                }
                              >
                                {stat.final_status}
                              </Badge>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
              </>
            ) : (
              <div className="flex items-center justify-center h-96">
                <div className="text-center">
                  <BarChart3 className="w-16 h-16 text-slate-700 mx-auto mb-4" />
                  <p className="text-slate-400 text-lg">Select a session to view details</p>
                  <p className="text-slate-500 text-sm mt-1">Click on a session from the left panel</p>
                </div>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}