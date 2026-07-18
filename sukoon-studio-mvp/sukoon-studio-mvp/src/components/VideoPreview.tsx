import type { AspectRatio, TemplateId, Verse } from '../types';

const ratioClass: Record<AspectRatio, string> = { '9:16': 'ratio-vertical', '16:9': 'ratio-wide', '4:5': 'ratio-feed', '1:1': 'ratio-square' };

export function VideoPreview({ ratio, template, verse, chapterName, reciterName, watermark, showVerseNumber }: {
  ratio: AspectRatio;
  template: TemplateId;
  verse?: Verse;
  chapterName: string;
  reciterName: string;
  watermark?: string;
  showVerseNumber: boolean;
}) {
  return (
    <div className={`preview-shell ${ratioClass[ratio]}`}>
      <div className={`video-preview template-${template}`}>
        <div className="orb orb-one" /><div className="orb orb-two" />
        <header><span>{chapterName || 'اسم السورة'}</span><span>{reciterName || 'اسم القارئ'}</span></header>
        <main translate="no">
          <div className="bismillah">بِسْمِ اللَّهِ الرَّحْمَنِ الرَّحِيمِ</div>
          <div className="ayah-text">{verse?.textUthmani || 'اختر السورة والقارئ لعرض الآيات هنا'}</div>
          {showVerseNumber && verse && <div className="ayah-number">{verse.verseNumber}</div>}
        </main>
        <footer><span>{watermark || 'سُكون التلاوة'}</span><span>Quran Recitation</span></footer>
      </div>
    </div>
  );
}
