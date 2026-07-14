import React, { useState } from 'react';
import { Link } from 'wouter';
import { useAuth } from '@/hooks/use-auth';
import { useListSections, useJoinSectionByCode, useCreateSection, getListSectionsQueryKey } from '@workspace/api-client-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { Plus, Users, LayoutGrid, Users as UsersIcon, BookOpen } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

export default function Dashboard() {
  const { user } = useAuth();
  const { data: sections, isLoading } = useListSections();
  
  if (isLoading) {
    return (
      <div className="flex-1 container mx-auto px-4 py-8 max-w-7xl animate-pulse">
        <div className="h-10 w-48 bg-gray-200 rounded mb-8"></div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map(i => (
            <div key={i} className="h-48 bg-white border rounded-xl shadow-sm"></div>
          ))}
        </div>
      </div>
    );
  }

  const isTeacher = user?.role === 'teacher';

  return (
    <div className="flex-1 container mx-auto px-4 py-8 sm:py-12 max-w-7xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 tracking-tight">
            {isTeacher ? 'My Sections' : 'My Enrollments'}
          </h1>
          <p className="text-gray-500 mt-1">
            {isTeacher ? 'Manage your classes and students.' : 'Access your classes and materials.'}
          </p>
        </div>
        
        {isTeacher ? <CreateSectionDialog /> : <JoinSectionDialog />}
      </div>

      {!sections || sections.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-24 px-4 text-center bg-white border border-gray-100 rounded-2xl shadow-sm">
          <div className="w-16 h-16 bg-primary/10 rounded-2xl flex items-center justify-center mb-4">
            <LayoutGrid className="w-8 h-8 text-primary" />
          </div>
          <h3 className="text-xl font-semibold text-gray-900 mb-2">No sections yet</h3>
          <p className="text-gray-500 max-w-md mb-6">
            {isTeacher 
              ? 'Create your first section to start scheduling classes and inviting students.' 
              : 'Join a section using an invite code provided by your teacher.'}
          </p>
          {isTeacher ? <CreateSectionDialog variant="default" /> : <JoinSectionDialog variant="default" />}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {sections.map(section => (
            <Link key={section.id} href={`/sections/${section.id}`}>
              <div className="group h-full bg-white border border-gray-200 rounded-xl overflow-hidden hover:shadow-md hover:border-primary/30 transition-all cursor-pointer flex flex-col">
                <div className="p-6 flex-1">
                  <div className="flex items-start justify-between mb-4">
                    <div className="w-10 h-10 bg-blue-50 rounded-lg flex items-center justify-center text-primary group-hover:bg-primary group-hover:text-white transition-colors">
                      <BookOpen className="w-5 h-5" />
                    </div>
                  </div>
                  <h3 className="text-xl font-semibold text-gray-900 mb-2 line-clamp-2">
                    {section.name}
                  </h3>
                  {section.description && (
                    <p className="text-sm text-gray-500 line-clamp-2 mb-4">
                      {section.description}
                    </p>
                  )}
                </div>
                <div className="px-6 py-4 border-t bg-gray-50/50 flex items-center justify-between text-sm text-gray-600">
                  <div className="flex items-center gap-1.5 font-medium">
                    <UsersIcon className="w-4 h-4" />
                    <span>{section.memberCount} members</span>
                  </div>
                  {!isTeacher && section.teacherName && (
                    <span className="truncate max-w-[120px]">By {section.teacherName}</span>
                  )}
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

function CreateSectionDialog({ variant = "outline" }: { variant?: "default" | "outline" }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const createMutation = useCreateSection();

  const handleCreate = () => {
    if (!name.trim()) return;
    
    createMutation.mutate(
      { data: { name, description } },
      {
        onSuccess: () => {
          toast({ title: 'Section created successfully' });
          queryClient.invalidateQueries({ queryKey: getListSectionsQueryKey() });
          setOpen(false);
          setName('');
          setDescription('');
        },
        onError: (err: any) => {
          toast({ 
            variant: 'destructive', 
            title: 'Failed to create section',
            description: err?.error || 'Please try again.'
          });
        }
      }
    );
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant={variant} className="gap-2" data-testid="btn-new-section">
          <Plus className="w-4 h-4" /> Create Section
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>Create a new section</DialogTitle>
          <DialogDescription>
            Sections organize your classes and students into one group.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 py-4">
          <div className="grid gap-2">
            <Label htmlFor="name">Section Name</Label>
            <Input
              id="name"
              placeholder="e.g. Intro to Computer Science"
              value={name}
              onChange={(e) => setName(e.target.value)}
              data-testid="input-section-name"
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="description">Description (optional)</Label>
            <Input
              id="description"
              placeholder="e.g. Fall 2024 semester"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              data-testid="input-section-desc"
            />
          </div>
        </div>
        <DialogFooter>
          <Button 
            onClick={handleCreate} 
            disabled={!name.trim() || createMutation.isPending}
            data-testid="btn-submit-section"
          >
            {createMutation.isPending ? 'Creating...' : 'Create Section'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function JoinSectionDialog({ variant = "outline" }: { variant?: "default" | "outline" }) {
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState('');
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const joinMutation = useJoinSectionByCode();

  const handleJoin = () => {
    if (!code.trim()) return;
    
    joinMutation.mutate(
      { data: { inviteCode: code } },
      {
        onSuccess: () => {
          toast({ title: 'Joined section successfully' });
          queryClient.invalidateQueries({ queryKey: getListSectionsQueryKey() });
          setOpen(false);
          setCode('');
        },
        onError: (err: any) => {
          toast({ 
            variant: 'destructive', 
            title: 'Failed to join section',
            description: err?.error || 'Invalid invite code.'
          });
        }
      }
    );
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant={variant} className="gap-2" data-testid="btn-join-section">
          <Users className="w-4 h-4" /> Join Section
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>Join a section</DialogTitle>
          <DialogDescription>
            Enter the invite code provided by your teacher.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 py-4">
          <div className="grid gap-2">
            <Label htmlFor="code">Invite Code</Label>
            <Input
              id="code"
              placeholder="e.g. ABCDEF"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              data-testid="input-invite-code"
            />
          </div>
        </div>
        <DialogFooter>
          <Button 
            onClick={handleJoin} 
            disabled={!code.trim() || joinMutation.isPending}
            data-testid="btn-submit-join"
          >
            {joinMutation.isPending ? 'Joining...' : 'Join Section'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
