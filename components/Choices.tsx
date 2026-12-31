import { DEMO_SHOPS, type DemoShop } from '@/lib/people';

const NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const weekdayName = (day: string) => NAMES[new Date(`${day}T00:00:00Z`).getUTCDay()];

export function ShopChoice({ shop, onPick }: { shop: DemoShop; onPick: (shop: DemoShop) => void }) {
  return (
    <fieldset className="shops">
      <legend>Shop</legend>
      {DEMO_SHOPS.map((option) => (
        <label key={option.slug}>
          <input type="radio" name="shop" checked={option.slug === shop.slug} onChange={() => onPick(option)} />
          <span>{option.name}</span>
        </label>
      ))}
    </fieldset>
  );
}

interface DayChoiceProps {
  days: { day: string; open: boolean }[];
  day: string;
  onPick: (day: string) => void;
}

export function DayChoice({ days, day, onPick }: DayChoiceProps) {
  return (
    <fieldset className="days">
      <legend>Day</legend>
      {days.map((option) => (
        <label key={option.day}>
          <input
            type="radio"
            name="day"
            checked={option.day === day}
            disabled={!option.open}
            onChange={() => onPick(option.day)}
          />
          <span>
            {weekdayName(option.day)} <b>{Number(option.day.slice(8))}</b>
            {!option.open && <small>closed</small>}
          </span>
        </label>
      ))}
    </fieldset>
  );
}
