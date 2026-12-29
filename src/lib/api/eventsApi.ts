import type { CompetitionEvent, EventForm } from '../../types';
import { apiGet, apiPost, apiPut } from './api';
import { nhomTuoiFromWire, nhomTuoiToWire } from '../utils/nhomTuoi';

export async function fetchEvents(): Promise<CompetitionEvent[]> {
  const raw = await apiGet<CompetitionEvent[]>('/events');
  return raw.map((e) => ({ ...e, nhomTuoi: nhomTuoiFromWire(e.nhomTuoi as number) }));
}

function toWireBody(ev: EventForm) {
  return { ...ev, nhomTuoi: nhomTuoiToWire(ev.nhomTuoi) };
}

export async function createEvent(ev: EventForm): Promise<void> {
  await apiPost('/events', toWireBody(ev));
}

export async function updateEvent(id: string, ev: EventForm): Promise<void> {
  await apiPut(`/events/${id}`, toWireBody(ev));
}
