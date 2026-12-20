import { useHubData } from '../realtime/useHubData';
import { fetchCourts, type CourtBasic } from './courts';

export function useCourts(): { courts: CourtBasic[]; loadingCourts: boolean } {
  const { value: courts, status } = useHubData('TournamentChanged', fetchCourts, []);
  const loadingCourts = status !== 'ready';
  return { courts, loadingCourts };
}