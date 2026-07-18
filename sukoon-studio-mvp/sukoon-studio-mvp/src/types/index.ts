export type Chapter = {
  id: number;
  nameArabic: string;
  nameSimple: string;
  versesCount: number;
  revelationPlace?: string;
};

export type Reciter = {
  id: number;
  name: string;
  style?: string;
};

export type Verse = {
  id: number;
  verseKey: string;
  verseNumber: number;
  textUthmani: string;
  audioUrl?: string;
};

export type TemplateId = 'emerald' | 'midnight' | 'sand' | 'ivory';
export type AspectRatio = '9:16' | '16:9' | '4:5' | '1:1';

export type VideoProject = {
  id?: string;
  title: string;
  chapterId: number;
  chapterName: string;
  reciterId: number;
  reciterName: string;
  fromVerse: number;
  toVerse: number;
  ratio: AspectRatio;
  template: TemplateId;
  showVerseNumber: boolean;
  showTranslation: boolean;
  translationText?: string;
  watermark?: string;
  verses: Verse[];
};

export type RenderJob = {
  id: string;
  projectId: string;
  status: 'queued' | 'preparing' | 'rendering' | 'completed' | 'failed';
  progress: number;
  outputUrl?: string;
  error?: string;
  createdAt: string;
  updatedAt: string;
};
