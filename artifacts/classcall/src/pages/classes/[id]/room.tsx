import React, { useEffect, useState, useRef } from 'react';
import { useRoute, Link, useLocation } from 'wouter';
import { 
  useGetClass, 
  useGetClassPerformance,
  useListMessages,
  useSendMessage,
  useListHandRaises,
  useRaiseHand,
  useLowerHand,
  useEndClass,
  useTriggerAttendanceCheck,
  useRespondToAttendance,
  useSubmitQuizAttempt,
  useGetZoomSignature,
  getGetClassPerformanceQueryKey,
  getListMessagesQueryKey,
  getListHandRaisesQueryKey,
  getGetClassQueryKey,
  ChatMessage
} from '@workspace/api-client-react';
import { useAuth } from '@/hooks/use-auth';
import { useWebSocket } from '@/hooks/use-websocket';
import { useQueryClient } from '@tanstack/react-query';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Progress } from '@/components/ui/progress';
import { useToast } from '@/hooks/use-toast';
import { 
  MessageSquare, 
  Hand, 
  Users, 
  Send, 
  LogOut, 
  Clock, 
  Video,
  CheckCircle,
  AlertCircle
} from 'lucide-react';
import { format } from 'date-fns';

export default function ClassRoom() {
  const [, params] = useRoute('/classes/:id/room');
  const classId = Number(params?.id);
  const [, setLocation] = useLocation();
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  const [elapsedTime, setElapsedTime] = useState('00:00:00');
  const [activeAttendanceCheckId, setActiveAttendanceCheckId] = useState<number | null>(null);
  const [activeQuiz, setActiveQuiz] = useState<any | null>(null);

  const { data: classInfo, isLoading: classLoading } = useGetClass(classId, {
    query: { enabled: !!classId }
  });
  
  const { subscribe } = useWebSocket(classId);

  // Setup WebSocket listeners
  useEffect(() => {
    if (!classId) return;
    
    const unsubMsg = subscribe('chat_message', () => {
      queryClient.invalidateQueries({ queryKey: getListMessagesQueryKey(classId) });
    });
    
    const unsubHand = subscribe('hand_raise', () => {
      queryClient.invalidateQueries({ queryKey: getListHandRaisesQueryKey(classId) });
    });
    
    const unsubPerf = subscribe('performance_update', () => {
      queryClient.invalidateQueries({ queryKey: getGetClassPerformanceQueryKey(classId) });
    });

    const unsubAttendance = subscribe('attendance_check', (payload) => {
      if (user?.role === 'student') {
        setActiveAttendanceCheckId(payload.checkId);
      }
    });

    const unsubQuiz = subscribe('quiz_trigger', (payload) => {
      if (user?.role === 'student') {
        setActiveQuiz(payload.quiz);
      }
    });

    const unsubEnd = subscribe('class_ended', () => {
      toast({ title: 'Class ended by teacher' });
      setLocation(`/classes/${classId}/recording`);
    });

    return () => {
      unsubMsg();
      unsubHand();
      unsubPerf();
      unsubAttendance();
      unsubQuiz();
      unsubEnd();
    };
  }, [classId, subscribe, queryClient, user?.role, setLocation, toast]);

  // Timer
  useEffect(() => {
    if (classInfo?.startedAt && classInfo.status === 'live') {
      const start = new Date(classInfo.startedAt).getTime();
      const interval = setInterval(() => {
        const now = new Date().getTime();
        const diff = now - start;
        const h = Math.floor(diff / (1000 * 60 * 60));
        const m = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
        const s = Math.floor((diff % (1000 * 60)) / 1000);
        setElapsedTime(
          `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`
        );
      }, 1000);
      return () => clearInterval(interval);
    }
  }, [classInfo]);

  const isTeacher = user?.id === classInfo?.teacherId;
  const endMutation = useEndClass(classId);

  const handleEndClass = () => {
    if (confirm('Are you sure you want to end this class for everyone?')) {
      endMutation.mutate(undefined, {
        onSuccess: () => {
          toast({ title: 'Class ended' });
          setLocation(`/sections/${classInfo?.sectionId}`);
        }
      });
    }
  };

  if (classLoading) return <div className="flex h-screen items-center justify-center bg-black text-white">Connecting...</div>;
  if (!classInfo) return <div className="p-12 text-center">Class not found</div>;
  
  if (classInfo.status === 'ended') {
    setLocation(`/classes/${classId}/recording`);
    return null;
  }

  return (
    <div className="flex flex-col h-screen bg-gray-950 text-gray-200 overflow-hidden font-sans">
      {/* Top Bar */}
      <div className="h-14 bg-gray-900 border-b border-gray-800 flex items-center justify-between px-4 shrink-0 z-10">
        <div className="flex items-center gap-3">
          <Badge className="bg-red-500 hover:bg-red-600 text-white border-0 font-bold px-2 py-0.5 shadow-[0_0_10px_rgba(239,68,68,0.5)]">LIVE</Badge>
          <h1 className="font-semibold text-white tracking-tight">{classInfo.title}</h1>
        </div>
        <div className="flex items-center gap-6">
          <div className="flex items-center gap-1.5 text-sm font-mono bg-gray-800 px-3 py-1 rounded-md text-gray-300">
            <Clock className="w-4 h-4 text-gray-400" />
            {elapsedTime}
          </div>
          {isTeacher ? (
            <Button variant="destructive" size="sm" className="font-bold" onClick={handleEndClass} disabled={endMutation.isPending}>
              End Class
            </Button>
          ) : (
            <Button variant="ghost" size="sm" className="text-gray-400 hover:text-white" asChild>
              <Link href={`/dashboard`}><LogOut className="w-4 h-4 mr-2" /> Leave</Link>
            </Button>
          )}
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left Panel: Zoom / Video */}
        <div className="flex-1 relative flex flex-col min-w-0 bg-black">
          <div className="flex-1 relative" id="zoom-meeting-container">
            {/* Zoom SDK mounting point */}
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <Video className="w-16 h-16 text-gray-700 mb-4 opacity-50" />
              <p className="text-gray-400 font-medium">Video connecting...</p>
              <p className="text-gray-600 text-sm mt-2 max-w-md text-center">Zoom Meeting SDK is initializing. In a real environment, the video streams would appear here.</p>
            </div>
          </div>
          
          {/* Thumbnails row */}
          <ParticipantsThumbnails classId={classId} />
        </div>

        {/* Right Panel: Tabs */}
        <div className="w-[340px] shrink-0 flex flex-col bg-gray-900 border-l border-gray-800 h-full">
          <Tabs defaultValue="chat" className="flex-1 flex flex-col">
            <TabsList className="w-full rounded-none h-12 bg-gray-900 border-b border-gray-800 p-0">
              <TabsTrigger value="chat" className="flex-1 rounded-none h-full data-[state=active]:bg-gray-800 data-[state=active]:text-white">
                <MessageSquare className="w-4 h-4 mr-2" /> Chat
              </TabsTrigger>
              <TabsTrigger value="hands" className="flex-1 rounded-none h-full data-[state=active]:bg-gray-800 data-[state=active]:text-white">
                <Hand className="w-4 h-4 mr-2" /> Hands
              </TabsTrigger>
              <TabsTrigger value="participants" className="flex-1 rounded-none h-full data-[state=active]:bg-gray-800 data-[state=active]:text-white">
                <Users className="w-4 h-4 mr-2" /> People
              </TabsTrigger>
            </TabsList>
            
            <div className="flex-1 overflow-hidden relative">
              <TabsContent value="chat" className="absolute inset-0 m-0 border-0 flex flex-col outline-none data-[state=inactive]:hidden">
                <ChatTab classId={classId} />
              </TabsContent>
              <TabsContent value="hands" className="absolute inset-0 m-0 border-0 outline-none data-[state=inactive]:hidden">
                <HandsTab classId={classId} isTeacher={isTeacher} />
              </TabsContent>
              <TabsContent value="participants" className="absolute inset-0 m-0 border-0 outline-none data-[state=inactive]:hidden">
                <ParticipantsTab classId={classId} />
              </TabsContent>
            </div>
          </Tabs>
        </div>
      </div>

      {/* Bottom Bar (Teacher Tools) */}
      {isTeacher && (
        <div className="h-16 bg-gray-900 border-t border-gray-800 shrink-0 px-4 flex items-center justify-center gap-4 z-10">
          <TeacherTools classId={classId} />
        </div>
      )}

      {/* Overlays */}
      {activeAttendanceCheckId && (
        <AttendanceOverlay 
          checkId={activeAttendanceCheckId} 
          onComplete={() => setActiveAttendanceCheckId(null)} 
        />
      )}
      
      {activeQuiz && (
        <QuizOverlay 
          quiz={activeQuiz} 
          onComplete={() => setActiveQuiz(null)} 
        />
      )}
    </div>
  );
}

function TeacherTools({ classId }: { classId: number }) {
  const { toast } = useToast();
  const triggerAttendance = useTriggerAttendanceCheck(classId);

  const handleAttendance = () => {
    triggerAttendance.mutate(undefined, {
      onSuccess: () => toast({ title: 'Attendance check sent to all students' })
    });
  };

  return (
    <>
      <Button 
        variant="secondary" 
        className="bg-gray-800 hover:bg-gray-700 text-white border border-gray-700 font-medium"
        onClick={handleAttendance}
        disabled={triggerAttendance.isPending}
      >
        <CheckCircle className="w-4 h-4 mr-2 text-primary" /> 
        Trigger Attendance
      </Button>
      {/* Real app would have a toggle for live quiz auto-generation here */}
    </>
  );
}

function ParticipantsThumbnails({ classId }: { classId: number }) {
  const { data: participants } = useGetClassPerformance(classId, {
    query: { refetchInterval: 10000 }
  });

  if (!participants || participants.length === 0) return null;

  return (
    <div className="h-[120px] bg-gray-900 border-t border-gray-800 shrink-0 flex items-center overflow-x-auto px-4 gap-2 scrollbar-thin scrollbar-thumb-gray-700">
      {participants.map(p => (
        <div key={p.userId} className="relative w-32 h-[84px] bg-gray-800 rounded-lg overflow-hidden shrink-0 border border-gray-700 group">
          <div className="absolute inset-0 flex items-center justify-center">
            <Avatar className="h-12 w-12">
              <AvatarImage src={p.avatar || undefined} />
              <AvatarFallback className="bg-gray-700 text-gray-300 font-medium">
                {p.name.substring(0, 2).toUpperCase()}
              </AvatarFallback>
            </Avatar>
          </div>
          <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/80 to-transparent p-2">
            <p className="text-xs font-medium text-white truncate drop-shadow-md">{p.name}</p>
          </div>
          {/* Performance indicator overlay */}
          <div className="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded text-[10px] font-bold bg-black/60 text-white backdrop-blur-sm border border-white/10">
            {Math.round(p.cumulativePercentage)}%
          </div>
        </div>
      ))}
    </div>
  );
}

function ChatTab({ classId }: { classId: number }) {
  const { data: messages } = useListMessages(classId, {
    query: { refetchInterval: 3000 }
  });
  const sendMutation = useSendMessage(classId);
  const [input, setInput] = useState('');
  const { user } = useAuth();
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSend = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!input.trim()) return;
    
    sendMutation.mutate({ data: { content: input } }, {
      onSuccess: () => setInput('')
    });
  };

  return (
    <div className="flex flex-col h-full bg-gray-900 text-sm">
      <div className="flex-1 overflow-y-auto p-4 space-y-4 scrollbar-thin scrollbar-thumb-gray-700">
        {messages?.map((msg: ChatMessage) => {
          const isMe = msg.userId === user?.id;
          return (
            <div key={msg.id} className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}>
              {!isMe && <span className="text-xs text-gray-500 mb-1 ml-1">{msg.userName}</span>}
              <div className={`px-3 py-2 rounded-xl max-w-[85%] ${
                isMe 
                  ? 'bg-primary text-primary-foreground rounded-tr-sm' 
                  : 'bg-gray-800 text-gray-200 rounded-tl-sm border border-gray-700'
              }`}>
                {msg.content}
              </div>
            </div>
          );
        })}
        <div ref={messagesEndRef} />
      </div>
      <div className="p-3 bg-gray-900 border-t border-gray-800">
        <form onSubmit={handleSend} className="flex gap-2">
          <Input 
            value={input}
            onChange={e => setInput(e.target.value)}
            placeholder="Type a message..." 
            className="bg-gray-800 border-gray-700 text-gray-200 focus-visible:ring-primary focus-visible:ring-offset-0 placeholder:text-gray-500 h-9"
          />
          <Button type="submit" size="icon" className="h-9 w-9 shrink-0" disabled={!input.trim() || sendMutation.isPending}>
            <Send className="w-4 h-4" />
          </Button>
        </form>
      </div>
    </div>
  );
}

function HandsTab({ classId, isTeacher }: { classId: number, isTeacher: boolean }) {
  const { data: hands } = useListHandRaises(classId, {
    query: { refetchInterval: 3000 }
  });
  const { user } = useAuth();
  const raiseMutation = useRaiseHand(classId);
  const lowerMutation = useLowerHand(classId);

  const iHaveHandRaised = hands?.some(h => h.userId === user?.id);

  const toggleHand = () => {
    if (iHaveHandRaised) {
      lowerMutation.mutate(undefined);
    } else {
      raiseMutation.mutate(undefined);
    }
  };

  return (
    <div className="flex flex-col h-full bg-gray-900 p-4">
      {!isTeacher && (
        <Button 
          className={`w-full mb-6 font-medium ${iHaveHandRaised ? 'bg-yellow-500 hover:bg-yellow-600 text-yellow-950' : 'bg-gray-800 hover:bg-gray-700 text-white border border-gray-700'}`}
          onClick={toggleHand}
          disabled={raiseMutation.isPending || lowerMutation.isPending}
        >
          <Hand className="w-4 h-4 mr-2" />
          {iHaveHandRaised ? 'Lower Hand' : 'Raise Hand'}
        </Button>
      )}

      <h3 className="text-xs font-semibold uppercase tracking-wider text-gray-500 mb-3">
        Raised Hands ({hands?.length || 0})
      </h3>
      
      <div className="flex-1 overflow-y-auto space-y-2 scrollbar-thin scrollbar-thumb-gray-700">
        {hands?.map((hand, i) => (
          <div key={hand.id} className="flex items-center gap-3 p-2 rounded-lg bg-gray-800/50 border border-gray-800">
            <div className="w-6 h-6 rounded-full bg-gray-800 text-gray-400 flex items-center justify-center text-xs font-bold shrink-0 border border-gray-700">
              {i + 1}
            </div>
            <Avatar className="h-8 w-8">
              <AvatarImage src={hand.avatar || undefined} />
              <AvatarFallback className="bg-gray-700 text-gray-300 text-xs">
                {hand.userName.substring(0, 2).toUpperCase()}
              </AvatarFallback>
            </Avatar>
            <span className="text-sm font-medium text-gray-200 truncate flex-1">{hand.userName}</span>
            <Hand className="w-4 h-4 text-yellow-500 shrink-0" />
          </div>
        ))}
        {(!hands || hands.length === 0) && (
          <div className="text-center text-gray-500 text-sm mt-10">No hands raised</div>
        )}
      </div>
    </div>
  );
}

function ParticipantsTab({ classId }: { classId: number }) {
  const { data: participants } = useGetClassPerformance(classId, {
    query: { refetchInterval: 10000 }
  });

  return (
    <div className="flex flex-col h-full bg-gray-900 p-4">
      <h3 className="text-xs font-semibold uppercase tracking-wider text-gray-500 mb-3">
        In Class ({participants?.length || 0})
      </h3>
      <div className="flex-1 overflow-y-auto space-y-1 scrollbar-thin scrollbar-thumb-gray-700">
        {participants?.map(p => (
          <div key={p.userId} className="flex items-center gap-3 p-2 rounded-lg hover:bg-gray-800/50 transition-colors group">
            <Avatar className="h-8 w-8 shrink-0">
              <AvatarImage src={p.avatar || undefined} />
              <AvatarFallback className="bg-gray-800 text-gray-300 text-xs border border-gray-700">
                {p.name.substring(0, 2).toUpperCase()}
              </AvatarFallback>
            </Avatar>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-gray-200 truncate">{p.name}</p>
            </div>
            <div className={`text-xs font-bold px-1.5 py-0.5 rounded ${p.cumulativePercentage >= 80 ? 'bg-green-900/30 text-green-400' : p.cumulativePercentage >= 60 ? 'bg-yellow-900/30 text-yellow-400' : 'bg-red-900/30 text-red-400'}`}>
              {Math.round(p.cumulativePercentage)}%
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function AttendanceOverlay({ checkId, onComplete }: { checkId: number, onComplete: () => void }) {
  const respondMutation = useRespondToAttendance(checkId);
  
  const handleRespond = () => {
    respondMutation.mutate(undefined, {
      onSuccess: onComplete
    });
  };

  return (
    <div className="absolute inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl p-8 max-w-md w-full shadow-2xl text-center transform animate-in zoom-in-95 duration-200">
        <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-6">
          <AlertCircle className="w-8 h-8 text-primary" />
        </div>
        <h2 className="text-2xl font-bold text-gray-900 mb-2">Attendance Check</h2>
        <p className="text-gray-500 mb-8">Your teacher is checking attendance. Please confirm you are present.</p>
        <Button 
          size="lg" 
          className="w-full text-lg font-bold h-14" 
          onClick={handleRespond}
          disabled={respondMutation.isPending}
        >
          {respondMutation.isPending ? 'Confirming...' : "Yes, I'm here!"}
        </Button>
      </div>
    </div>
  );
}

function QuizOverlay({ quiz, onComplete }: { quiz: any, onComplete: () => void }) {
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [timeLeft, setTimeLeft] = useState(15); // 15s per question
  const submitMutation = useSubmitQuizAttempt(quiz.id);

  useEffect(() => {
    const timer = setInterval(() => {
      setTimeLeft(prev => {
        if (prev <= 1) {
          clearInterval(timer);
          handleSubmit(); // Auto-submit when time's up
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const handleSubmit = () => {
    // Basic logic for a single question pop-up quiz
    const questionId = quiz.questions[0]?.id || 0;
    submitMutation.mutate(
      { data: { answers: [{ questionId, selectedOption: selectedOption ?? -1 }] } },
      { onSuccess: onComplete, onError: onComplete }
    );
  };

  const q = quiz.questions[0];
  if (!q) return null;

  return (
    <div className="absolute inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl p-8 max-w-xl w-full shadow-2xl">
        <div className="flex items-center justify-between mb-6">
          <Badge className="bg-purple-100 text-purple-800 hover:bg-purple-100 font-bold border-0">POP QUIZ</Badge>
          <div className={`font-mono text-xl font-bold ${timeLeft <= 5 ? 'text-red-500 animate-pulse' : 'text-gray-900'}`}>
            00:{timeLeft.toString().padStart(2, '0')}
          </div>
        </div>
        
        <h3 className="text-xl font-semibold text-gray-900 mb-6 leading-relaxed">
          {q.text}
        </h3>
        
        <div className="space-y-3 mb-8">
          {q.options.map((opt: string, idx: number) => (
            <button
              key={idx}
              className={`w-full text-left p-4 rounded-xl border-2 transition-all font-medium ${
                selectedOption === idx 
                  ? 'border-primary bg-primary/5 text-primary' 
                  : 'border-gray-200 hover:border-primary/40 hover:bg-gray-50 text-gray-700'
              }`}
              onClick={() => setSelectedOption(idx)}
            >
              <span className="inline-block w-6 text-gray-400 font-normal mr-2">{String.fromCharCode(65 + idx)}.</span>
              {opt}
            </button>
          ))}
        </div>
        
        <Button 
          className="w-full font-bold h-12" 
          onClick={handleSubmit}
          disabled={selectedOption === null || submitMutation.isPending}
        >
          Submit Answer
        </Button>
      </div>
    </div>
  );
}
