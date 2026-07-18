import { createServerClient } from '@quranjs/api/server';
import { config } from '../config.js';

type AnyRecord = Record<string, unknown>;

const demoChapters = [
  { id: 1, nameArabic: 'الفاتحة', nameSimple: 'Al-Fatihah', versesCount: 7, revelationPlace: 'makkah' },
  { id: 36, nameArabic: 'يس', nameSimple: 'Ya-Sin', versesCount: 83, revelationPlace: 'makkah' },
  { id: 55, nameArabic: 'الرحمن', nameSimple: 'Ar-Rahman', versesCount: 78, revelationPlace: 'madinah' },
  { id: 67, nameArabic: 'الملك', nameSimple: 'Al-Mulk', versesCount: 30, revelationPlace: 'makkah' },
  { id: 112, nameArabic: 'الإخلاص', nameSimple: 'Al-Ikhlas', versesCount: 4, revelationPlace: 'makkah' }
];
const demoReciters = [
  { id: 7, name: 'مشاري راشد العفاسي', style: 'مرتل' },
  { id: 1, name: 'عبد الباسط عبد الصمد', style: 'مجود' },
  { id: 3, name: 'أبو بكر الشاطري', style: 'مرتل' }
];
const demoFatiha = [
  'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ','الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ','الرَّحْمَٰنِ الرَّحِيمِ','مَالِكِ يَوْمِ الدِّينِ','إِيَّاكَ نَعْبُدُ وَإِيَّاكَ نَسْتَعِينُ','اهْدِنَا الصِّرَاطَ الْمُسْتَقِيمَ','صِرَاطَ الَّذِينَ أَنْعَمْتَ عَلَيْهِمْ غَيْرِ الْمَغْضُوبِ عَلَيْهِمْ وَلَا الضَّالِّينَ'
];

function configured() { return Boolean(config.qfClientId && config.qfClientSecret); }
function client() {
  return createServerClient({
    clientId: config.qfClientId,
    clientSecret: config.qfClientSecret,
    ...(config.qfEnv === 'prelive' ? { services: { contentBaseUrl: 'https://apis-prelive.quran.foundation', tokenHost: 'https://prelive-oauth2.quran.foundation' } } : {})
  });
}
function arrayFrom(value: unknown, key: string): AnyRecord[] {
  if (Array.isArray(value)) return value as AnyRecord[];
  if (value && typeof value === 'object' && Array.isArray((value as AnyRecord)[key])) return (value as AnyRecord)[key] as AnyRecord[];
  return [];
}

export const quranService = {
  configured,
  async chapters() {
    if (!configured()) return { chapters: demoChapters, demo: true };
    const response = await client().content.v4.chapters.list({ language: 'ar' } as never);
    const rows = arrayFrom(response, 'chapters');
    return { chapters: rows.map(c => ({
      id: Number(c.id), nameArabic: String(c.nameArabic ?? c.name_arabic ?? c.nameArabicComplex ?? ''),
      nameSimple: String(c.nameSimple ?? c.name_simple ?? ((c.translatedName as AnyRecord | undefined)?.name) ?? ''),
      versesCount: Number(c.versesCount ?? c.verses_count ?? 0), revelationPlace: String(c.revelationPlace ?? c.revelation_place ?? '')
    })), demo: false };
  },
  async reciters() {
    if (!configured()) return { reciters: demoReciters, demo: true };
    const response = await client().content.v4.resources.recitations.list({ language: 'ar' } as never);
    const rows = arrayFrom(response, 'recitations');
    return { reciters: rows.map(r => ({ id: Number(r.id), name: String(r.reciterName ?? r.reciter_name ?? (r.translatedName as AnyRecord | undefined)?.name ?? ''), style: String(r.style ?? '') })), demo: false };
  },
  async verses(chapterId: number, reciterId: number, from: number, to: number) {
    if (!configured()) {
      if (chapterId !== 1) return { verses: Array.from({ length: Math.max(0, to - from + 1) }, (_, i) => ({ id: i + from, verseKey: `${chapterId}:${i + from}`, verseNumber: i + from, textUthmani: `نص تجريبي للآية رقم ${i + from}` })), demo: true };
      return { verses: demoFatiha.slice(from - 1, to).map((text, i) => ({ id: i + from, verseKey: `1:${i + from}`, verseNumber: i + from, textUthmani: text })), demo: true };
    }
    const c = client();
    const result: Array<{ id: number; verseKey: string; verseNumber: number; textUthmani: string; audioUrl?: string }> = [];
    for (let n = from; n <= to; n += 1) {
      const key = `${chapterId}:${n}`;
      const verseResponse = await c.content.v4.verses.byKey(key as never, { fields: { textUthmani: true } } as never);
      const verse = (((verseResponse as unknown as AnyRecord).verse ?? verseResponse) as unknown) as AnyRecord;
      let audioUrl: string | undefined;
      try {
        const audioResponse = await c.content.v4.audio.verseRecitation.byKey(key as never, String(reciterId), { fields: { url: true, duration: true } } as never);
        const audioRows = arrayFrom(audioResponse, 'audioFiles');
        const audio = audioRows[0];
        const raw = audio?.audioUrl ?? audio?.audio_url ?? audio?.url;
        if (raw) audioUrl = new URL(String(raw), 'https://verses.quran.com/').toString();
      } catch { audioUrl = undefined; }
      result.push({ id: Number(verse.id ?? n), verseKey: String(verse.verseKey ?? verse.verse_key ?? key), verseNumber: Number(verse.verseNumber ?? verse.verse_number ?? n), textUthmani: String(verse.textUthmani ?? verse.text_uthmani ?? ''), audioUrl });
    }
    return { verses: result, demo: false };
  }
};
