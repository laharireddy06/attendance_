import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { client } from '../lib/api';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Shield, Eye, Brain, BarChart3, Users, CheckCircle } from 'lucide-react';

const HERO_IMG = 'https://mgx-backend-cdn.metadl.com/generate/images/845108/2026-04-09/35417d9f-c7d3-4e18-a7b4-06238ff727d6.png';
const FACE_IMG = 'https://mgx-backend-cdn.metadl.com/generate/images/845108/2026-04-09/f198bf1e-d011-4b82-90ac-88604d2a3a4d.png';
const DASHBOARD_BG = 'https://mgx-backend-cdn.metadl.com/generate/images/845108/2026-04-09/e68841af-9581-413c-87a2-2d030df32b14.png';
const STUDENT_IMG = 'https://mgx-backend-cdn.metadl.com/generate/images/845108/2026-04-09/ce6f6664-6b47-4305-a0fe-668c33281641.png';

export default function LandingPage() {
  const navigate = useNavigate();
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const checkAuth = async () => {
      try {
        const res = await client.auth.me();
        setUser(res?.data || null);
      } catch {
        setUser(null);
      } finally {
        setLoading(false);
      }
    };
    checkAuth();
  }, []);

  const handleLogin = async () => {
    navigate('/login');
  };

  const handleGoToDashboard = () => {
    navigate('/login');
  };

  const handleGoToTeacher = () => {
    navigate('/login');
  };

  const features = [
    {
      icon: <Eye className="w-8 h-8 text-emerald-400" />,
      title: 'Face Verification',
      desc: 'Real-time face detection using browser-based AI to verify student identity before marking attendance.',
    },
    {
      icon: <Shield className="w-8 h-8 text-blue-400" />,
      title: 'Anti-Cheating System',
      desc: 'Random quizzes and action prompts prevent proxy attendance and fake presence.',
    },
    {
      icon: <Brain className="w-8 h-8 text-purple-400" />,
      title: 'Continuous Monitoring',
      desc: 'Camera runs continuously, checking presence every few seconds throughout the class.',
    },
    {
      icon: <BarChart3 className="w-8 h-8 text-amber-400" />,
      title: 'Smart Analytics',
      desc: 'Detailed attendance reports with presence timelines, quiz scores, and participation metrics.',
    },
    {
      icon: <Users className="w-8 h-8 text-cyan-400" />,
      title: 'Teacher Dashboard',
      desc: 'Real-time view of all students\' attendance status with aggregated reports and exports.',
    },
    {
      icon: <CheckCircle className="w-8 h-8 text-rose-400" />,
      title: 'Automated Grading',
      desc: 'Final attendance calculated automatically based on presence percentage and participation.',
    },
  ];

  return (
    <div className="min-h-screen bg-slate-950 text-white">
      {/* Hero Section */}
      <section className="relative overflow-hidden">
        <div
          className="absolute inset-0 bg-cover bg-center opacity-30"
          style={{ backgroundImage: `url(${HERO_IMG})` }}
        />
        <div className="absolute inset-0 bg-gradient-to-b from-slate-950/60 via-slate-950/80 to-slate-950" />

        <nav className="relative z-10 flex items-center justify-between px-6 py-4 max-w-7xl mx-auto">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center">
              <Eye className="w-5 h-5 text-white" />
            </div>
            <span className="text-xl font-bold">SmartAttend</span>
          </div>
          <div className="flex items-center gap-3">
            {loading ? (
              <div className="w-8 h-8 rounded-full bg-slate-700 animate-pulse" />
            ) : user ? (
              <>
                <Button
                  variant="outline"
                  className="border-slate-600 text-slate-300 hover:bg-slate-800 hover:text-white"
                  onClick={handleGoToTeacher}
                >
                  Teacher Panel
                </Button>
                <Button
                  className="bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-500 hover:to-purple-500 text-white"
                  onClick={handleGoToDashboard}
                >
                  Student Dashboard
                </Button>
              </>
            ) : (
              <Button
                className="bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-500 hover:to-purple-500 text-white"
                onClick={handleLogin}
              >
                Sign In
              </Button>
            )}
          </div>
        </nav>

        <div className="relative z-10 flex flex-col items-center text-center px-6 pt-20 pb-32 max-w-4xl mx-auto">
          <Badge className="mb-6 bg-blue-500/20 text-blue-300 border-blue-500/30 px-4 py-1.5 text-sm">
            AI-Powered Attendance System
          </Badge>
          <h1 className="text-5xl md:text-7xl font-bold leading-tight mb-6">
            <span className="bg-gradient-to-r from-blue-400 via-purple-400 to-emerald-400 bg-clip-text text-transparent">
              Smart Attendance
            </span>
            <br />
            <span className="text-white">Monitoring System</span>
          </h1>
          <p className="text-lg md:text-xl text-slate-400 max-w-2xl mb-10">
            Continuous face verification, anti-cheating quizzes, and real-time analytics.
            No more proxy attendance or fake presence.
          </p>
          <div className="flex gap-4">
            {user ? (
              <Button
                size="lg"
                className="bg-gradient-to-r from-emerald-600 to-blue-600 hover:from-emerald-500 hover:to-blue-500 text-white px-8 text-lg"
                onClick={handleGoToDashboard}
              >
                Go to Dashboard
              </Button>
            ) : (
              <Button
                size="lg"
                className="bg-gradient-to-r from-emerald-600 to-blue-600 hover:from-emerald-500 hover:to-blue-500 text-white px-8 text-lg"
                onClick={handleLogin}
              >
                Get Started
              </Button>
            )}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="py-20 px-6 max-w-7xl mx-auto">
        <div className="text-center mb-16">
          <h2 className="text-3xl md:text-4xl font-bold mb-4">How It Works</h2>
          <p className="text-slate-400 text-lg max-w-2xl mx-auto">
            A simple, automated flow that ensures genuine attendance
          </p>
        </div>
        <div className="grid md:grid-cols-2 gap-12 items-center">
          <div className="space-y-6">
            {[
              { step: '01', title: 'Student Logs In', desc: 'Authenticate securely to access the class session.' },
              { step: '02', title: 'Face Verified', desc: 'Camera captures and verifies student identity using AI.' },
              { step: '03', title: 'Continuous Monitoring', desc: 'System checks presence every 10 seconds during class.' },
              { step: '04', title: 'Random Actions', desc: 'Anti-cheating quizzes and prompts appear randomly.' },
              { step: '05', title: 'Attendance Calculated', desc: 'Final score based on presence time and participation.' },
            ].map((item) => (
              <div key={item.step} className="flex gap-4 items-start">
                <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-blue-600/20 to-purple-600/20 border border-blue-500/30 flex items-center justify-center flex-shrink-0">
                  <span className="text-blue-400 font-bold text-sm">{item.step}</span>
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-white mb-1">{item.title}</h3>
                  <p className="text-slate-400 text-sm">{item.desc}</p>
                </div>
              </div>
            ))}
          </div>
          <div className="relative">
            <img
              src={FACE_IMG}
              alt="Face Detection"
              className="rounded-2xl border border-slate-700 shadow-2xl shadow-blue-500/10"
            />
            <div className="absolute -bottom-4 -right-4 bg-slate-800 border border-slate-700 rounded-xl p-4 shadow-xl">
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 rounded-full bg-emerald-400 animate-pulse" />
                <span className="text-sm text-emerald-400 font-medium">Face Detected</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features Grid */}
      <section
        className="py-20 px-6 relative"
        style={{ backgroundImage: `url(${DASHBOARD_BG})`, backgroundSize: 'cover', backgroundPosition: 'center' }}
      >
        <div className="absolute inset-0 bg-slate-950/90" />
        <div className="relative z-10 max-w-7xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-3xl md:text-4xl font-bold mb-4">Powerful Features</h2>
            <p className="text-slate-400 text-lg max-w-2xl mx-auto">
              Everything you need for smart, automated attendance management
            </p>
          </div>
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {features.map((f, i) => (
              <Card
                key={i}
                className="bg-slate-800/60 border-slate-700 hover:border-slate-600 transition-all duration-300 hover:-translate-y-1 hover:shadow-xl hover:shadow-blue-500/5"
              >
                <CardContent className="p-6">
                  <div className="mb-4">{f.icon}</div>
                  <h3 className="text-lg font-semibold text-white mb-2">{f.title}</h3>
                  <p className="text-slate-400 text-sm leading-relaxed">{f.desc}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Example Scenario */}
      <section className="py-20 px-6 max-w-7xl mx-auto">
        <div className="grid md:grid-cols-2 gap-12 items-center">
          <div>
            <img
              src={STUDENT_IMG}
              alt="Student Learning"
              className="rounded-2xl border border-slate-700 shadow-2xl"
            />
          </div>
          <div>
            <h2 className="text-3xl md:text-4xl font-bold mb-6">Example Scenario</h2>
            <div className="space-y-4">
              <div className="bg-slate-800/60 border border-slate-700 rounded-xl p-4">
                <div className="flex items-center gap-3 mb-2">
                  <Badge className="bg-blue-500/20 text-blue-300 border-blue-500/30">Class Duration</Badge>
                  <span className="text-white font-semibold">1 Hour</span>
                </div>
                <p className="text-slate-400 text-sm">System checks every 10 seconds = 360 checks total</p>
              </div>
              <div className="bg-slate-800/60 border border-slate-700 rounded-xl p-4">
                <div className="flex items-center gap-3 mb-2">
                  <Badge className="bg-emerald-500/20 text-emerald-300 border-emerald-500/30">Student Result</Badge>
                  <span className="text-white font-semibold">Present 50 mins</span>
                </div>
                <p className="text-slate-400 text-sm">Face detected most of the time, answered 2 quizzes</p>
              </div>
              <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-xl p-4">
                <div className="flex items-center gap-3">
                  <CheckCircle className="w-6 h-6 text-emerald-400" />
                  <span className="text-emerald-300 font-bold text-lg">✅ Marked Present — 83% Attendance</span>
                </div>
              </div>
            </div>
            <div className="mt-8 space-y-3">
              <div className="flex items-center gap-3 text-slate-300">
                <span className="text-red-400">❌</span> No proxy attendance
              </div>
              <div className="flex items-center gap-3 text-slate-300">
                <span className="text-red-400">❌</span> No fake presence
              </div>
              <div className="flex items-center gap-3 text-slate-300">
                <span className="text-emerald-400">✅</span> Continuous monitoring
              </div>
              <div className="flex items-center gap-3 text-slate-300">
                <span className="text-emerald-400">✅</span> Smart + automated
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-800 py-8 px-6">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Eye className="w-5 h-5 text-blue-400" />
            <span className="text-slate-400 font-medium">SmartAttend</span>
          </div>
          <p className="text-slate-500 text-sm">© 2026 Smart Attendance System. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
}