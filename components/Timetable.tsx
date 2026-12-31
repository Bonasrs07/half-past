import type { Times } from '@/lib/booking';
import { BREAK, QUARTER, clockText, quartersOf } from '@/lib/times';

export interface Pick {
  staffId: string;
  minute: number;
}

interface TimetableProps {
  person: Times['people'][number];
  opensAt: number;
  closesAt: number;
  minutes: number;
  pick: Pick | null;
  onPick: (pick: Pick) => void;
}

/** One person's day, printed like a bus stop timetable: a row for each hour, a cell for each quarter. */
export function Timetable({ person, opensAt, closesAt, minutes, pick, onPick }: TimetableProps) {
  const hours: number[] = [];
  for (let hour = opensAt; hour < closesAt; hour += 60) hours.push(hour);
  const picked = new Set(pick?.staffId === person.staffId ? quartersOf(pick.minute, minutes) : []);

  const cell = (minute: number) => {
    const text = String(minute % 60).padStart(2, '0');
    const look = picked.has(minute) ? 'picked' : '';
    if (person.held.includes(minute)) {
      return (
        <td key={minute} className="held">
          <span className="quiet-text">{clockText(minute)} taken</span>
        </td>
      );
    }
    if (!person.starts.includes(minute)) {
      return (
        <td key={minute} className={look} title={`${minutes} minutes do not fit here`}>
          {text}
        </td>
      );
    }
    return (
      <td key={minute} className={look}>
        <button
          type="button"
          aria-label={`${clockText(minute)} with ${person.name}`}
          aria-pressed={pick?.staffId === person.staffId && pick.minute === minute}
          onClick={() => onPick({ staffId: person.staffId, minute })}
        >
          {text}
        </button>
      </td>
    );
  };

  return (
    <table className="timetable">
      <caption>{person.name}</caption>
      <tbody>
        {hours.map((hour) => (
          <tr key={hour}>
            <th scope="row">{hour / 60}</th>
            {hour === person.breakAt ? (
              <td colSpan={BREAK / QUARTER} className="break">
                Break
              </td>
            ) : (
              quartersOf(hour, 60).map(cell)
            )}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
