import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { useGetMe, useUpdateUser, getGetMeQueryKey } from '@workspace/api-client-react';
import { useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { useToast } from '@/hooks/use-toast';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { User as UserIcon } from 'lucide-react';
import { useAuth } from '@/hooks/use-auth';

const profileSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters'),
  avatar: z.string().url('Must be a valid URL').optional().or(z.literal('')),
  password: z.string().min(6, 'Password must be at least 6 characters').optional().or(z.literal('')),
});

export default function Profile() {
  const { data: user, isLoading } = useGetMe();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const updateMutation = useUpdateUser();
  const { setAuth } = useAuth();
  
  const form = useForm<z.infer<typeof profileSchema>>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      name: user?.name || '',
      avatar: user?.avatar || '',
      password: '',
    },
  });

  // Update form defaults when user data loads
  React.useEffect(() => {
    if (user) {
      form.reset({
        name: user.name,
        avatar: user.avatar || '',
        password: '',
      });
    }
  }, [user, form]);

  if (isLoading) {
    return <div className="p-8 max-w-2xl mx-auto animate-pulse h-96 bg-gray-100 rounded-xl" />;
  }

  if (!user) return null;

  function onSubmit(values: z.infer<typeof profileSchema>) {
    const dataToUpdate: any = { name: values.name };
    if (values.avatar) dataToUpdate.avatar = values.avatar;
    if (values.password) dataToUpdate.password = values.password;

    updateMutation.mutate(
      { userId: user!.id, data: dataToUpdate },
      {
        onSuccess: (updatedUser) => {
          toast({ title: 'Profile updated successfully' });
          queryClient.setQueryData(getGetMeQueryKey(), updatedUser);
          form.setValue('password', '');
        },
        onError: (err: any) => {
          toast({
            variant: 'destructive',
            title: 'Failed to update profile',
            description: err?.error || 'Please try again.'
          });
        }
      }
    );
  }

  return (
    <div className="flex-1 container mx-auto px-4 py-12 max-w-2xl">
      <div className="bg-white border border-gray-200 rounded-2xl p-6 sm:p-10 shadow-sm">
        <div className="flex items-center gap-6 mb-10">
          <Avatar className="h-24 w-24 border-4 border-white shadow-sm ring-1 ring-gray-100">
            <AvatarImage src={form.watch('avatar') || user.avatar || undefined} />
            <AvatarFallback className="bg-primary/5 text-primary text-2xl font-bold">
              {form.watch('name')?.substring(0, 2).toUpperCase() || user.name.substring(0, 2).toUpperCase()}
            </AvatarFallback>
          </Avatar>
          <div>
            <h1 className="text-2xl font-bold text-gray-900 tracking-tight">Your Profile</h1>
            <p className="text-gray-500 mt-1">{user.email}</p>
            <div className="mt-2 inline-flex items-center rounded-full bg-gray-100 px-2.5 py-0.5 text-xs font-semibold text-gray-800 capitalize">
              {user.role.replace('_', ' ')}
            </div>
          </div>
        </div>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-gray-700">Full Name</FormLabel>
                  <FormControl>
                    <Input {...field} data-testid="input-profile-name" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="avatar"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-gray-700">Avatar URL (optional)</FormLabel>
                  <FormControl>
                    <Input placeholder="https://example.com/avatar.png" {...field} data-testid="input-profile-avatar" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="pt-4 pb-2 border-b border-gray-100 mb-4">
              <h3 className="text-lg font-medium text-gray-900">Change Password</h3>
              <p className="text-sm text-gray-500">Leave blank to keep your current password</p>
            </div>

            <FormField
              control={form.control}
              name="password"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-gray-700">New Password</FormLabel>
                  <FormControl>
                    <Input type="password" placeholder="••••••••" {...field} data-testid="input-profile-password" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="pt-6">
              <Button
                type="submit"
                disabled={updateMutation.isPending}
                className="w-full sm:w-auto"
                data-testid="btn-save-profile"
              >
                {updateMutation.isPending ? 'Saving changes...' : 'Save changes'}
              </Button>
            </div>
          </form>
        </Form>
      </div>
    </div>
  );
}
