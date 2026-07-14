import React, { useState } from 'react';
import { useRoute, Link, useLocation } from 'wouter';
import { format } from 'date-fns';
import { 
  useGetClass, 
  useGetClassPerformance,
  getGetClassPerformanceQueryKey
} from '@workspace/api-client-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { ChevronLeft, VideoOff, Play, CheckCircle2, AlertCircle } from 'lucide-react';
import { Progress } from '@/components/ui/progress';

export default function RecordingPlayback() {
  const [, params] = useRoute('/classes/:id/recording');
  const classId = Number(params?.id);
  
  const { data: classInfo, isLoading: classLoading } = useGetClass(classId, {
    query: { enabled: !!classId }
  });
  
  const { data: performance, isLoading: perfLoading } = useGetClassPerformance(classId, {
    query: { enabled: !!classId }
  });

  if (classLoading) return <div className="p-12 text-center">Loading recording...</div>;
  if (!classInfo) return <div className="p-12 text-center">Class not found</div>;

  return (
    <div className="flex-1 container mx-auto px-4 py-8 max-w-5xl">
      <div className="mb-6">
        <Link href={`/sections/${classInfo.sectionId}`} className="inline-flex items-center text-sm font-medium text-gray-500 hover:text-gray-900 mb-4 transition-colors">
          <ChevronLeft className="w-4 h-4 mr-1" /> Back to Section
        </Link>
        <div className="flex items-center gap-3">
          <Badge variant="outline" className="text-gray-500">ENDED</Badge>
          <h1 className="text-3xl font-bold text-gray-900 tracking-tight">{classInfo.title}</h1>
        </div>
        <p className="text-gray-500 mt-2">
          {classInfo.startedAt && format(new Date(classInfo.startedAt), 'MMMM d, yyyy')}
        </p>
      </div>

      <div className="bg-black rounded-2xl overflow-hidden aspect-video relative flex items-center justify-center mb-10 shadow-lg ring-1 ring-gray-200">
        {classInfo.recordingUrl ? (
          <video 
            src={classInfo.recordingUrl} 
            controls 
            className="w-full h-full object-contain"
            poster="/poster.jpg"
          />
        ) : (
          <div className="text-center text-gray-400 p-8 flex flex-col items-center">
            <VideoOff className="w-16 h-16 mb-4 opacity-50" />
            <h3 className="text-xl font-medium text-white mb-2">Recording not available</h3>
            <p className="max-w-md mx-auto">This class was not recorded or the recording is still processing.</p>
          </div>
        )}
      </div>

      <div className="bg-white border rounded-2xl overflow-hidden shadow-sm">
        <div className="p-6 border-b bg-gray-50/50">
          <h2 className="text-xl font-bold text-gray-900">Class Performance Summary</h2>
          <p className="text-sm text-gray-500 mt-1">Attendance and quiz results for all participants.</p>
        </div>
        
        {perfLoading ? (
          <div className="p-12 text-center text-gray-500">Loading performance data...</div>
        ) : !performance || performance.length === 0 ? (
          <div className="p-12 text-center text-gray-500">No participants attended this class.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-white border-b text-gray-500 uppercase font-medium">
                <tr>
                  <th className="px-6 py-4">Participant</th>
                  <th className="px-6 py-4 text-center">Attendance</th>
                  <th className="px-6 py-4 text-center">Quiz Score</th>
                  <th className="px-6 py-4 text-right">Cumulative</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {performance.map((p) => (
                  <tr key={p.userId} className="hover:bg-gray-50/50 transition-colors">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <Avatar className="h-8 w-8">
                          <AvatarImage src={p.avatar || undefined} />
                          <AvatarFallback className="bg-primary/10 text-primary text-xs">
                            {p.name.substring(0, 2).toUpperCase()}
                          </AvatarFallback>
                        </Avatar>
                        <div className="font-medium text-gray-900">{p.name}</div>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex flex-col items-center justify-center gap-1">
                        <span className="font-semibold">{Math.round(p.attendancePercentage)}%</span>
                        <div className="text-[10px] text-gray-500 uppercase tracking-wider">
                          {p.attendanceChecksResponded || 0} / {p.totalAttendanceChecks || 0} checks
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                       <div className="flex flex-col items-center justify-center gap-1">
                        <span className="font-semibold">{Math.round(p.quizPercentage)}%</span>
                        <div className="text-[10px] text-gray-500 uppercase tracking-wider">
                          Avg of {p.totalQuizAttempts || 0} quizzes
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center justify-end gap-3">
                        <Progress value={p.cumulativePercentage} className="w-24 h-2 bg-gray-100" />
                        <span className={`font-bold w-12 text-right ${p.cumulativePercentage >= 80 ? 'text-green-600' : p.cumulativePercentage >= 60 ? 'text-yellow-600' : 'text-red-600'}`}>
                          {Math.round(p.cumulativePercentage)}%
                        </span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
