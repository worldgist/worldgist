import { PUBLIC_ACCOUNTS } from '@/constants/accounts';
import { distanceMeters, geocodeLocationLabel, type GeoPoint } from '@/lib/geo';
import { isMissingRpc, isSupabaseConfigured, supabase } from '@/lib/supabase';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';

export type NearbyPerson = {
  id: string;
  peerUserId: string;
  name: string;
  handle: string;
  initials: string;
  color: string;
  avatarUri?: string;
  verified?: boolean;
  distanceMeters: number;
  locationLabel?: string;
};

export const DEFAULT_NEARBY_RADIUS_KM = 15;

const POSITION_KEY = 'worldgist.nearby-position.v1';

type StoredPosition = GeoPoint & { updatedAt: string };

function accountColor(id: string) {
  return PUBLIC_ACCOUNTS.find((item) => item.id === id)?.color ?? '#7B4DFF';
}

function accountToNearby(
  account: {
    id: string;
    supabaseId?: string;
    name: string;
    handle: string;
    initials: string;
    color: string;
    avatarUri?: string;
    verified?: boolean;
    location?: string;
  },
  point: GeoPoint,
  origin: GeoPoint,
): NearbyPerson {
  const peerUserId = account.supabaseId || account.id;
  return {
    id: peerUserId,
    peerUserId,
    name: account.name,
    handle: account.handle,
    initials: account.initials,
    color: account.color || accountColor(account.id),
    avatarUri: account.avatarUri,
    verified: account.verified,
    distanceMeters: distanceMeters(origin, point),
    locationLabel: account.location,
  };
}

export async function readCachedPosition(): Promise<GeoPoint | null> {
  try {
    const raw = await AsyncStorage.getItem(POSITION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredPosition;
    if (!Number.isFinite(parsed.latitude) || !Number.isFinite(parsed.longitude)) return null;
    return { latitude: parsed.latitude, longitude: parsed.longitude };
  } catch {
    return null;
  }
}

export async function saveCachedPosition(point: GeoPoint) {
  const payload: StoredPosition = { ...point, updatedAt: new Date().toISOString() };
  await AsyncStorage.setItem(POSITION_KEY, JSON.stringify(payload));
}

export async function requestLocationPermission() {
  const current = await Location.getForegroundPermissionsAsync();
  if (current.granted) return current;
  return Location.requestForegroundPermissionsAsync();
}

export async function getCurrentPosition(): Promise<GeoPoint> {
  const position = await Location.getCurrentPositionAsync({
    accuracy: Location.Accuracy.Balanced,
  });
  return {
    latitude: position.coords.latitude,
    longitude: position.coords.longitude,
  };
}

export async function publishOwnLocation(userId: string, point: GeoPoint, visible: boolean) {
  await saveCachedPosition(point);
  if (!isSupabaseConfigured || !visible) return;

  const { error } = await supabase.rpc('update_own_location', {
    p_latitude: point.latitude,
    p_longitude: point.longitude,
    p_visible: visible,
  });
  if (error && !isMissingRpc(error)) {
    // Local cache is enough for demo when RPC is unavailable.
  }
}

function seedNearbyPeople(origin: GeoPoint, radiusMeters: number, excludeUserId?: string) {
  const list: NearbyPerson[] = [];
  for (const account of PUBLIC_ACCOUNTS) {
    if (account.id === 'me') continue;
    const peerUserId = account.supabaseId || account.id;
    if (excludeUserId && (peerUserId === excludeUserId || account.id === excludeUserId)) continue;
    const point = geocodeLocationLabel(account.location, account.id);
    if (!point) continue;
    const person = accountToNearby(account, point, origin);
    if (person.distanceMeters <= radiusMeters) list.push(person);
  }
  return list;
}

async function supabaseNearbyPeople(origin: GeoPoint, radiusMeters: number, excludeUserId?: string) {
  if (!isSupabaseConfigured) return [] as NearbyPerson[];

  const radiusKm = radiusMeters / 1000;
  const { data, error } = await supabase.rpc('nearby_profiles', {
    p_latitude: origin.latitude,
    p_longitude: origin.longitude,
    p_radius_km: radiusKm,
  });

  if (!error && Array.isArray(data)) {
    return data
      .map((row) => {
        const record = row as {
          id?: string;
          username?: string | null;
          full_name?: string | null;
          display_name?: string | null;
          avatar_url?: string | null;
          location?: string | null;
          verified?: boolean | null;
          distance_m?: number | null;
        };
        if (!record.id || record.id === excludeUserId) return null;
        const name = (record.display_name || record.full_name || record.username || 'Worldgist user').trim();
        const handle = record.username ? `@${record.username.replace(/^@/, '')}` : '';
        return {
          id: record.id,
          peerUserId: record.id,
          name,
          handle,
          initials: name
            .split(/\s+/)
            .slice(0, 2)
            .map((part) => part.charAt(0).toUpperCase())
            .join(''),
          color: accountColor(record.id),
          avatarUri: record.avatar_url ?? undefined,
          verified: Boolean(record.verified),
          distanceMeters: Number(record.distance_m ?? 0),
          locationLabel: record.location ?? undefined,
        } satisfies NearbyPerson;
      })
      .filter(Boolean) as NearbyPerson[];
  }

  if (error && !isMissingRpc(error)) {
    // Fall through to profile location geocoding.
  }

  const { data: rows, error: profilesError } = await supabase
    .from('profiles')
    .select('id, username, full_name, display_name, avatar_url, location, verified')
    .not('location', 'is', null)
    .limit(120);

  if (profilesError || !rows) return [];

  const list: NearbyPerson[] = [];
  for (const row of rows) {
    if (!row.id || row.id === excludeUserId) continue;
    const point = geocodeLocationLabel(row.location, row.id);
    if (!point) continue;
    const person = accountToNearby(
      {
        id: row.id,
        supabaseId: row.id,
        name: (row.display_name || row.full_name || row.username || 'Worldgist user').trim(),
        handle: row.username ? `@${String(row.username).replace(/^@/, '')}` : '',
        initials: String(row.display_name || row.full_name || row.username || 'W')
          .split(/\s+/)
          .slice(0, 2)
          .map((part: string) => part.charAt(0).toUpperCase())
          .join(''),
        color: accountColor(row.id),
        avatarUri: row.avatar_url ?? undefined,
        verified: Boolean(row.verified),
        location: row.location ?? undefined,
      },
      point,
      origin,
    );
    if (person.distanceMeters <= radiusMeters) list.push(person);
  }
  return list;
}

export async function fetchNearbyPeople(
  origin: GeoPoint,
  radiusKm = DEFAULT_NEARBY_RADIUS_KM,
  excludeUserId?: string,
): Promise<NearbyPerson[]> {
  const radiusMeters = radiusKm * 1000;
  const map = new Map<string, NearbyPerson>();

  for (const person of seedNearbyPeople(origin, radiusMeters, excludeUserId)) {
    map.set(person.peerUserId, person);
  }

  const remote = await supabaseNearbyPeople(origin, radiusMeters, excludeUserId);
  for (const person of remote) {
    const prev = map.get(person.peerUserId);
    if (!prev || person.distanceMeters < prev.distanceMeters) {
      map.set(person.peerUserId, person);
    }
  }

  return [...map.values()].sort((a, b) => a.distanceMeters - b.distanceMeters);
}
