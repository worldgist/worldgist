import { useAppSettings } from '@/context/app-settings-context';
import { useAuth } from '@/context/auth-context';
import {
  DEFAULT_NEARBY_RADIUS_KM,
  fetchNearbyPeople,
  getCurrentPosition,
  publishOwnLocation,
  readCachedPosition,
  requestLocationPermission,
  type NearbyPerson,
} from '@/lib/nearby-contacts-api';
import { toSafeUserMessage } from '@/lib/errors';
import type { GeoPoint } from '@/lib/geo';
import { useCallback, useEffect, useState } from 'react';

export type NearbyState =
  | 'idle'
  | 'loading'
  | 'ready'
  | 'permission_denied'
  | 'disabled'
  | 'error';

export function useNearbyContacts() {
  const { user } = useAuth();
  const { settings, patchSettings } = useAppSettings();
  const [state, setState] = useState<NearbyState>('idle');
  const [people, setPeople] = useState<NearbyPerson[]>([]);
  const [position, setPosition] = useState<GeoPoint | null>(null);
  const [error, setError] = useState('');

  const refresh = useCallback(async () => {
    if (!settings.nearbyDiscovery) {
      setState('disabled');
      setPeople([]);
      return;
    }

    setState('loading');
    setError('');

    try {
      const permission = await requestLocationPermission();
      if (!permission.granted) {
        setState('permission_denied');
        setPeople([]);
        return;
      }

      let point = await readCachedPosition();
      try {
        point = await getCurrentPosition();
      } catch {
        if (!point) throw new Error('Turn on location services to find people nearby.');
      }

      setPosition(point);
      if (user?.id) {
        await publishOwnLocation(user.id, point, settings.nearbyDiscovery);
      }

      const nearby = await fetchNearbyPeople(point, DEFAULT_NEARBY_RADIUS_KM, user?.id);
      setPeople(nearby);
      setState('ready');
    } catch (cause) {
      setState('error');
      setError(toSafeUserMessage(cause, 'Could not load nearby people.'));
      setPeople([]);
    }
  }, [settings.nearbyDiscovery, user?.id]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const setNearbyDiscovery = useCallback(
    (enabled: boolean) => {
      patchSettings({ nearbyDiscovery: enabled });
    },
    [patchSettings],
  );

  return {
    state,
    people,
    position,
    error,
    radiusKm: DEFAULT_NEARBY_RADIUS_KM,
    nearbyDiscovery: settings.nearbyDiscovery,
    setNearbyDiscovery,
    refresh,
  };
}
