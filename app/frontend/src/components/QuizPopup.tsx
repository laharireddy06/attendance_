import { useState, useEffect, useCallback, useRef, type RefObject } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Brain, Clock } from 'lucide-react';

interface Quiz {
  id?: string | number;
  question: string;
  options: string[];
  correctIndex: number;
  type: 'math' | 'attention' | 'action';
  timestampSeconds?: number;
}

interface QuizPopupProps {
  isActive: boolean;
  onQuizAnswered: (correct: boolean) => void;
  scheduledQuizzes?: Quiz[];
  videoRef?: RefObject<HTMLVideoElement | null>;
  getCurrentVideoTime?: () => number | null;
  intervalMs?: number;
}

const QUIZ_POOL: Quiz[] = [
  { id: 'random-1', question: 'What is 7 + 8?', options: ['13', '14', '15', '16'], correctIndex: 2, type: 'math' },
  { id: 'random-2', question: 'What is 12 × 3?', options: ['33', '36', '39', '42'], correctIndex: 1, type: 'math' },
  { id: 'random-3', question: 'What is 45 - 17?', options: ['26', '27', '28', '29'], correctIndex: 2, type: 'math' },
  { id: 'random-4', question: 'What is 9 × 6?', options: ['48', '52', '54', '56'], correctIndex: 2, type: 'math' },
  { id: 'random-5', question: 'What is 100 ÷ 4?', options: ['20', '25', '30', '35'], correctIndex: 1, type: 'math' },
  { id: 'random-6', question: 'Which color is NOT in a rainbow?', options: ['Pink', 'Violet', 'Indigo', 'Green'], correctIndex: 0, type: 'attention' },
  { id: 'random-7', question: 'How many days in a week?', options: ['5', '6', '7', '8'], correctIndex: 2, type: 'attention' },
  { id: 'random-8', question: 'What is the capital of France?', options: ['London', 'Berlin', 'Madrid', 'Paris'], correctIndex: 3, type: 'attention' },
  { id: 'random-9', question: 'Click the correct answer to confirm you are present!', options: ['I am here', 'Skip', 'Later', 'Not now'], correctIndex: 0, type: 'action' },
  { id: 'random-10', question: 'Prove you are paying attention: Select "Confirm"', options: ['Deny', 'Skip', 'Confirm', 'Cancel'], correctIndex: 2, type: 'action' },
];

export default function QuizPopup({
  isActive,
  onQuizAnswered,
  scheduledQuizzes = [],
  videoRef,
  getCurrentVideoTime,
  intervalMs = 120000
}: QuizPopupProps) {
  const [showQuiz, setShowQuiz] = useState(false);
  const [currentQuiz, setCurrentQuiz] = useState<Quiz | null>(null);
  const [selectedAnswer, setSelectedAnswer] = useState<number | null>(null);
  const [result, setResult] = useState<'correct' | 'wrong' | null>(null);
  const [timeLeft, setTimeLeft] = useState(30);
  const triggeredQuizIdsRef = useRef<Set<string | number>>(new Set());

  const getQuizUniqueId = useCallback((quiz: Quiz, index: number) => {
    if (quiz.id != null) return quiz.id;
    return `${quiz.timestampSeconds ?? 'na'}-${quiz.type}-${index}-${quiz.question.slice(0, 24)}`;
  }, []);

  const getVideoCurrentTime = useCallback(() => {
    if (getCurrentVideoTime) {
      return getCurrentVideoTime();
    }
    if (videoRef?.current) {
      return videoRef.current.currentTime;
    }
    return null;
  }, [getCurrentVideoTime, videoRef]);

  const showScheduledQuiz = useCallback((quiz: Quiz) => {
    console.debug('[QuizPopup] showScheduledQuiz', { quiz });
    setCurrentQuiz(quiz);
    setSelectedAnswer(null);
    setResult(null);
    setTimeLeft(30);
    setShowQuiz(true);
  }, []);

  const showRandomQuiz = useCallback(() => {
    const randomQuiz = QUIZ_POOL[Math.floor(Math.random() * QUIZ_POOL.length)];
    console.debug('[QuizPopup] showRandomQuiz', { randomQuiz });
    showScheduledQuiz(randomQuiz);
  }, [showScheduledQuiz]);

  useEffect(() => {
    if (!isActive) return;

    const pollTime = () => {
      const currentTime = getVideoCurrentTime();
      console.debug('[QuizPopup] pollTime', {
        currentTime,
        showQuiz,
        scheduledQuizzesCount: scheduledQuizzes.length,
        triggeredIds: Array.from(triggeredQuizIdsRef.current)
      });

      if (currentTime == null || showQuiz) return;

      const dueQuizEntry = scheduledQuizzes
        .map((quiz, index) => ({
          quiz,
          key: getQuizUniqueId(quiz, index)
        }))
        .filter((entry) =>
          !triggeredQuizIdsRef.current.has(entry.key) &&
          entry.quiz.timestampSeconds != null &&
          currentTime >= entry.quiz.timestampSeconds
        )
        .sort((a, b) => (a.quiz.timestampSeconds ?? 0) - (b.quiz.timestampSeconds ?? 0))[0];

      if (dueQuizEntry) {
        console.debug('[QuizPopup] trigger scheduled quiz', {
          key: dueQuizEntry.key,
          quiz: dueQuizEntry.quiz
        });
        triggeredQuizIdsRef.current.add(dueQuizEntry.key);
        showScheduledQuiz(dueQuizEntry.quiz);
      }
    };

    const interval = window.setInterval(pollTime, 750);
    const startup = window.setTimeout(pollTime, 500);

    return () => {
      window.clearInterval(interval);
      window.clearTimeout(startup);
    };
  }, [isActive, getVideoCurrentTime, scheduledQuizzes, showQuiz, showScheduledQuiz]);

  useEffect(() => {
    if (!isActive || scheduledQuizzes.length > 0) return;

    const firstTimeout = setTimeout(showRandomQuiz, 30000);
    const interval = setInterval(showRandomQuiz, intervalMs);

    return () => {
      clearTimeout(firstTimeout);
      clearInterval(interval);
    };
  }, [isActive, intervalMs, scheduledQuizzes.length, showRandomQuiz]);

  useEffect(() => {
    if (!showQuiz || result) return;

    console.debug('[QuizPopup] countdown', { timeLeft, quizId: currentQuiz?.id });

    if (timeLeft <= 0) {
      console.debug('[QuizPopup] time expired', { quizId: currentQuiz?.id });
      setResult('wrong');
      onQuizAnswered(false);
      setTimeout(() => setShowQuiz(false), 2000);
      return;
    }

    const timer = setTimeout(() => setTimeLeft((t) => t - 1), 1000);
    return () => clearTimeout(timer);
  }, [showQuiz, timeLeft, result, onQuizAnswered, currentQuiz]);

  const handleAnswer = (index: number) => {
    if (result || !currentQuiz) return;

    console.debug('[QuizPopup] handleAnswer', {
      quizId: currentQuiz.id,
      selectedIndex: index,
      isCorrect: index === currentQuiz.correctIndex
    });

    setSelectedAnswer(index);
    const isCorrect = index === currentQuiz.correctIndex;

    setResult(isCorrect ? 'correct' : 'wrong');
    onQuizAnswered(isCorrect);

    setTimeout(() => setShowQuiz(false), 2000);
  };

  return (
    <Dialog open={showQuiz} onOpenChange={() => {}}>
      <DialogContent className="bg-slate-900 border-slate-700 text-white sm:max-w-md h-[80vh] flex flex-col overflow-hidden">

        {/* Header */}
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Brain className="w-5 h-5 text-purple-400" />
            Attention Check
          </DialogTitle>
          <DialogDescription className="text-slate-400">
            Answer correctly to confirm your presence
          </DialogDescription>
        </DialogHeader>

        {currentQuiz && (
          <>
            {/* ✅ Scrollable Area */}
            <div className="flex-1 overflow-y-auto mt-2 space-y-4 pr-2 min-h-0">

              {!result && (
                <div className="flex items-center gap-2 text-amber-400">
                  <Clock className="w-4 h-4" />
                  <span>{timeLeft}s remaining</span>
                </div>
              )}

              <p className="text-lg">{currentQuiz.question}</p>

              <div className="grid grid-cols-2 gap-3">
                {currentQuiz.options.map((opt, i) => (
                  <Button key={i} onClick={() => handleAnswer(i)}>
                    {opt}
                  </Button>
                ))}
              </div>

              {/* Extra spacing for smooth scroll */}
              <div className="h-4" />
            </div>

            {/* ✅ Fixed Footer */}
            <div className="pt-4 border-t border-slate-700 shrink-0">
              <Button
                className="w-full bg-purple-600 hover:bg-purple-700 !sticky bottom-0"
                onClick={() => setShowQuiz(false)}
           
              >
                End Session
              </Button>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}