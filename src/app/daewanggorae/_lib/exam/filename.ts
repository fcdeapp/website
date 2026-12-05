import type { PaperKind, PaperSettings } from './paper';

/** Short suggested name; use Korea's calendar date even for overseas downloads. */
export function paperFilename(settings: Pick<PaperSettings, 'course' | 'science' | 'kind'>, count: number, now = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Seoul', year: '2-digit', month: '2-digit', day: '2-digit',
  }).formatToParts(now);
  const date = ['year', 'month', 'day'].map(type => parts.find(part => part.type === type)!.value).join('');
  const exam = settings.course === 'mdeet' ? `자연과학${settings.science === '2' ? 'Ⅱ' : 'Ⅰ'}` : '의학';
  const labels: Record<PaperKind, string> = { questions: '문제지', answers: '정답지', solutions: '해설지' };
  return `대왕고래_${exam}_${date}_${labels[settings.kind || 'questions']}_${count}문항.pdf`;
}
