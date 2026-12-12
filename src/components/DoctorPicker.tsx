import { useEffect, useState } from 'react';
import { api } from '../api/client';

export type PickedDoctor = { id: string; name: string };

// Search-as-you-type doctor picker. `canAdd` = user may create a doctor (leads:write).
export function DoctorPicker({
  value,
  onChange,
  canAdd,
  branch,
}: {
  value: PickedDoctor | null;
  onChange: (d: PickedDoctor | null) => void;
  canAdd: boolean;
  branch: string; // chosen branch for all-branch users, '' otherwise (server uses the user's branch)
}) {
  const [q, setQ] = useState('');
  const [results, setResults] = useState<PickedDoctor[] | null>(null); // null = not searched yet
  const [error, setError] = useState('');

  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) {
      setResults(null);
      return;
    }
    let stale = false;
    const t = setTimeout(async () => {
      try {
        const { data } = await api.GET('/api/doctors', { params: { query: { q: term } } });
        if (!stale) setResults(data?.items ?? []);
      } catch {
        if (!stale) setError('Could not search doctors. Check your connection.');
      }
    }, 300);
    return () => {
      stale = true;
      clearTimeout(t);
    };
  }, [q]);

  async function addDoctor() {
    setError('');
    try {
      const { data } = await api.POST('/api/doctors', {
        body: { name: q.trim(), ...(branch ? { branch: branch as 'udupi' | 'mangalore' | 'shimoga' } : {}) },
      });
      if (data) onChange({ id: data.id, name: data.name });
      else setError('Could not add the doctor. If you are on All branches, choose a branch first.');
    } catch {
      setError('Could not add the doctor. Check your connection.');
    }
  }

  if (value) {
    return (
      <div className="flex items-center justify-between rounded-lg border border-blue-700 bg-blue-50 px-3 py-3">
        <span className="font-medium">{value.name}</span>
        <button type="button" onClick={() => onChange(null)} className="text-sm text-blue-700 underline">
          Change
        </button>
      </div>
    );
  }

  return (
    <div>
      <input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Type the doctor's name"
        autoComplete="off"
        className="w-full rounded-lg border border-slate-300 px-3 py-3 text-base"
      />
      {results && results.length > 0 && (
        <ul className="mt-1 divide-y rounded-lg border bg-white">
          {results.slice(0, 8).map((d) => (
            <li key={d.id}>
              <button type="button" onClick={() => onChange({ id: d.id, name: d.name })} className="w-full px-3 py-3 text-left">
                {d.name}
              </button>
            </li>
          ))}
        </ul>
      )}
      {results && results.length === 0 && (
        <div className="mt-1 text-sm text-slate-600">
          No doctor found.{' '}
          {canAdd && (
            <button type="button" onClick={addDoctor} className="text-blue-700 underline">
              Add "{q.trim()}" as a new doctor
            </button>
          )}
        </div>
      )}
      {error && <p className="mt-1 text-sm text-red-700">{error}</p>}
    </div>
  );
}
