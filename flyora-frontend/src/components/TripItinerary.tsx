import { useEffect, useRef } from 'react';
import { MapPin, Route, X } from 'lucide-react';
import { rupees } from './CreationFields';

type Stop = {
  city: string;
  id: string;
  airport?: string;
  arrival?: string;
  departure?: string;
  pickup: boolean;
  dropoff: boolean;
  confirmed: boolean;
  airport_access: boolean;
};

type Trip = {
  id: number;
  from_location: string;
  to_location: string;
  departure_date: string;
  departure_time: string;
  arrival_date: string;
  arrival_time: string;
  stops?: Stop[];
  transport_type?: string;
  airline: string;
  flight_number: string;
  journey_info?: string;
  capacity_weight: string;
  available_weight: string;
  price_per_kg: string;
  dimensions?: number[];
  accepted_parcel_types?: string[];
};

// Both the date/time fields and the ISO stop timestamps contain the saved IST wall time.
function schedule(value?: string) {
  if (!value) return 'Not specified';
  const [day, time] = value.split('T');
  const date = new Date(day + 'T00:00:00Z');
  if (Number.isNaN(date.getTime())) return value;
  const label = date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
  return time ? label + ' · ' + time.replace(/^(\d\d:\d\d):00(?:\+05:30)?$/, '$1') : label;
}

function stopName(stop: Stop, flight: boolean) {
  const base = stop.city || (stop as any).location || (stop as any).name || 'Intermediate Stop';
  const state = stop.id?.split(':')[1];
  return base + (flight && stop.airport ? ' (' + stop.airport + ')' : '') + (state ? ', ' + state : '');
}

export function TripItinerary({ trip, status, onClose }: { trip: Trip; status: string; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const node = dialog.current!;
    node.showModal();
    return () => node.close();
  }, []);

  const stops = trip.stops ?? [];
  const mode = trip.transport_type;
  const carrier = trip.airline !== mode + ' Express' && mode !== 'Car' ? trip.airline : '';
  const reference = trip.flight_number !== 'TRIP' ? trip.flight_number : '';
  const categories = trip.accepted_parcel_types?.filter(item => !/^(https?:|data:|\/?media\/)/i.test(item));
  const points: { label: string; name: string; arrival?: string; departure?: string; stop?: Stop }[] = [
    { label: 'Origin', name: trip.from_location, departure: trip.departure_date + 'T' + trip.departure_time },
    ...stops.map((stop, i) => ({
      label: 'Stop ' + (i + 1), name: stopName(stop, mode === 'Flight'),
      arrival: stop.arrival, departure: stop.departure, stop,
    })),
    { label: 'Destination', name: trip.to_location, arrival: trip.arrival_date + 'T' + trip.arrival_time },
  ];

  return (
    <dialog ref={dialog} aria-labelledby="trip-details-title"
      onCancel={event => { event.preventDefault(); onClose(); }}
      onClick={event => { if (event.target === event.currentTarget) onClose(); }}
      className="m-auto w-[94%] max-w-xl rounded-2xl bg-white text-slate-800 shadow-2xl backdrop:bg-slate-900/40 backdrop:backdrop-blur-sm">
      <div className="flex max-h-[88dvh] flex-col">
        <header className="flex items-center gap-3 border-b border-slate-100 px-4 sm:px-6 py-4">
          <span className="rounded-xl p-2.5 bg-teal-50 text-teal-700"><Route size={20} /></span>
          <div className="flex-1">
            <h2 id="trip-details-title" className="text-base font-extrabold text-flyora-navy">Trip #{trip.id} details</h2>
            <p className="text-xs font-medium text-slate-600 mt-0.5">{status} · {stops.length ? stops.length + (stops.length === 1 ? ' stop' : ' stops') : 'Direct trip'}</p>
          </div>
          <button type="button" aria-label="Close trip details" onClick={onClose} className="p-2.5 rounded-xl hover:bg-slate-100"><X size={18} /></button>
        </header>
        <div className="overflow-y-auto overscroll-contain px-4 py-5 sm:px-6 text-xs [overflow-wrap:anywhere]">
          <div className="flex justify-between items-center gap-2 mb-4">
            <h3 className="font-extrabold text-sm text-flyora-navy">Travel route</h3>
            <span className="text-slate-500">All times in IST</span>
          </div>
          <ol>
            {points.map(({ label, name, arrival, departure, stop }) => (
              <li key={label} className="relative ml-3 pl-6 pb-5 last:pb-0 border-l-2 border-teal-100 last:border-transparent">
                <span className="absolute -left-[13px] top-0 grid place-items-center rounded-full w-6 h-6 bg-teal-50 text-teal-800 border border-teal-200">
                  <MapPin size={14} />
                </span>
                <p className="text-[10px] uppercase tracking-wider font-bold text-teal-700">{label}</p>
                <p className="font-bold text-sm text-flyora-navy">{name}</p>
                <div className="mt-1 flex flex-wrap gap-x-5 gap-y-1 text-slate-600 tabular-nums">
                  {arrival && <span>Arrive {schedule(arrival)}</span>}
                  {departure && <span>Depart {schedule(departure)}</span>}
                  {!arrival && !departure && <span>Time not specified</span>}
                </div>
                {stop && <div className="flex flex-wrap gap-1.5 mt-2">
                  {Object.entries({ Pickup: stop.pickup, 'Drop-off': stop.dropoff }).map(([action, allowed]) => (
                    <span key={action} className={'px-2 py-0.5 rounded-md font-medium ' + (allowed ? 'bg-teal-50 text-teal-800' : 'bg-slate-100 text-slate-600')}>
                      {action} {allowed ? 'allowed' : 'not allowed'}
                    </span>
                  ))}
                  {stop.confirmed && <p className="w-full text-slate-500">Handover access confirmed{stop.airport_access && ' · Landside access confirmed'}</p>}
                </div>}
              </li>
            ))}
          </ol>
          <section className="mt-5 rounded-xl border border-slate-100 bg-slate-50 p-4">
            <h3 className="font-extrabold text-sm text-flyora-navy">Trip preferences</h3>
            <dl className="mt-3 grid grid-cols-2 gap-3 text-slate-600 [&_dd]:font-bold [&_dd]:text-flyora-navy [&_dd]:mt-0.5">
              <div className="col-span-2"><dt>Travel mode</dt>
                <dd>{[mode === 'Car' ? 'Personal vehicle (Car)' : mode, carrier, reference].filter(Boolean).join(' · ') || 'Not specified'}</dd>
              </div>
              <div><dt>Space offered</dt><dd>{trip.capacity_weight} kg</dd></div>
              <div><dt>{stops.length ? 'Available on full route' : 'Available space'}</dt><dd>{trip.available_weight} kg</dd></div>
              <div><dt>Rate per kg</dt><dd>{rupees(Number(trip.price_per_kg))}</dd></div>
              <div><dt>Max size (L × W × H)</dt><dd>{trip.dimensions?.length === 3 ? trip.dimensions.join(' × ') + ' cm' : 'Not specified'}</dd></div>
              <div className="col-span-2"><dt>Accepted parcel categories</dt>
                <dd>{categories?.join(', ') || 'All permitted categories'}</dd>
              </div>
              {trip.journey_info && <div className="col-span-2"><dt>Private journey notes</dt><dd>{trip.journey_info}</dd></div>}
            </dl>
          </section>
        </div>
      </div>
    </dialog>
  );
}
