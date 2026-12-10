import { checkInFieldUnit, type CheckInUnits, type CheckInValues } from './check-in-fields';

const ROWS = [
  ['rhr', 'Resting heart rate'],
  ['fat', 'Body fat'],
  ['muscle', 'Muscle mass'],
  ['waist', 'Waist'],
  ['hip', 'Hip'],
  ['chest', 'Chest'],
] as const;

const one = (text: string) => (Math.round(Number(text.replace(',', '.')) * 10) / 10).toFixed(1);

/** The optional readings just sent, as "What was entered" prints them (5.19): "64 bpm", "122/80 mmHg", "27.4%". */
export const checkInEnteredRows = (sent: CheckInValues | null, units: CheckInUnits) => {
  if (sent === null) return [];
  const rows: { k: string; v: string }[] = [];
  for (const [id, k] of ROWS) {
    const text = sent[id].trim();
    if (text === '') continue;
    const unit = checkInFieldUnit(id, units);
    const v =
      id === 'rhr' ? `${text} ${unit}` : unit === '%' ? `${one(text)}%` : `${one(text)} ${unit}`;
    rows.push({ k, v });
    if (id === 'rhr' && sent.sys.trim() !== '' && sent.dia.trim() !== '')
      rows.push({ k: 'Blood pressure', v: `${sent.sys.trim()}/${sent.dia.trim()} mmHg` });
  }
  if (sent.rhr.trim() === '' && sent.sys.trim() !== '' && sent.dia.trim() !== '')
    rows.unshift({ k: 'Blood pressure', v: `${sent.sys.trim()}/${sent.dia.trim()} mmHg` });
  return rows;
};
