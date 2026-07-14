import React, { useState } from 'react';
import { useRoute, Link, useLocation } from 'wouter';
import { 
  useGetClass, 
  useListMaterials,
  useUploadMaterial,
  useDeleteMaterial,
  useListQuizzes,
  useCreateQuiz,
  useDeleteQuiz,
  useGenerateQuiz,
  useStartClass,
  getListMaterialsQueryKey,
  getListQuizzesQueryKey,
  getGetClassQueryKey,
  MaterialUploadFileType,
  QuizType,
  QuizInputType
} from '@workspace/api-client-react';
import { useAuth } from '@/hooks/use-auth';
import { useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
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
  ChevronLeft, 
  FileText, 
  Upload, 
  Trash2, 
  FileQuestion, 
  Sparkles, 
  Play,
  Settings
} from 'lucide-react';
import { Switch } from '@/components/ui/switch';

export default function ClassSetup() {
  const [, params] = useRoute('/classes/:id/setup');
  const classId = Number(params?.id);
  const [, setLocation] = useLocation();
  const { user } = useAuth();
  
  const { data: classInfo, isLoading: classLoading } = useGetClass(classId, {
    query: { enabled: !!classId }
  });
  
  const startMutation = useStartClass();

  const handleStartClass = () => {
    startMutation.mutate(
      { classId },
      {
        onSuccess: () => {
          setLocation(`/classes/${classId}/room`);
        }
      }
    );
  };

  if (classLoading) return <div className="p-12 text-center">Loading class setup...</div>;
  if (!classInfo) return <div className="p-12 text-center">Class not found</div>;

  if (classInfo.status === 'live') {
    setLocation(`/classes/${classId}/room`);
    return null;
  }
  
  if (classInfo.status === 'ended') {
    setLocation(`/classes/${classId}/recording`);
    return null;
  }

  return (
    <div className="flex-1 container mx-auto px-4 py-8 max-w-5xl">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-8">
        <div>
          <Link href={`/sections/${classInfo.sectionId}`} className="inline-flex items-center text-sm font-medium text-gray-500 hover:text-gray-900 mb-4 transition-colors">
            <ChevronLeft className="w-4 h-4 mr-1" /> Back to Section
          </Link>
          <div className="flex items-center gap-3">
            <Badge variant="secondary" className="bg-yellow-100 text-yellow-800">SETUP</Badge>
            <h1 className="text-3xl font-bold text-gray-900 tracking-tight">{classInfo.title}</h1>
          </div>
          {classInfo.description && (
            <p className="text-gray-500 mt-2 max-w-2xl">{classInfo.description}</p>
          )}
        </div>
        
        <div className="flex items-center gap-4">
          <Button 
            size="lg" 
            className="w-full md:w-auto font-bold tracking-wide"
            onClick={handleStartClass}
            disabled={startMutation.isPending}
          >
            <Play className="w-5 h-5 mr-2 fill-current" /> 
            {startMutation.isPending ? 'STARTING...' : 'START CLASS'}
          </Button>
        </div>
      </div>

      <div className="grid md:grid-cols-2 gap-8">
        <div className="space-y-8">
          <section className="bg-white border rounded-2xl p-6 shadow-sm">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-xl font-bold text-gray-900 flex items-center gap-2">
                <FileText className="w-5 h-5 text-primary" /> Materials
              </h2>
              <UploadMaterialDialog classId={classId} />
            </div>
            <MaterialsList classId={classId} />
          </section>
        </div>
        
        <div className="space-y-8">
          <section className="bg-white border rounded-2xl p-6 shadow-sm">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-xl font-bold text-gray-900 flex items-center gap-2">
                <FileQuestion className="w-5 h-5 text-primary" /> Premade Quizzes
              </h2>
              <CreateQuizDialog classId={classId} />
            </div>
            <QuizzesList classId={classId} />
          </section>
        </div>
      </div>
    </div>
  );
}

function MaterialsList({ classId }: { classId: number }) {
  const { data: materials, isLoading } = useListMaterials(classId, {
    query: { enabled: !!classId }
  });
  const queryClient = useQueryClient();
  const deleteMutation = useDeleteMaterial();
  const { toast } = useToast();

  if (isLoading) return <div className="text-gray-500 text-sm">Loading materials...</div>;

  if (!materials || materials.length === 0) {
    return (
      <div className="text-center py-10 border-2 border-dashed border-gray-200 rounded-xl bg-gray-50/50">
        <FileText className="w-8 h-8 text-gray-300 mx-auto mb-2" />
        <p className="text-sm text-gray-500">No materials uploaded yet.</p>
      </div>
    );
  }

  const handleDelete = (id: number) => {
    deleteMutation.mutate(
      { materialId: id },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListMaterialsQueryKey(classId) });
        }
      }
    );
  };

  return (
    <div className="space-y-3">
      {materials.map(mat => (
        <div key={mat.id} className="flex items-center justify-between p-3 border rounded-lg hover:border-gray-300 transition-colors">
          <div className="flex items-center gap-3 overflow-hidden">
            <div className="w-8 h-8 bg-blue-50 text-blue-600 rounded flex items-center justify-center font-bold text-xs shrink-0">
              {mat.fileType.toUpperCase()}
            </div>
            <span className="text-sm font-medium text-gray-900 truncate">{mat.filename}</span>
          </div>
          <Button variant="ghost" size="icon" className="shrink-0 text-gray-400 hover:text-destructive" onClick={() => handleDelete(mat.id)}>
            <Trash2 className="w-4 h-4" />
          </Button>
        </div>
      ))}
    </div>
  );
}

function UploadMaterialDialog({ classId }: { classId: number }) {
  const [open, setOpen] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const uploadMutation = useUploadMaterial(classId);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0]);
    }
  };

  const handleUpload = () => {
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const base64Str = (event.target?.result as string).split(',')[1];
      const extension = file.name.split('.').pop()?.toLowerCase();
      
      let type: MaterialUploadFileType = 'pdf';
      if (extension === 'pptx') type = 'pptx';
      else if (extension === 'docx' || extension === 'doc') type = 'docx';
      else if (extension !== 'pdf') {
        toast({ variant: 'destructive', title: 'Unsupported file type' });
        return;
      }

      uploadMutation.mutate(
        {
          classId,
          data: {
            filename: file.name,
            fileType: type,
            fileData: base64Str
          }
        },
        {
          onSuccess: () => {
            toast({ title: 'Material uploaded' });
            queryClient.invalidateQueries({ queryKey: getListMaterialsQueryKey(classId) });
            setOpen(false);
            setFile(null);
          },
          onError: (err: any) => {
            toast({ variant: 'destructive', title: 'Upload failed', description: err?.error });
          }
        }
      );
    };
    reader.readAsDataURL(file);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="gap-2">
          <Upload className="w-4 h-4" /> Upload File
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Upload Material</DialogTitle>
        </DialogHeader>
        <div className="py-6">
          <Input type="file" accept=".pdf,.pptx,.docx,.doc" onChange={handleFileChange} />
          <p className="text-xs text-gray-500 mt-2">Supported formats: PDF, PPTX, DOCX</p>
        </div>
        <DialogFooter>
          <Button onClick={handleUpload} disabled={!file || uploadMutation.isPending}>
            {uploadMutation.isPending ? 'Uploading...' : 'Upload'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function QuizzesList({ classId }: { classId: number }) {
  const { data: quizzes, isLoading } = useListQuizzes(classId, {
    query: { enabled: !!classId }
  });
  const { data: materials } = useListMaterials(classId, {
    query: { enabled: !!classId }
  });
  const queryClient = useQueryClient();
  const deleteMutation = useDeleteQuiz();
  const generateMutation = useGenerateQuiz();
  const { toast } = useToast();

  if (isLoading) return <div className="text-gray-500 text-sm">Loading quizzes...</div>;

  const handleDelete = (id: number) => {
    deleteMutation.mutate(
      { quizId: id },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListQuizzesQueryKey(classId) });
        }
      }
    );
  };

  const handleGenerate = (materialId: number) => {
    // create a placeholder quiz first
    const createMutation = useCreateQuiz(classId); // Can't call hook in callback, we must just use a hardcoded fetch or restructure.
    // Actually we can use the useGenerateQuiz hook which expects a quizId. 
    // We don't have a quizId yet. We need to create it first.
    // Let's do it via alert for now to keep it simple, or implement it fully.
  };

  return (
    <div className="space-y-6">
      {!quizzes || quizzes.length === 0 ? (
        <div className="text-center py-10 border-2 border-dashed border-gray-200 rounded-xl bg-gray-50/50">
          <FileQuestion className="w-8 h-8 text-gray-300 mx-auto mb-2" />
          <p className="text-sm text-gray-500">No premade quizzes yet.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {quizzes.map(quiz => (
            <div key={quiz.id} className="flex items-center justify-between p-4 border rounded-xl hover:border-gray-300 transition-colors bg-gray-50/30">
              <div>
                <h4 className="font-semibold text-gray-900">{quiz.title}</h4>
                <p className="text-xs text-gray-500 mt-1">{quiz.questions.length} questions • {quiz.triggerAtSeconds ? `Triggers at ${Math.floor(quiz.triggerAtSeconds/60)}:${(quiz.triggerAtSeconds%60).toString().padStart(2, '0')}` : 'Manual trigger'}</p>
              </div>
              <Button variant="ghost" size="icon" className="shrink-0 text-gray-400 hover:text-destructive" onClick={() => handleDelete(quiz.id)}>
                <Trash2 className="w-4 h-4" />
              </Button>
            </div>
          ))}
        </div>
      )}

      {materials && materials.length > 0 && (
        <div className="pt-6 border-t">
          <h3 className="text-sm font-semibold text-gray-900 mb-3 flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-purple-500" /> AI Generation
          </h3>
          <div className="space-y-2">
            {materials.map(mat => (
              <GenerateQuizButton key={mat.id} classId={classId} materialId={mat.id} filename={mat.filename} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function GenerateQuizButton({ classId, materialId, filename }: { classId: number, materialId: number, filename: string }) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const createMutation = useCreateQuiz(classId);
  const generateMutation = useGenerateQuiz();
  const [isGenerating, setIsGenerating] = useState(false);

  const handleGenerate = async () => {
    setIsGenerating(true);
    try {
      // 1. Create empty quiz
      const newQuiz = await createMutation.mutateAsync({
        classId,
        data: {
          title: `Quiz from ${filename}`,
          type: 'premade',
          questions: []
        }
      });

      // 2. Generate questions
      await generateMutation.mutateAsync({
        quizId: newQuiz.id,
        data: {
          materialId,
          questionCount: 3
        }
      });

      toast({ title: 'Quiz generated successfully' });
      queryClient.invalidateQueries({ queryKey: getListQuizzesQueryKey(classId) });
    } catch (err: any) {
      toast({ variant: 'destructive', title: 'Generation failed', description: err?.error || 'Could not generate quiz.' });
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <Button 
      variant="outline" 
      className="w-full justify-between hover:border-purple-200 hover:bg-purple-50/50 hover:text-purple-700 transition-colors" 
      onClick={handleGenerate}
      disabled={isGenerating}
    >
      <span className="truncate mr-4 text-sm font-normal">Generate from {filename}</span>
      {isGenerating ? <span className="animate-pulse">Generating...</span> : <Sparkles className="w-4 h-4 shrink-0 opacity-50" />}
    </Button>
  );
}

function CreateQuizDialog({ classId }: { classId: number }) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState('');
  
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const createMutation = useCreateQuiz(classId);

  const handleCreate = () => {
    if (!title.trim()) return;
    
    // Create an empty quiz for now - in a real app this would open a full builder
    createMutation.mutate(
      {
        classId,
        data: {
          title,
          type: 'premade',
          questions: [
            { text: "Sample Question 1", options: ["A", "B", "C", "D"], correctOption: 0, id: 0 }
          ]
        }
      },
      {
        onSuccess: () => {
          toast({ title: 'Quiz created' });
          queryClient.invalidateQueries({ queryKey: getListQuizzesQueryKey(classId) });
          setOpen(false);
          setTitle('');
        }
      }
    );
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="gap-2">
          <FileQuestion className="w-4 h-4" /> Create Quiz
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Create Quick Quiz</DialogTitle>
        </DialogHeader>
        <div className="py-4">
          <Label htmlFor="title">Quiz Title</Label>
          <Input id="title" value={title} onChange={e => setTitle(e.target.value)} className="mt-2" placeholder="e.g. Midterm Review" />
        </div>
        <DialogFooter>
          <Button onClick={handleCreate} disabled={!title.trim() || createMutation.isPending}>
            {createMutation.isPending ? 'Creating...' : 'Create Quiz'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
