import { supabase } from './supabase.js';

const guestStorageKey = 'setsly-workouts-v1';
export const emptyData = { active: false, current: [], history: [] };

export function loadGuestData() {
  try {
    const saved = JSON.parse(localStorage.getItem(guestStorageKey));
    if (saved && Array.isArray(saved.current) && Array.isArray(saved.history)) {
      return { ...saved, active: saved.active === true || saved.current.length > 0 };
    }
  } catch {
    return emptyData;
  }
  return emptyData;
}

export function saveGuestData(data) {
  localStorage.setItem(guestStorageKey, JSON.stringify(data));
}

export async function loadWorkoutSnapshot(userId, signal) {
  const { data, error } = await supabase.from('workout_snapshots')
    .select('data, revision')
    .eq('user_id', userId)
    .abortSignal(signal)
    .maybeSingle();
  if (error) throw error;
  return data ?? { data: emptyData, revision: 0 };
}

export async function saveWorkoutSnapshot(userId, revision, data) {
  const table = supabase.from('workout_snapshots');
  const nextRevision = revision + 1;
  const query = revision === 0
    ? table.upsert({ user_id: userId, revision: nextRevision, data }, { onConflict: 'user_id', ignoreDuplicates: true })
    : table.update({ revision: nextRevision, data }).eq('user_id', userId).eq('revision', revision);
  const { data: saved, error } = await query.select('revision').maybeSingle();
  if (error) throw error;
  return saved?.revision ?? null;
}
