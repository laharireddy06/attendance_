import { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { client, makeAuthenticatedRequest } from '../lib/api';
import { getStoredAppUser, clearStoredAppUser } from '../lib/appAuth';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { toast } from 'sonner';
import {
  Eye, LogOut, Play, Square, BarChart3, Clock, User,
} from 'lucide-react';
import FaceDetection, { FaceDetectionHandle } from '@/components/FaceDetection';
import QuizPopup from '@/components/QuizPopup';
import AttendanceChart from '@/components/AttendanceComponent';

export default function StudentDashboard() {
  const navigate = useNavigate();
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [sessionId, setSessionId] = useState('');
  const [activeSession, setActiveSession] = useState<any>(null);
  const [attendanceLog, setAttendanceLog] = useState<any>(null);
  const [monitoring, setMonitoring] = useState(false);
  const [attendanceHistory, setAttendanceHistory] = useState<any[]>([]);
  const [elapsedTime, setElapsedTime] = useState(0);
  const [cameraEnabled, setCameraEnabled] = useState(false);
  const [availableSessions, setAvailableSessions] = useState<any[]>([]);
  const [scheduledQuizzes, setScheduledQuizzes] = useState<any[]>([]);
  const [sessionVideoUrl, setSessionVideoUrl] = useState('https://www.w3schools.com/html/mov_bbb.mp4');
  const [isYoutubeVideo, setIsYoutubeVideo] = useState(false);
  const [youtubePlayerReady, setYoutubePlayerReady] = useState(false);
  const [faceVerified, setFaceVerified] = useState(false);
  const [liveTotalChecks, setLiveTotalChecks] = useState(0);
  const [livePresentChecks, setLivePresentChecks] = useState(0);
  const [liveQuizScore, setLiveQuizScore] = useState(0);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [quizError, setQuizError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const youtubeContainerRef = useRef<HTMLDivElement>(null);
  const youtubePlayerRef = useRef<any>(null);
  const faceDetectionRef = useRef<FaceDetectionHandle | null>(null);
  const presenceEventsRef = useRef<{ type: string; time: Date }[]>([]);

  useEffect(() => {
    const checkAuth = async () => {
      const storedUser = getStoredAppUser();
      if (storedUser && storedUser.role === 'student') {
        setUser(storedUser);
      } else {
        navigate('/login');
      }
      setLoading(false);
    };
    checkAuth();
  }, [navigate]);

  // Load attendance history
  useEffect(() => {
    if (!user) return;
    const loadHistory = async () => {
      try {
        const res = await makeAuthenticatedRequest(
          '/api/v1/entities/attendance_logs?sort=-created_at&limit=50',
          'GET'
        );
        setAttendanceHistory(res?.items || []);
      } catch (err) {
        console.error('Error loading history:', err);
      }
    };
    loadHistory();
  }, [user]);

  // Load available sessions
  useEffect(() => {
    if (!user) return;
    const loadSessions = async () => {
      try {
        // Try to load all active sessions
        const res = await makeAuthenticatedRequest(
          '/api/v1/entities/class_sessions?sort=-created_at&limit=20&status=active',
          'GET'
        );
        setAvailableSessions(res?.items || []);
      } catch (err) {
        console.error('Error loading sessions:', err);
      }
    };
    loadSessions();
  }, [user]);

  // Elapsed time counter and quiz timer
  useEffect(() => {
    if (!monitoring) return;
    const interval = setInterval(() => setElapsedTime((t: number) => t + 1), 1000);
    return () => clearInterval(interval);
  }, [monitoring]);

  const handleJoinSession = async (session?: any) => {
    const targetSessionId = session ? session.id : parseInt(sessionId);
    if (!targetSessionId) {
      toast.error('Please enter a session ID or select a session');
      return;
    }
    try {
      const res = await makeAuthenticatedRequest(
        '/api/v1/attendance/join-session',
        'POST',
        { session_id: targetSessionId }
      );
      if (res) {
        setAttendanceLog(res);
        setFaceVerified(false);
        setLiveTotalChecks(0);
        setLivePresentChecks(0);
        setLiveQuizScore(0);
        setCameraError(null);
        setQuizError(null);
        setActiveSession({ 
          id: targetSessionId, 
          title: session?.title || res.session_title || `Session ${targetSessionId}`,
          video_url: session?.video_url || null,
        });
        setCameraEnabled(false);
        setScheduledQuizzes(session?.scheduled_quizzes || []);
        setSessionVideoUrl(session?.video_url || 'https://www.w3schools.com/html/mov_bbb.mp4');

        if (!session?.scheduled_quizzes || !session?.video_url) {
          try {
            const sessionRes = await makeAuthenticatedRequest(
              `/api/v1/entities/class_sessions/${targetSessionId}`,
              'GET'
            );
            setScheduledQuizzes(sessionRes.scheduled_quizzes || []);
            if (sessionRes.video_url) {
              setSessionVideoUrl(sessionRes.video_url);
              setActiveSession((prev: any) => ({ ...prev, video_url: sessionRes.video_url }));
            }
          } catch (err) {
            console.warn('Could not load session schedule or video URL:', err);
            setScheduledQuizzes([]);
          }
        }

        toast.success('Joined session successfully!');
      }
    } catch (err: any) {
      toast.error(err?.data?.detail || 'Failed to join session');
    }
  };

  const computeLiveStatus = (presentChecks: number, totalChecks: number, quizScore: number) => {
    const percent = totalChecks > 0 ? Number(((presentChecks / totalChecks) * 100).toFixed(1)) : 0;
    if (percent >= 75 && quizScore > 0) return 'present';
    if (percent >= 50 || quizScore > 0) return 'partial';
    return 'absent';
  };

  const handleStartMonitoring = () => {
    setMonitoring(true);
    setElapsedTime(0);
    setLiveTotalChecks(0);
    setLivePresentChecks(0);
    setLiveQuizScore(0);
    setFaceVerified(false);
    setCameraError(null);
    setQuizError(null);
    presenceEventsRef.current = [];

    if (faceDetectionRef.current?.startCamera) {
      faceDetectionRef.current.startCamera().catch((err) => {
        console.warn('Unable to start camera immediately:', err);
      });
    }

    if (isYoutubeVideo && youtubePlayerRef.current && typeof youtubePlayerRef.current.playVideo === 'function') {
      try {
        youtubePlayerRef.current.playVideo();
      } catch (err) {
        console.warn('Unable to autoplay YouTube video:', err);
      }
    }

    if (videoRef.current && !isYoutubeVideo) {
      videoRef.current.play().catch(() => {
        // Some browsers may block autoplay, but user can still resume manually.
      });
    }
    toast.success('Monitoring started! Camera permission will be requested now.');
  };

  const handleStopMonitoring = async () => {
    setMonitoring(false);
    
    // Stop camera when monitoring stops
    if (faceDetectionRef.current?.stopCamera) {
      faceDetectionRef.current.stopCamera();
    }

    // Log all presence events to backend
    if (activeSession && presenceEventsRef.current.length > 0) {
      try {
        for (const event of presenceEventsRef.current) {
          await makeAuthenticatedRequest(
            '/api/v1/entities/presence_events',
            'POST',
            {
              session_id: activeSession.id,
              event_type: event.type,
              timestamp: event.time.toISOString(),
              details: JSON.stringify({ source: 'webcam' }),
            }
          );
        }

        // Calculate attendance
        const calcRes = await makeAuthenticatedRequest(
          '/api/v1/attendance/calculate',
          'POST',
          { session_id: activeSession.id }
        );
        if (calcRes) {
          setAttendanceLog(calcRes);
          toast.success(`Attendance calculated: ${calcRes.attendance_percentage}%`);
        }

        // Refresh history
        const histRes = await makeAuthenticatedRequest(
          '/api/v1/entities/attendance_logs?sort=-created_at&limit=50',
          'GET'
        );
        setAttendanceHistory(histRes?.items || []);
      } catch (err) {
        console.error('Error saving events:', err);
        toast.error('Error saving attendance data');
      }
    }
  };

  const handleFaceDetected = useCallback((detected: boolean) => {
    const nextTotal = liveTotalChecks + 1;
    const nextPresent = livePresentChecks + (detected ? 1 : 0);
    const nextFaceVerified = faceVerified || detected;

    setLiveTotalChecks(nextTotal);
    setLivePresentChecks(nextPresent);
    setFaceVerified(nextFaceVerified);

    const nextStatus = computeLiveStatus(nextPresent, nextTotal, liveQuizScore);
    const nextPercent = nextTotal > 0 ? Number(((nextPresent / nextTotal) * 100).toFixed(1)) : 0;

    setAttendanceLog((prev: any) => prev ? {
      ...prev,
      total_checks: nextTotal,
      present_checks: nextPresent,
      face_verified: nextFaceVerified,
      attendance_percentage: nextPercent,
      final_status: nextStatus,
    } : prev);

    presenceEventsRef.current.push({
      type: detected ? 'face_detected' : 'face_lost',
      time: new Date(),
    });
  }, [faceVerified, livePresentChecks, liveQuizScore, liveTotalChecks]);

  const handleQuizAnswered = useCallback((correct: boolean) => {
    const nextTotal = liveTotalChecks + 1;
    const nextPresent = livePresentChecks + (correct ? 1 : 0);
    const nextQuizScore = liveQuizScore + (correct ? 1 : 0);

    setLiveTotalChecks(nextTotal);
    setLivePresentChecks(nextPresent);
    setLiveQuizScore(nextQuizScore);

    const nextStatus = computeLiveStatus(nextPresent, nextTotal, nextQuizScore);
    const nextPercent = nextTotal > 0 ? Number(((nextPresent / nextTotal) * 100).toFixed(1)) : 0;

    setAttendanceLog((prev: any) => prev ? {
      ...prev,
      total_checks: nextTotal,
      present_checks: nextPresent,
      quiz_score: nextQuizScore,
      attendance_percentage: nextPercent,
      final_status: nextStatus,
    } : prev);

    presenceEventsRef.current.push({
      type: correct ? 'quiz_correct' : 'quiz_wrong',
      time: new Date(),
    });
    toast.success(correct ? 'Correct answer!' : 'Quiz completed');
  }, [livePresentChecks, liveQuizScore, liveTotalChecks]);

  const getYoutubeVideoId = useCallback((url: string) => {
    try {
      const parsed = new URL(url);
      const hostname = parsed.hostname.toLowerCase();
      if (hostname.includes('youtu.be')) {
        return parsed.pathname.slice(1);
      }
      if (hostname.includes('youtube.com')) {
        const params = parsed.searchParams;
        const videoId = params.get('v');
        if (videoId) {
          return videoId;
        }
        const paths = parsed.pathname.split('/');
        const embedIndex = paths.indexOf('embed');
        if (embedIndex !== -1 && paths[embedIndex + 1]) {
          return paths[embedIndex + 1];
        }
      }
    } catch {
      return null;
    }
    return null;
  }, []);

  const getCurrentYouTubeTime = useCallback(() => {
    if (!youtubePlayerRef.current || typeof youtubePlayerRef.current.getCurrentTime !== 'function') {
      return null;
    }
    return youtubePlayerRef.current.getCurrentTime();
  }, []);

  const handleCameraEnabled = useCallback(() => {
    setCameraEnabled(true);
    toast.success('Camera enabled successfully!');
  }, []);

  const handleCameraError = useCallback((error: string) => {
    setCameraError(error);
  }, []);

  const handleLogout = async () => {
    clearStoredAppUser();
    navigate('/login');
  };

  useEffect(() => {
    const videoId = getYoutubeVideoId(sessionVideoUrl);
    setIsYoutubeVideo(!!videoId);
    setYoutubePlayerReady(false);
    if (!videoId && youtubePlayerRef.current) {
      youtubePlayerRef.current.destroy?.();
      youtubePlayerRef.current = null;
    }
  }, [sessionVideoUrl, getYoutubeVideoId]);

  useEffect(() => {
    if (!isYoutubeVideo) return;
    if ((window as any).YT && (window as any).YT.Player) {
      setYoutubePlayerReady(true);
      return;
    }
    if (document.getElementById('youtube-iframe-api')) return;

    const tag = document.createElement('script');
    tag.id = 'youtube-iframe-api';
    tag.src = 'https://www.youtube.com/iframe_api';
    document.body.appendChild(tag);

    (window as any).onYouTubeIframeAPIReady = () => {
      setYoutubePlayerReady(true);
    };
  }, [isYoutubeVideo]);

  useEffect(() => {
    if (!isYoutubeVideo || !youtubePlayerReady || !youtubeContainerRef.current) return;
    const videoId = getYoutubeVideoId(sessionVideoUrl);
    if (!videoId) return;

    if (youtubePlayerRef.current && typeof youtubePlayerRef.current.loadVideoById === 'function') {
      youtubePlayerRef.current.loadVideoById(videoId);
      return;
    }

    youtubePlayerRef.current = new (window as any).YT.Player(youtubeContainerRef.current, {
      height: '100%',
      width: '100%',
      videoId,
      playerVars: {
        enablejsapi: 1,
        origin: window.location.origin,
        modestbranding: 1,
        rel: 0,
      },
      events: {
        onReady: () => {
          setYoutubePlayerReady(true);
        },
      },
    });
  }, [isYoutubeVideo, youtubePlayerReady, sessionVideoUrl, getYoutubeVideoId]);

  const displayedTotalChecks = attendanceLog?.total_checks ?? liveTotalChecks;
  const displayedPresentChecks = attendanceLog?.present_checks ?? livePresentChecks;
  const displayedQuizScore = attendanceLog?.quiz_score ?? liveQuizScore;
  const displayedFaceVerified = attendanceLog?.face_verified ?? faceVerified;
  const displayedAttendancePercentage = attendanceLog?.attendance_percentage ?? (displayedTotalChecks > 0 ? Number(((displayedPresentChecks / displayedTotalChecks) * 100).toFixed(1)) : 0);
  const displayedFinalStatus = attendanceLog?.final_status || (displayedTotalChecks > 0 ? computeLiveStatus(displayedPresentChecks, displayedTotalChecks, displayedQuizScore) : 'in_progress');

  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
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
            <Badge className="bg-blue-500/20 text-blue-300 border-blue-500/30">Student</Badge>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 text-slate-400">
              <User className="w-4 h-4" />
              <span className="text-sm hidden sm:inline">{user?.email || 'Student'}</span>
            </div>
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
        <Tabs defaultValue="monitor" className="space-y-6">
          <TabsList className="bg-slate-800/60 border border-slate-700">
            <TabsTrigger value="monitor" className="data-[state=active]:bg-blue-600 data-[state=active]:text-white text-slate-400">
              <Eye className="w-4 h-4 mr-2" />
              Live Monitor
            </TabsTrigger>
            <TabsTrigger value="history" className="data-[state=active]:bg-blue-600 data-[state=active]:text-white text-slate-400">
              <BarChart3 className="w-4 h-4 mr-2" />
              History & Analytics
            </TabsTrigger>
          </TabsList>

          {/* Live Monitor Tab */}
          <TabsContent value="monitor" className="space-y-6">
            <div className="grid lg:grid-cols-3 gap-6">
              {/* Left: Camera Feed */}
              <div className="lg:col-span-2 space-y-4">
                <Card className="bg-slate-800/60 border border-slate-700">
                  <CardHeader>
                    <CardTitle className="text-white text-base">Lecture Video</CardTitle>
                  </CardHeader>
                  <CardContent>
                    {isYoutubeVideo ? (
                  <div
                    ref={youtubeContainerRef}
                    className="w-full aspect-video rounded-xl bg-black"
                    style={{ minHeight: 240 }}
                  />
                ) : (
                  <video
                    ref={videoRef}
                    controls
                    className="w-full aspect-video rounded-xl bg-black"
                    src={sessionVideoUrl}
                  />
                )}
                {activeSession?.video_url && (
                      <p className="text-slate-400 text-sm mt-3 break-words">
                        Video source: <a href={activeSession.video_url} target="_blank" rel="noreferrer" className="text-blue-300 underline">{activeSession.video_url}</a>
                      </p>
                    )}
                    <p className="text-slate-400 text-sm mt-3">
                      Scheduled quizzes will appear when the video reaches the linked timestamps.
                    </p>
                  </CardContent>
                </Card>

                <Card className="bg-slate-800/60 border border-slate-700">
                  <CardHeader>
                    <CardTitle className="text-white text-base">Quiz Timeline</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    {scheduledQuizzes.length === 0 ? (
                      <p className="text-slate-400 text-sm">No scheduled video quizzes configured.</p>
                    ) : (
                      <div className="space-y-2">
                        {scheduledQuizzes.map((quiz, index) => (
                          <div key={index} className="rounded-xl border border-slate-700 bg-slate-900 p-3">
                            <div className="flex items-center justify-between text-xs text-slate-500 mb-2">
                              <span>{`At ${formatTime(quiz.timestampSeconds)}`}</span>
                              <span>{quiz.topic || 'Video checkpoint'}</span>
                            </div>
                            <p className="text-white text-sm font-medium">{quiz.question}</p>
                          </div>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>

                <FaceDetection
                  ref={faceDetectionRef}
                  onFaceDetected={handleFaceDetected}
                  isActive={monitoring}
                  checkIntervalMs={10000}
                  onCameraEnabled={handleCameraEnabled}
                  onError={handleCameraError}
                />
                {cameraError && (
                  <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-200">
                    {cameraError}
                  </div>
                )}

                <QuizPopup
                  isActive={monitoring}
                  onQuizAnswered={handleQuizAnswered}
                  videoRef={videoRef}
                  getCurrentVideoTime={isYoutubeVideo ? getCurrentYouTubeTime : undefined}
                  scheduledQuizzes={scheduledQuizzes}
                />
              </div>

              {/* Right: Session Controls */}
              <div className="space-y-4">
                {/* Available Sessions */}
                <Card className="bg-slate-800/60 border-slate-700">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-white text-base">Available Sessions</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    {availableSessions.length === 0 ? (
                      <p className="text-slate-400 text-sm text-center py-4">No active sessions available</p>
                    ) : (
                      <div className="space-y-2 max-h-64 overflow-y-auto">
                        {availableSessions.map((session) => (
                          <div
                            key={session.id}
                            className="bg-slate-900/50 rounded-lg p-3 border border-slate-700 hover:border-blue-500/50 transition-colors cursor-pointer"
                            onClick={() => !monitoring && handleJoinSession(session)}
                          >
                            <div className="flex items-center justify-between">
                              <div>
                                <p className="text-white font-medium text-sm">{session.title || `Session ${session.id}`}</p>
                                <p className="text-slate-400 text-xs">
                                  {session.description || 'No description'}
                                </p>
                                <p className="text-slate-500 text-xs">
                                  Duration: {session.duration_minutes}min
                                </p>
                              </div>
                              <Button
                                size="sm"
                                className="bg-blue-600 hover:bg-blue-500 text-white text-xs"
                                disabled={monitoring}
                              >
                                Join
                              </Button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Manual Session ID Input */}
                    <div className="border-t border-slate-700 pt-3">
                      <p className="text-slate-400 text-xs mb-2">Or enter session ID manually:</p>
                      <div className="flex gap-2">
                        <Input
                          placeholder="Session ID"
                          value={sessionId}
                          onChange={(e) => setSessionId(e.target.value)}
                          className="bg-slate-900 border-slate-700 text-white placeholder:text-slate-500 text-sm"
                          disabled={monitoring}
                        />
                        <Button
                          size="sm"
                          className="bg-blue-600 hover:bg-blue-500 text-white"
                          onClick={() => handleJoinSession()}
                          disabled={monitoring || !sessionId.trim()}
                        >
                          Join
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {/* Active Session Info */}
                {activeSession && (
                  <Card className="bg-slate-800/60 border-slate-700">
                    <CardHeader className="pb-3">
                      <CardTitle className="text-white text-base flex items-center gap-2">
                        <Clock className="w-4 h-4 text-blue-400" />
                        Active Session
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      <div className="bg-slate-900/50 rounded-lg p-3">
                        <p className="text-sm text-slate-400">Session</p>
                        <p className="text-white font-medium">{activeSession.title || `#${activeSession.id}`}</p>
                      </div>

                      {monitoring && (
                        <div className="bg-slate-900/50 rounded-lg p-3 text-center">
                          <p className="text-xs text-slate-400 mb-1">Elapsed Time</p>
                          <p className="text-3xl font-mono font-bold text-blue-400">{formatTime(elapsedTime)}</p>
                        </div>
                      )}

                      {!monitoring ? (
                        <Button
                          className="w-full bg-emerald-600 hover:bg-emerald-500 text-white"
                          onClick={handleStartMonitoring}
                        >
                          <Play className="w-4 h-4 mr-2" />
                          Start Monitoring
                        </Button>
                      ) : (
                        <Button
                          className="w-full bg-red-600 hover:bg-red-500 text-white"
                          onClick={handleStopMonitoring}
                        >
                          <Square className="w-4 h-4 mr-2" />
                          Stop & Calculate
                        </Button>
                      )}
                    </CardContent>
                  </Card>
                )}

                {/* Current Attendance */}
                {attendanceLog && (
                  <Card className="bg-slate-800/60 border-slate-700">
                    <CardHeader className="pb-3">
                      <CardTitle className="text-white text-base">Current Attendance</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-2">
                        <div className="flex justify-between text-sm">
                          <span className="text-slate-400">Status</span>
                          <Badge
                            className={
                              displayedFinalStatus === 'present'
                                ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
                                : displayedFinalStatus === 'partial'
                                  ? 'bg-amber-500/20 text-amber-300 border-amber-500/30'
                                  : displayedFinalStatus === 'absent'
                                    ? 'bg-red-500/20 text-red-300 border-red-500/30'
                                    : 'bg-slate-500/20 text-slate-300 border-slate-500/30'
                            }
                          >
                            {displayedFinalStatus || 'In Progress'}
                          </Badge>
                        </div>
                        <div className="flex justify-between text-sm">
                          <span className="text-slate-400">Attendance</span>
                          <span className="text-white font-medium">
                            {displayedAttendancePercentage.toFixed(1)}%
                          </span>
                        </div>
                        <div className="flex justify-between text-sm">
                          <span className="text-slate-400">Face Verified</span>
                          <span className={displayedFaceVerified ? 'text-emerald-400' : 'text-red-400'}>
                            {displayedFaceVerified ? 'Yes' : 'No'}
                          </span>
                        </div>
                        <div className="flex justify-between text-sm">
                          <span className="text-slate-400">Checks</span>
                          <span className="text-white">
                            {displayedPresentChecks}/{displayedTotalChecks}
                          </span>
                        </div>
                        <div className="flex justify-between text-sm">
                          <span className="text-slate-400">Quiz Score</span>
                          <span className="text-purple-400">{displayedQuizScore}</span>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                )}
              </div>
            </div>
          </TabsContent>

          {/* History Tab */}
          <TabsContent value="history">
            <AttendanceChart records={attendanceHistory} />
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}