import { ArrowUpRight, CalendarDays, MapPin, Music2, Theater, Trophy, Users, Video } from 'lucide-react';
import type { Event as EventRecord } from '../types';
import { money } from '../services/api';

const art: Record<string, { className: string; icon: typeof Music2; label: string }> = {
  Concert: { className: 'art-concert', icon: Music2, label: 'Live music' }, Conference: { className: 'art-conference', icon: Video, label: 'Ideas in motion' }, Sports: { className: 'art-sports', icon: Trophy, label: 'Game day' }, Theatre: { className: 'art-theatre', icon: Theater, label: 'On stage' },
};

export function EventCard({ event, onBook, onManage }: { event: EventRecord; onBook: (event: EventRecord) => void; onManage?: (event: EventRecord) => void }) {
  const visual = art[event.category] ?? { className: 'art-festival', icon: Music2, label: 'A night to remember' };
  const Icon = visual.icon; const when = new Date(event.dateTime); const started = when.getTime() <= Date.now();
  return <article className="event-card">
    <div className={`event-art ${visual.className}`}><span className="art-orbit orbit-one" /><span className="art-orbit orbit-two" /><div className="art-tag">{event.category}</div><Icon className="art-icon" size={64} strokeWidth={1.1} /><span className="art-label">{visual.label}</span><div className="date-tile"><strong>{new Intl.DateTimeFormat('en-IN', { day: '2-digit', timeZone: 'Asia/Kolkata' }).format(when)}</strong><span>{new Intl.DateTimeFormat('en-IN', { month: 'short', timeZone: 'Asia/Kolkata' }).format(when).toUpperCase()}</span></div></div>
    <div className="event-details"><div className="event-meta"><span><CalendarDays size={14} />{new Intl.DateTimeFormat('en-IN', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' }).format(when)}</span><span className={event.seatsAvailable === 0 ? 'sold-out' : ''}><Users size={14} />{event.seatsAvailable === 0 ? 'Sold out' : `${event.seatsAvailable} spots left`}</span></div>
      <h3>{event.name}</h3><p className="venue"><MapPin size={15} />{event.venue}</p>{event.description && <p className="event-description">{event.description}</p>}
      <div className="event-bottom"><div className="price"><span>Starting at</span><strong>{money(event.ticketPrice)}</strong></div><div className="event-actions">{onManage ? <button className="button button-primary" onClick={() => onManage(event)}>Manage <ArrowUpRight size={16}/></button> : <button className="button button-primary" disabled={event.seatsAvailable === 0 || started} onClick={() => onBook(event)}>{started ? 'Started' : event.seatsAvailable === 0 ? 'Sold out' : <>Get tickets <ArrowUpRight size={16} /></>}</button>}</div></div>
    </div>
  </article>;
}
