import type { Chapter, Reciter, RenderJob, Verse, VideoProject } from '../types';

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) }
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error((data as { message?: string }).message ?? 'حدث خطأ غير متوقع');
  return data as T;
}

export const api = {
  status: () => request<{ quranConfigured: boolean; youtubeConfigured: boolean; ffmpeg: boolean }>('/api/status'),
  chapters: () => request<{ chapters: Chapter[]; demo: boolean }>('/api/quran/chapters'),
  reciters: () => request<{ reciters: Reciter[]; demo: boolean }>('/api/quran/reciters'),
  verses: (chapterId: number, reciterId: number, from: number, to: number) =>
    request<{ verses: Verse[]; demo: boolean }>(`/api/quran/verses?chapterId=${chapterId}&reciterId=${reciterId}&from=${from}&to=${to}`),
  saveProject: (project: VideoProject) => request<{ project: VideoProject & { id: string } }>('/api/projects', { method: 'POST', body: JSON.stringify(project) }),
  render: (projectId: string) => request<{ job: RenderJob }>('/api/renders', { method: 'POST', body: JSON.stringify({ projectId }) }),
  job: (id: string) => request<{ job: RenderJob }>(`/api/renders/${id}`),
  youtubeStatus: () => request<{ connected: boolean; channel?: { title: string; thumbnail?: string } }>('/api/youtube/status'),
  uploadYouTube: (renderId: string, title: string, description: string, privacyStatus: 'private' | 'unlisted' | 'public') =>
    request<{ videoId: string; url: string }>('/api/youtube/upload', { method: 'POST', body: JSON.stringify({ renderId, title, description, privacyStatus }) })
};
