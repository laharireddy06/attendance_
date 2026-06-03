import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { BarChart3, TrendingUp, Clock, CheckCircle, XCircle, AlertTriangle } from 'lucide-react';
import { useState, useEffect, useRef } from 'react';

export interface ScheduledQuiz {
  id: string | number;
  question: string;
  options: string[];
  correctIndex: number;
  shown?: boolean;
  [key: string]: any;
}

interface AttendanceRecord {
  id: number;
  session_title?: string;
  final_status?: string;
  attendance_percentage?: number;
  total_checks?: number;
  present_checks?: number;
  quiz_score?: number;
  created_at?: string;
  scheduled_quizzes?: ScheduledQuiz[];
}

// Custom hook to auto-update quizzes
export function useSessionScheduledQuizzes(
  sessionId?: number,
  initialQuizzes: ScheduledQuiz[] = []
) {
  const [quizzes, setQuizzes] = useState<ScheduledQuiz[]>(initialQuizzes);
  const quizzesRef = useRef<ScheduledQuiz[]>(initialQuizzes);

  useEffect(() => {
    quizzesRef.current = quizzes;
  }, [quizzes]);

  useEffect(() => {
    if (!sessionId) return;

    let isMounted = true;
    const controller = new AbortController();

    const fetchLatestQuizzes = async () => {
      try {
        const res = await fetch(`/api/v1/entities/class_sessions/${sessionId}`, {
          signal: controller.signal,
        });
        if (!res.ok) return;
        const data = await res.json();
        let latestQuizzes: ScheduledQuiz[] = (data?.scheduled_quizzes || []).map((q: any) => ({
          ...q,
          shown: false, // on update, reset shown so quizzes can trigger again
        }));

        // Merge logic: update existing, add new, reset shown for new
        const existing = quizzesRef.current;
        const merged = latestQuizzes.map((newQuiz) => {
          const match = existing.find((oldQuiz) => oldQuiz.id === newQuiz.id);
          if (match) {
            // preserve shown state if still present, else reset
            return { ...newQuiz, shown: false };
          }
          return { ...newQuiz, shown: false };
        });

        // preserve quizzes that are not in the latest list? (optional)
        if (isMounted) setQuizzes(merged);
      } catch (e) {
        // ignore abort errors or log if needed
      }
    };

    fetchLatestQuizzes();
    const interval = setInterval(fetchLatestQuizzes, 5000);

    return () => {
      isMounted = false;
      controller.abort();
      clearInterval(interval);
    };
  }, [sessionId]);

  // method to update quiz 'shown' state from consumer (e.g. Quiz Popup)
  const setQuizShown = (quizId: string | number, shown: boolean) => {
    setQuizzes((prev) =>
      prev.map((quiz) =>
        quiz.id === quizId ? { ...quiz, shown } : quiz
      )
    );
  };

  // method to reset all quiz 'shown' (if needed, for session restart)
  const resetQuizShown = () => {
    setQuizzes((prev) => prev.map((quiz) => ({ ...quiz, shown: false })));
  };

  return {
    quizzes,
    setQuizShown,
    resetQuizShown,
    setQuizzes, // allow manual update if needed
  };
}

interface AttendanceChartProps {
  records: AttendanceRecord[];
}

export default function AttendanceChart({ records }: AttendanceChartProps) {
  const totalSessions = records.length;
  const presentSessions = records.filter((r) => r.final_status === 'present').length;
  const partialSessions = records.filter((r) => r.final_status === 'partial').length;
  const absentSessions = records.filter((r) => r.final_status === 'absent').length;
  const avgAttendance =
    totalSessions > 0
      ? records.reduce((sum, r) => sum + (r.attendance_percentage || 0), 0) / totalSessions
      : 0;
  const totalQuizScore = records.reduce((sum, r) => sum + (r.quiz_score || 0), 0);

  const getStatusIcon = (status?: string) => {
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

  const getStatusBadge = (status?: string) => {
    switch (status) {
      case 'present':
        return <Badge className="bg-emerald-500/20 text-emerald-300 border-emerald-500/30">Present</Badge>;
      case 'partial':
        return <Badge className="bg-amber-500/20 text-amber-300 border-amber-500/30">Partial</Badge>;
      case 'absent':
        return <Badge className="bg-red-500/20 text-red-300 border-red-500/30">Absent</Badge>;
      default:
        return <Badge className="bg-slate-500/20 text-slate-300 border-slate-500/30">In Progress</Badge>;
    }
  };

  return (
    <div className="space-y-6">
      {/* Summary Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card className="bg-slate-800/60 border-slate-700">
          <CardContent className="p-4 text-center">
            <BarChart3 className="w-6 h-6 text-blue-400 mx-auto mb-2" />
            <p className="text-2xl font-bold text-white">{avgAttendance.toFixed(1)}%</p>
            <p className="text-xs text-slate-400">Avg Attendance</p>
          </CardContent>
        </Card>
        <Card className="bg-slate-800/60 border-slate-700">
          <CardContent className="p-4 text-center">
            <CheckCircle className="w-6 h-6 text-emerald-400 mx-auto mb-2" />
            <p className="text-2xl font-bold text-emerald-400">{presentSessions}</p>
            <p className="text-xs text-slate-400">Present</p>
          </CardContent>
        </Card>
        <Card className="bg-slate-800/60 border-slate-700">
          <CardContent className="p-4 text-center">
            <AlertTriangle className="w-6 h-6 text-amber-400 mx-auto mb-2" />
            <p className="text-2xl font-bold text-amber-400">{partialSessions}</p>
            <p className="text-xs text-slate-400">Partial</p>
          </CardContent>
        </Card>
        <Card className="bg-slate-800/60 border-slate-700">
          <CardContent className="p-4 text-center">
            <TrendingUp className="w-6 h-6 text-purple-400 mx-auto mb-2" />
            <p className="text-2xl font-bold text-purple-400">{totalQuizScore}</p>
            <p className="text-xs text-slate-400">Quiz Points</p>
          </CardContent>
        </Card>
      </div>

      {/* Visual Bar Chart */}
      {records.length > 0 && (
        <Card className="bg-slate-800/60 border-slate-700">
          <CardHeader className="pb-3">
            <CardTitle className="text-white text-lg flex items-center gap-2">
              <BarChart3 className="w-5 h-5 text-blue-400" />
              Attendance Overview
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {records.slice(0, 10).map((record) => (
                <div key={record.id} className="space-y-1">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      {getStatusIcon(record.final_status)}
                      <span className="text-sm text-slate-300 truncate max-w-[200px]">
                        {record.session_title || `Session #${record.id}`}
                      </span>
                    </div>
                    <span className="text-sm font-medium text-white">
                      {(record.attendance_percentage || 0).toFixed(1)}%
                    </span>
                  </div>
                  <Progress
                    value={record.attendance_percentage || 0}
                    className="h-2 bg-slate-700"
                  />
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Detailed History */}
      <Card className="bg-slate-800/60 border-slate-700">
        <CardHeader className="pb-3">
          <CardTitle className="text-white text-lg">Attendance History</CardTitle>
        </CardHeader>
        <CardContent>
          {records.length === 0 ? (
            <div className="text-center py-8">
              <Clock className="w-12 h-12 text-slate-600 mx-auto mb-3" />
              <p className="text-slate-400">No attendance records yet</p>
              <p className="text-slate-500 text-sm mt-1">Join a class session to start tracking</p>
            </div>
          ) : (
            <div className="space-y-3">
              {records.map((record) => (
                <div
                  key={record.id}
                  className="flex items-center justify-between p-3 bg-slate-900/50 rounded-lg border border-slate-700/50"
                >
                  <div className="flex items-center gap-3">
                    {getStatusIcon(record.final_status)}
                    <div>
                      <p className="text-sm font-medium text-white">
                        {record.session_title || `Session #${record.id}`}
                      </p>
                      <p className="text-xs text-slate-500">
                        {record.created_at ? new Date(record.created_at).toLocaleDateString() : '--'}
                        {' · '}
                        Checks: {record.present_checks || 0}/{record.total_checks || 0}
                        {' · '}
                        Quiz: {record.quiz_score || 0}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-sm font-bold text-white">
                      {(record.attendance_percentage || 0).toFixed(1)}%
                    </span>
                    {getStatusBadge(record.final_status)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}