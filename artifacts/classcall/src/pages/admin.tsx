import React, { useState } from 'react';
import { 
  useListUsers, 
  useCreateUser, 
  useDeleteUser,
  useGetAiConfig,
  useSaveAiConfig,
  getListUsersQueryKey,
  getGetAiConfigQueryKey,
  UserInputRole,
  AiConfigInputProvider
} from '@workspace/api-client-react';
import { useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Search, Shield, Trash2, Key, Bot } from 'lucide-react';
import { Switch } from '@/components/ui/switch';

export default function AdminPanel() {
  return (
    <div className="flex-1 container mx-auto px-4 py-8 max-w-6xl">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900 tracking-tight flex items-center gap-3">
          <Shield className="w-8 h-8 text-primary" /> 
          Administration
        </h1>
        <p className="text-gray-500 mt-1">Manage users and platform configuration.</p>
      </div>

      <Tabs defaultValue="users" className="w-full">
        <TabsList className="grid w-full grid-cols-2 max-w-[400px] mb-8">
          <TabsTrigger value="users">Users</TabsTrigger>
          <TabsTrigger value="ai-config">AI Configuration</TabsTrigger>
        </TabsList>
        
        <TabsContent value="users" className="space-y-6">
          <UsersTab />
        </TabsContent>
        
        <TabsContent value="ai-config">
          <AiConfigTab />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function UsersTab() {
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  
  // Basic debounce
  React.useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search), 500);
    return () => clearTimeout(timer);
  }, [search]);

  const { data: users, isLoading } = useListUsers(
    debouncedSearch ? { search: debouncedSearch } : undefined
  );
  
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const deleteMutation = useDeleteUser();

  const handleDeleteUser = (userId: number) => {
    if (confirm('Are you sure you want to delete this user? This cannot be undone.')) {
      deleteMutation.mutate(
        { userId },
        {
          onSuccess: () => {
            toast({ title: 'User deleted' });
            queryClient.invalidateQueries({ queryKey: getListUsersQueryKey() });
          },
          onError: (err: any) => {
            toast({ variant: 'destructive', title: 'Error', description: err?.error });
          }
        }
      );
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between gap-4">
        <div className="relative max-w-md w-full">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-4 h-4" />
          <Input 
            placeholder="Search users..." 
            className="pl-9"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <CreateAdminDialog />
      </div>

      <div className="bg-white border rounded-xl overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-gray-50 border-b text-gray-500 uppercase font-medium">
              <tr>
                <th className="px-6 py-4">User</th>
                <th className="px-6 py-4">Role</th>
                <th className="px-6 py-4">Joined</th>
                <th className="px-6 py-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {isLoading ? (
                <tr>
                  <td colSpan={4} className="px-6 py-8 text-center text-gray-500">Loading users...</td>
                </tr>
              ) : !users || users.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-6 py-8 text-center text-gray-500">No users found.</td>
                </tr>
              ) : (
                users.map((user) => (
                  <tr key={user.id} className="hover:bg-gray-50/50">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <Avatar className="h-8 w-8">
                          <AvatarImage src={user.avatar || undefined} />
                          <AvatarFallback className="bg-primary/10 text-primary text-xs">
                            {user.name.substring(0, 2).toUpperCase()}
                          </AvatarFallback>
                        </Avatar>
                        <div>
                          <div className="font-medium text-gray-900">{user.name}</div>
                          <div className="text-gray-500 text-xs">{user.email}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <Badge variant="secondary" className={
                        user.role === 'super_admin' ? 'bg-purple-100 text-purple-800' :
                        user.role === 'admin' ? 'bg-blue-100 text-blue-800' :
                        user.role === 'teacher' ? 'bg-green-100 text-green-800' :
                        'bg-gray-100 text-gray-800'
                      }>
                        {user.role.replace('_', ' ')}
                      </Badge>
                    </td>
                    <td className="px-6 py-4 text-gray-500">
                      {format(new Date(user.createdAt), 'MMM d, yyyy')}
                    </td>
                    <td className="px-6 py-4 text-right">
                      {user.role !== 'super_admin' && (
                        <Button 
                          variant="ghost" 
                          size="icon" 
                          className="text-gray-400 hover:text-destructive"
                          onClick={() => handleDeleteUser(user.id)}
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function CreateAdminDialog() {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<string>('admin');
  
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const createMutation = useCreateUser();

  const handleCreate = () => {
    if (!name || !email || !password) return;
    
    createMutation.mutate(
      { 
        data: { 
          name, 
          email, 
          password,
          role: role as UserInputRole
        } 
      },
      {
        onSuccess: () => {
          toast({ title: 'User created successfully' });
          queryClient.invalidateQueries({ queryKey: getListUsersQueryKey() });
          setOpen(false);
          setName('');
          setEmail('');
          setPassword('');
        },
        onError: (err: any) => {
          toast({ 
            variant: 'destructive', 
            title: 'Failed to create user',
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
          <Shield className="w-4 h-4" /> Create Admin
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>Create Admin User</DialogTitle>
        </DialogHeader>
        <div className="grid gap-4 py-4">
          <div className="grid gap-2">
            <Label htmlFor="name">Name</Label>
            <Input id="name" value={name} onChange={e => setName(e.target.value)} />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="email">Email</Label>
            <Input id="email" type="email" value={email} onChange={e => setEmail(e.target.value)} />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="password">Password</Label>
            <Input id="password" type="password" value={password} onChange={e => setPassword(e.target.value)} />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="role">Role</Label>
            <Select value={role} onValueChange={setRole}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="admin">Admin</SelectItem>
                <SelectItem value="teacher">Teacher</SelectItem>
                <SelectItem value="student">Student</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
        <DialogFooter>
          <Button onClick={handleCreate} disabled={!name || !email || !password || createMutation.isPending}>
            {createMutation.isPending ? 'Creating...' : 'Create User'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function AiConfigTab() {
  const { data: configs, isLoading } = useGetAiConfig();
  
  if (isLoading) {
    return <div className="p-8 text-center text-gray-500">Loading AI config...</div>;
  }

  return (
    <div className="grid gap-6 md:grid-cols-2">
      <div className="md:col-span-2">
        <div className="bg-blue-50 text-blue-800 p-4 rounded-xl text-sm flex items-start gap-3">
          <Bot className="w-5 h-5 shrink-0 mt-0.5" />
          <p>
            Configure the AI provider used for generating quizzes from class materials and live transcripts.
            Only one provider can be active at a time.
          </p>
        </div>
      </div>
      
      <AiProviderCard 
        provider="openrouter" 
        title="OpenRouter" 
        existingConfig={configs?.find(c => c.provider === 'openrouter')} 
      />
      <AiProviderCard 
        provider="groq" 
        title="Groq" 
        existingConfig={configs?.find(c => c.provider === 'groq')} 
      />
    </div>
  );
}

function AiProviderCard({ provider, title, existingConfig }: { provider: AiConfigInputProvider, title: string, existingConfig?: any }) {
  const [model, setModel] = useState(existingConfig?.model || '');
  const [apiKey, setApiKey] = useState('');
  const [isActive, setIsActive] = useState(existingConfig?.isActive || false);
  
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const saveMutation = useSaveAiConfig();

  // Sync state when config loads
  React.useEffect(() => {
    if (existingConfig) {
      setModel(existingConfig.model);
      setIsActive(existingConfig.isActive);
    }
  }, [existingConfig]);

  const handleSave = () => {
    if (!model) return;
    
    saveMutation.mutate(
      {
        data: {
          provider,
          model,
          apiKey: apiKey || undefined,
          isActive
        }
      },
      {
        onSuccess: () => {
          toast({ title: 'Configuration saved' });
          queryClient.invalidateQueries({ queryKey: getGetAiConfigQueryKey() });
          setApiKey(''); // Clear API key from memory
        },
        onError: (err: any) => {
          toast({ variant: 'destructive', title: 'Error', description: err?.error || 'Failed to save configuration' });
        }
      }
    );
  };

  return (
    <div className={`bg-white border rounded-xl p-6 transition-all ${isActive ? 'ring-2 ring-primary border-primary' : 'border-gray-200'}`}>
      <div className="flex items-center justify-between mb-6">
        <h3 className="text-xl font-bold text-gray-900 flex items-center gap-2">
          {title}
          {isActive && <Badge className="bg-primary hover:bg-primary">ACTIVE</Badge>}
        </h3>
        <Switch 
          checked={isActive} 
          onCheckedChange={setIsActive}
        />
      </div>
      
      <div className="space-y-4">
        <div className="grid gap-2">
          <Label>Model Name</Label>
          <Input 
            value={model} 
            onChange={e => setModel(e.target.value)} 
            placeholder="e.g. meta-llama/llama-3-70b-instruct" 
          />
        </div>
        
        <div className="grid gap-2">
          <Label className="flex justify-between">
            <span>API Key</span>
            {existingConfig?.hasApiKey && <span className="text-xs text-green-600 font-medium">Key configured</span>}
          </Label>
          <div className="relative">
            <Key className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-4 h-4" />
            <Input 
              type="password" 
              value={apiKey} 
              onChange={e => setApiKey(e.target.value)} 
              placeholder={existingConfig?.hasApiKey ? "•••••••••••••••• (leave blank to keep current)" : "Enter API key"} 
              className="pl-9"
            />
          </div>
        </div>
        
        <Button 
          onClick={handleSave} 
          disabled={!model || saveMutation.isPending}
          className="w-full mt-2"
        >
          {saveMutation.isPending ? 'Saving...' : 'Save Configuration'}
        </Button>
      </div>
    </div>
  );
}
