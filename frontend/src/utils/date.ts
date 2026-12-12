const IST = 'Asia/Kolkata';

export function toIstDateTimeInput(value: string | Date): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: IST,
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(new Date(value));
  const fields = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${fields.year}-${fields.month}-${fields.day}T${fields.hour}:${fields.minute}`;
}

export function fromIstDateTimeInput(value: string): string {
  const parsed = new Date(`${value}+05:30`);
  if (!Number.isFinite(parsed.getTime())) throw new Error('Enter a valid event date and time.');
  return parsed.toISOString();
}
