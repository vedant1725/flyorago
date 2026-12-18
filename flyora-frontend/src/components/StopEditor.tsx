import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import { ALL_INDIA_LOCATIONS } from '../data/indianLocations';
import { inputClass, labelClass } from './CreationFields';
import { LocationAutocomplete } from './ui/LocationAutocomplete';

export interface JourneyStop {
  key: string;
  location: string;
  arrival: string;
  departure: string;
  pickup: boolean;
  dropoff: boolean;
  confirmed: boolean;
  airport_access: boolean;
}

const reset = { confirmed: false, airport_access: false };

const dateLabel = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', year: 'numeric',
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});
const ist = (value: string) => Date.parse(value + '+05:30');
const display = (value: number) => dateLabel.format(value) + ' IST';
const minute = 60_000;

export function locationHint(value: string, mode: string) {
  if (!value.trim()) return '';
  const parts = value.toLowerCase().split(',').map(part => part.trim());
  if (parts[parts.length - 1] === 'india') parts.pop();
  const matches = ALL_INDIA_LOCATIONS.filter(({ city, state, type, code }) =>
    ['city', 'airport', 'town'].includes(type) &&
    (city.toLowerCase() === parts[0] || (code && (city + ' (' + code + ')').toLowerCase() === parts[0])) &&
    (parts.length === 1 || (parts.length === 2 && state.toLowerCase() === parts[1])));
  if (!matches.length) return '“' + value.trim() + '” is not a listed multi-stop location. Select a city from the list without a PIN code.';
  if (mode === 'Flight' && !matches.some(place => place.code)) {
    return '“' + value.trim() + '” has no listed airport. Choose an airport city or check Travel Mode below.';
  }
  return '';
}

export function stopTimes(stops: JourneyStop[], mode: string, start: string, finish: string) {
  let previous = ist(start);
  let previousName = 'trip departure';
  const end = ist(finish);
  const minimum = ['Bus', 'Train'].includes(mode) ? 10 : 1;
  return stops.map((stop, i) => {
    const a = ist(stop.arrival);
    const d = ist(stop.departure);
    const after = Number.isFinite(previous) ? previousName + ' at ' + display(previous) : '';
    const before = Number.isFinite(end) ? display(end) : '';
    const earliest = a + minimum * minute;
    let arrival = '';
    let departure = '';
    if (stop.arrival && !Number.isFinite(a)) arrival = 'Enter a valid arrival date and time.';
    else if (a <= previous) arrival = 'Arrive after ' + after + '. Check the date as well as the time.';
    else if (earliest >= end) arrival = 'Arrive earlier so you can leave this stop before the trip ends at ' + before + '.';
    if (stop.departure && !Number.isFinite(d)) departure = 'Enter a valid departure date and time.';
    else if (d >= end) departure = 'Leave this stop before the trip ends at ' + before + '.';
    else if (d < earliest && earliest < end) {
      departure = (minimum === 10 ? mode + ' stops need at least 10 minutes. ' : 'Departure must follow arrival. ') +
        'Leave at ' + display(earliest) + ' or later.';
    }
    const hint = [
      after && 'Arrive after ' + after + '.',
      before && 'Leave before ' + before + '.',
    ].filter(Boolean).join(' ');
    if (Number.isFinite(d)) {
      previous = d;
      previousName = 'departure from ' + (stop.location || 'Stop ' + (i + 1));
    }
    return { arrival, departure, hint };
  });
}

type StopTimes = ReturnType<typeof stopTimes>;

export function stopPayload(stops: JourneyStop[], mode: string, times: StopTimes) {
  if (!stops.length) return undefined;
  return stops.map((stop, index) => {
    const { location, pickup, dropoff, confirmed, airport_access, arrival, departure } = stop;
    const label = 'Stop ' + (index + 1) + ' (' + location + ') — ';
    const issue = times[index].arrival || times[index].departure || locationHint(location, mode);
    if (issue) throw new Error(label + issue);
    if (!pickup && !dropoff) throw new Error(label + 'Choose Allow pickup, Allow drop-off or both.');
    if (!confirmed || (mode === 'Flight' && !airport_access)) {
      throw new Error(label + 'Review the handover checkboxes after changing the schedule.');
    }
    return { location, pickup, dropoff, confirmed, airport_access,
      arrival: arrival || undefined, departure: departure || undefined };
  });
}

interface Props {
  times: StopTimes;
  mode: string;
  stops: JourneyStop[];
  change: (value: JourneyStop[]) => void;
}

export function StopEditor({ mode, stops, change, times }: Props) {
  const update = (i: number, values: Partial<JourneyStop>) =>
    change(stops.map((stop, index) => i === index ? { ...stop, ...values } : stop));
  function move(i: number, step: number) {
    const next = stops.slice();
    [next[i], next[i + step]] = [next[i + step], next[i]];
    change(next.map(stop => ({ ...stop, ...reset })));
  }

  const button = 'inline-flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg border border-slate-200 bg-white font-bold hover:border-teal-500 disabled:opacity-40';
  return (
    <div className="mt-5 pt-4 border-t border-slate-100 text-xs text-slate-600 space-y-3">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <strong className="text-sm text-slate-800">Intermediate stops (optional)</strong>
        <button type="button" disabled={stops.length >= 10} className={button}
          onClick={() => change([...stops, { key: crypto.randomUUID(), location: '', arrival: '', departure: '',
            pickup: false, dropoff: false, ...reset }])}><Plus size={14} /> Add stop</button>
      </div>
      {stops.length > 0 && <p>Use listed Indian cities in travel order. Allow handovers only where you can meet safely.
        {['Train', 'Bus'].includes(mode) && ' Allow at least 10 minutes per stop.'}
        {' '}Changing dates, times or permissions clears the affected confirmations. Review them again before publishing.
        {mode === 'Car' && ' Times are optional. Without them, matching uses the full trip time window.'}
      </p>}
      {stops.map((stop, i) => {
        const placeHint = locationHint(stop.location, mode);
        return (
          <fieldset key={stop.key} className="min-w-0 border border-slate-200 rounded-xl p-3 sm:p-4 space-y-3">
            <div className="flex items-center gap-1">
              <strong className="mr-auto">Stop {i + 1}</strong>
              <button type="button" className={button} disabled={!i} aria-label={`Move stop ${i + 1} up`} onClick={() => move(i, -1)}><ArrowUp size={15} /></button>
              <button type="button" className={button} disabled={i === stops.length - 1} aria-label={`Move stop ${i + 1} down`} onClick={() => move(i, 1)}><ArrowDown size={15} /></button>
              <button type="button" className={button} aria-label={`Remove stop ${i + 1}`} onClick={() => change(stops.filter(s => s.key !== stop.key))}><Trash2 size={15} /></button>
            </div>
            <LocationAutocomplete required catalogOnly name={`stop-${i}`} value={stop.location} placeholder="Search listed cities"
              onChange={location => update(i, { location, ...reset })} />
            {placeHint && <p className="text-amber-800">{placeHint}</p>}
            <p id={`window-${i}`} className="leading-relaxed">{times[i].hint}</p>
            <div className="grid sm:grid-cols-2 gap-3">
              {(['arrival', 'departure'] as const).map(field => (
                <label key={field} className="min-w-0">
                  <span className={labelClass}>{field} (IST)</span>
                  <input type="datetime-local" value={stop[field]}
                    className={inputClass + (times[i][field] ? ' ring-1 ring-rose-500' : '')}
                    ref={node => { node?.setCustomValidity(times[i][field]); }}
                    aria-invalid={!!times[i][field]}
                    aria-describedby={`window-${i} ${field}-error-${i}`}
                    required={mode !== 'Car' || !!(stop.arrival || stop.departure)}
                    onChange={e => update(i, { [field]: e.target.value, ...reset })} />
                  <span id={`${field}-error-${i}`} aria-live="polite" className="block mt-1 text-rose-700 font-semibold">
                    {times[i][field]}
                  </span>
                </label>
              ))}
            </div>
            {stop.arrival && stop.departure && !times[i].arrival && !times[i].departure &&
              (!stop.confirmed || (mode === 'Flight' && !stop.airport_access)) && (
                <p className="text-amber-800">Review and confirm the handover below for these times.</p>
              )}
            <div className="flex gap-4 flex-wrap">
              <label><input type="checkbox" checked={stop.pickup} onChange={e => update(i, { pickup: e.target.checked, ...reset })} /> Allow pickup</label>
              <label><input type="checkbox" checked={stop.dropoff} onChange={e => update(i, { dropoff: e.target.checked, ...reset })} /> Allow drop-off</label>
            </div>
            {mode === 'Flight' && <label className="block"><input required type="checkbox" checked={stop.airport_access}
              onChange={e => update(i, { airport_access: e.target.checked })} /> I can legally leave the secure area, meet landside and return for my connection.</label>}
            <label className="block"><input required type="checkbox" checked={stop.confirmed}
              onChange={e => update(i, { confirmed: e.target.checked })} /> I confirm access, permission and enough time for this handover.</label>
          </fieldset>
        );
      })}
    </div>
  );
}
