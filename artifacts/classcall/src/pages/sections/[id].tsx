import React, { useState } from 'react';
import { useRoute, Link } from 'wouter';
import { format } from 'date-fns';
import { 
  useGetSection, 
  useListClasses, 
  useGetSectionMembers,
  useCreateClass,
  useDeleteClass,
  useUpdateClass,
  getListClassesQueryKey,
  getGetSectionQueryKey,
  ClassStatus
} from '@workspace/api-client-react';
import { useAuth } from '@/hooks/use-auth';
import { useQueryClient } from '@tanstack/react-query';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { 
  Video, 
  Users, 
  Calendar, 
  Clock, 
  MoreVertical, 
  Copy, 
  ChevronLeft,
  Settings,
  Trash2,
  Edit2
} from 'lucide-react';

export default function SectionDetail() {
  const [, params] = useRoute('/sections/:id');
  const sectionId = Number(params?.id);
  const { user } = useAuth();
  const { toast } = useToast();
  
  const { data: section, isLoading: sectionLoading } = useGetSection(sectionId, {
    query: { enabled: !!sectionId }
  });
  
  const isTeacher = user?.id === section?.teacherId;

  const handleCopyCode = () => {
    if (section?.inviteCode) {
      navigator.clipboard.writeText(section.inviteCode);
      toast({ title: 'Invite code copied' });
    }
  };

  if (sectionLoading) {
    return <div className="p-8 text-center">Loading section...</div>;
  }

  if (!section) return <div className="p-8 text-center text-gray-500">Section not found</div>;

  return (
    <div className="flex-1 container mx-auto px-4 py-8 max-w-5xl">
      <div className="mb-8">
        <Link href="/dashboard" className="inline-flex items-center text-sm font-medium text-gray-500 hover:text-gray-900 mb-4 transition-colors">
          <ChevronLeft className="w-4 h-4 mr-1" /> Back to Dashboard
        </Link>
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 bg-white p-6 rounded-2xl border border-gray-200 shadow-sm">
          <div>
            <h1 className="text-3xl font-bold text-gray-900 tracking-tight">{section.name}</h1>
            {section.description && (
              <p className="text-gray-500 mt-2 max-w-2xl">{section.description}</p>
            )}
            <div className="flex items-center gap-4 mt-4 text-sm font-medium">
              <span className="flex items-center gap-1.5 text-gray-600 bg-gray-100 px-3 py-1 rounded-full">
                <Users className="w-4 h-4" /> {section.memberCount} Members
              </span>
              {!isTeacher && section.teacherName && (
                <span className="text-gray-600">Teacher: {section.teacherName}</span>
              )}
            </div>
          </div>
          
          {isTeacher && (
            <div className="bg-primary/5 border border-primary/20 rounded-xl p-4 flex flex-col items-center min-w-[140px]">
              <span className="text-xs font-semibold uppercase tracking-wider text-primary mb-1">Invite Code</span>
              <div className="flex items-center gap-2">
                <span className="text-xl font-mono font-bold text-gray-900 tracking-widest">{section.inviteCode}</span>
                <Button variant="ghost" size="icon" className="h-8 w-8 text-primary hover:text-primary hover:bg-primary/10" onClick={handleCopyCode}>
                  <Copy className="w-4 h-4" />
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>

      <Tabs defaultValue="classes" className="w-full">
        <TabsList className="grid w-full grid-cols-2 max-w-[400px] mb-8">
          <TabsTrigger value="classes">Classes</TabsTrigger>
          <TabsTrigger value="members">Members</TabsTrigger>
        </TabsList>
        <TabsContent value="classes" className="space-y-6">
          <ClassesList sectionId={sectionId} isTeacher={isTeacher} />
        </TabsContent>
        <TabsContent value="members">
          <MembersList sectionId={sectionId} />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function ClassesList({ sectionId, isTeacher }: { sectionId: number, isTeacher: boolean }) {
  const { data: classes, isLoading } = useListClasses(sectionId, {
    query: { enabled: !!sectionId }
  });

  if (isLoading) return <div className="py-12 text-center text-gray-500">Loading classes...</div>;

  const live = classes?.filter(c => c.status === 'live') || [];
  const scheduled = classes?.filter(c => c.status === 'scheduled') || [];
  const ended = classes?.filter(c => c.status === 'ended') || [];

  return (
    <div className="space-y-8">
      {isTeacher && (
        <div className="flex justify-end">
          <CreateClassDialog sectionId={sectionId} />
        </div>
      )}

      {live.length > 0 && (
        <section>
          <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
            <span className="relative flex h-3 w-3">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-3 w-3 bg-green-500"></span>
            </span>
            Live Now
          </h3>
          <div className="grid gap-4">
            {live.map(c => (
              <ClassCard key={c.id} classItem={c} isTeacher={isTeacher} />
            ))}
          </div>
        </section>
      )}

      {scheduled.length > 0 && (
        <section>
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Upcoming</h3>
          <div className="grid gap-4">
            {scheduled.map(c => (
              <ClassCard key={c.id} classItem={c} isTeacher={isTeacher} />
            ))}
          </div>
        </section>
      )}

      {ended.length > 0 && (
        <section>
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Past Classes</h3>
          <div className="grid gap-4">
            {ended.map(c => (
              <ClassCard key={c.id} classItem={c} isTeacher={isTeacher} />
            ))}
          </div>
        </section>
      )}

      {(!classes || classes.length === 0) && (
        <div className="text-center py-20 bg-white border border-gray-200 rounded-xl border-dashed">
          <Video className="w-12 h-12 text-gray-300 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-900">No classes yet</h3>
          <p className="text-gray-500 mt-1">
            {isTeacher ? "Schedule your first class to get started." : "Your teacher hasn't scheduled any classes yet."}
          </p>
        </div>
      )}
    </div>
  );
}

function ClassCard({ classItem, isTeacher }: { classItem: any, isTeacher: boolean }) {
  const queryClient = useQueryClient();
  const deleteMutation = useDeleteClass(classItem.id);
  const { toast } = useToast();

  const isLive = classItem.status === 'live';
  const isEnded = classItem.status === 'ended';
  const isScheduled = classItem.status === 'scheduled';

  const handleDelete = () => {
    if (confirm('Are you sure you want to delete this class?')) {
      deleteMutation.mutate(undefined, {
        onSuccess: () => {
          toast({ title: 'Class deleted' });
          queryClient.invalidateQueries({ queryKey: getListClassesQueryKey(classItem.sectionId) });
        }
      });
    }
  };

  const getActionLink = () => {
    if (isLive) return `/classes/${classItem.id}/room`;
    if (isEnded) return `/classes/${classItem.id}/recording`;
    if (isTeacher && isScheduled) return `/classes/${classItem.id}/setup`;
    return null;
  };

  const actionLink = getActionLink();

  return (
    <div className={`bg-white border rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-all ${isLive ? 'border-green-200 shadow-md ring-1 ring-green-50' : 'border-gray-200 hover:border-gray-300'}`}>
      <div className="flex-1">
        <div className="flex items-center gap-2 mb-2">
          {isLive && <Badge className="bg-green-500 hover:bg-green-600">LIVE</Badge>}
          {isScheduled && <Badge variant="secondary" className="bg-yellow-100 text-yellow-800 hover:bg-yellow-100">SCHEDULED</Badge>}
          {isEnded && <Badge variant="outline" className="text-gray-500">ENDED</Badge>}
          <h4 className="text-lg font-semibold text-gray-900">{classItem.title}</h4>
        </div>
        
        {classItem.description && (
          <p className="text-gray-600 text-sm mb-3 line-clamp-2">{classItem.description}</p>
        )}
        
        <div className="flex flex-wrap items-center gap-4 text-sm font-medium text-gray-500">
          {classItem.scheduledAt && (
            <div className="flex items-center gap-1.5">
              <Calendar className="w-4 h-4" />
              {format(new Date(classItem.scheduledAt), 'MMM d, yyyy')}
            </div>
          )}
          {classItem.scheduledAt && (
            <div className="flex items-center gap-1.5">
              <Clock className="w-4 h-4" />
              {format(new Date(classItem.scheduledAt), 'h:mm a')}
            </div>
          )}
        </div>
      </div>
      
      <div className="flex items-center gap-3 mt-4 sm:mt-0">
        {actionLink && (
          <Button asChild variant={isLive ? "default" : "secondary"} className={isLive ? "bg-green-600 hover:bg-green-700 shadow-sm" : ""}>
            <Link href={actionLink}>
              {isLive ? 'Join Now' : isEnded ? 'View Recording' : 'Setup Class'}
            </Link>
          </Button>
        )}
        
        {isTeacher && isScheduled && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon">
                <MoreVertical className="w-4 h-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem className="text-destructive focus:text-destructive cursor-pointer" onClick={handleDelete}>
                <Trash2 className="w-4 h-4 mr-2" /> Delete Class
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
    </div>
  );
}

function CreateClassDialog({ sectionId }: { sectionId: number }) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [scheduledDate, setScheduledDate] = useState('');
  const [scheduledTime, setScheduledTime] = useState('');
  const [attendanceInterval, setAttendanceInterval] = useState(15);
  
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const createMutation = useCreateClass(sectionId);

  const handleCreate = () => {
    if (!title.trim()) return;
    
    let scheduledAtStr = undefined;
    if (scheduledDate && scheduledTime) {
      // Ensure local timezone parsing
      const dt = new Date(`${scheduledDate}T${scheduledTime}`);
      if (!isNaN(dt.getTime())) {
        scheduledAtStr = dt.toISOString();
      }
    }
    
    createMutation.mutate(
      { 
        sectionId,
        data: { 
          title, 
          description,
          scheduledAt: scheduledAtStr,
          attendanceIntervalMinutes: attendanceInterval,
          quizEnabledPremade: true,
          quizEnabledLive: true
        } 
      },
      {
        onSuccess: () => {
          toast({ title: 'Class scheduled successfully' });
          queryClient.invalidateQueries({ queryKey: getListClassesQueryKey(sectionId) });
          setOpen(false);
          // reset
          setTitle('');
          setDescription('');
          setScheduledDate('');
          setScheduledTime('');
        },
        onError: (err: any) => {
          toast({ 
            variant: 'destructive', 
            title: 'Failed to schedule class',
            description: err?.error || 'Please try again.'
          });
        }
      }
    );
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="gap-2">
          <Video className="w-4 h-4" /> Schedule Class
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>Schedule a new class</DialogTitle>
        </DialogHeader>
        <div className="grid gap-5 py-4">
          <div className="grid gap-2">
            <Label htmlFor="title">Class Title</Label>
            <Input id="title" value={title} onChange={e => setTitle(e.target.value)} placeholder="e.g. Lecture 1: Introduction" />
          </div>
          
          <div className="grid gap-2">
            <Label htmlFor="description">Description (optional)</Label>
            <Textarea id="description" value={description} onChange={e => setDescription(e.target.value)} placeholder="What will this class cover?" rows={3} />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="grid gap-2">
              <Label htmlFor="date">Date (optional)</Label>
              <Input id="date" type="date" value={scheduledDate} onChange={e => setScheduledDate(e.target.value)} />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="time">Time (optional)</Label>
              <Input id="time" type="time" value={scheduledTime} onChange={e => setScheduledTime(e.target.value)} />
            </div>
          </div>

          <div className="grid gap-2">
            <Label>Random Attendance Checks</Label>
            <div className="flex items-center gap-4 mt-1">
              <Input 
                type="number" 
                min={5} 
                max={60} 
                className="w-24" 
                value={attendanceInterval} 
                onChange={e => setAttendanceInterval(Number(e.target.value))} 
              />
              <span className="text-sm text-gray-500">minutes (average interval)</span>
            </div>
          </div>
        </div>
        <DialogFooter>
          <Button onClick={handleCreate} disabled={!title.trim() || createMutation.isPending}>
            {createMutation.isPending ? 'Scheduling...' : 'Schedule Class'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function MembersList({ sectionId }: { sectionId: number }) {
  const { data: members, isLoading } = useGetSectionMembers(sectionId, {
    query: { enabled: !!sectionId }
  });

  if (isLoading) return <div className="py-12 text-center text-gray-500">Loading members...</div>;
  if (!members || members.length === 0) return <div className="py-12 text-center text-gray-500">No members yet.</div>;

  return (
    <div className="bg-white border rounded-xl overflow-hidden shadow-sm">
      <div className="divide-y divide-gray-100">
        {members.map(member => (
          <div key={member.userId} className="flex items-center gap-4 p-4 hover:bg-gray-50/50 transition-colors">
            <Avatar className="h-10 w-10 border border-gray-200">
              <AvatarImage src={member.avatar || undefined} alt={member.name} />
              <AvatarFallback className="bg-primary/5 text-primary">
                {member.name.substring(0, 2).toUpperCase()}
              </AvatarFallback>
            </Avatar>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-gray-900 truncate">{member.name}</p>
              <p className="text-xs text-gray-500 truncate">{member.email}</p>
            </div>
            <div>
              <Badge variant={member.role === 'teacher' ? 'default' : 'secondary'} className={member.role === 'teacher' ? '' : 'bg-gray-100 text-gray-600'}>
                {member.role === 'teacher' ? 'Teacher' : 'Student'}
              </Badge>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
