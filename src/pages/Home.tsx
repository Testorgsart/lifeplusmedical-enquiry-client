import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { api } from '../api/client';
import type { paths } from '../api/schema';
import { useAuth } from '../auth';
import { Choice } from '../components/Choice';
import { DoctorPicker, type PickedDoctor } from '../components/DoctorPicker';

type Body = paths['/api/leads']['post']['requestBody']['content']['application/json'];
type Created = paths['/api/leads']['post']['responses']['201']['content']['application/json'];
type Open = { id: string; name: string; status: string; type: string; createdAt: string };

const TYPES: { value: Body['type']; label: string }[] = [
  { value: 'sleep_study', label: 'Sleep study' },
  { value: 'rental', label: 'Rental' },
  { value: 'sale', label: 'Sale' },
  { value: 'technical_service', label: 'Technical service' },
];
const SOURCES: { value: Body['source']; label: string }[] = [
  { value: 'doctor', label: 'Doctor' },
  { value: 'website', label: 'Website' },
  { value: 'google', label: 'Google' },
  { value: 'family', label: 'Family' },
  { value: 'other', label: 'Other' },
];
const BRANCHES: { value: NonNullable<Body['branch']>; label: string }[] = [
  { value: 'udupi', label: 'Udupi' },
  { value: 'mangalore', label: 'Mangalore' },
  { value: 'shimoga', label: 'Shimoga' },
];

type Form = {
  phone: string;
  name: string;
  area: string;
  device: string;
  type: Body['type'] | '';
  source: Body['source'] | '';
  doctor: PickedDoctor | null;
  branch: NonNullable<Body['branch']> | '';
  followUp: string;
};
const EMPTY: Form = { phone: '', name: '', area: '', device: '', type: '', source: '', doctor: null, branch: '', followUp: '' };

// Digits only; drops a pasted +91 / 91 / leading 0, caps at 10.
function tenDigits(raw: string) {
  let d = raw.replace(/\D/g, '');
  if (d.length > 10 && d.startsWith('91')) d = d.slice(2);
  else if (d.length > 10 && d.startsWith('0')) d = d.slice(1);
  return d.slice(0, 10);
}
const fmtDate = (iso: string) => new Date(iso).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric' });
const label = (s: string) => s.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase());

export function Home() {
  const { user } = useAuth();
  const draftKey = `enquiry-draft:${user?.id}`;
  const [form, setForm] = useState<Form>(() => {
    try {
      return { ...EMPTY, ...JSON.parse(localStorage.getItem(draftKey) ?? '{}') };
    } catch {
      return EMPTY;
    }
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [open, setOpen] = useState<Open[]>([]);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<Created | null>(null);

  // Save the draft as typed (form only, never the duplicate-check results).
  useEffect(() => {
    if (!done) localStorage.setItem(draftKey, JSON.stringify(form));
  }, [form, done, draftKey]);

  // Duplicate check once 10 digits are in.
  useEffect(() => {
    setOpen([]);
    if (form.phone.length !== 10) return;
    let stale = false;
    api
      .GET('/api/leads/check-phone', { params: { query: { phone: form.phone } } })
      .then(({ data }) => !stale && setOpen(data?.items ?? []))
      .catch(() => {}); // the warning is a help, never a blocker
    return () => {
      stale = true;
    };
  }, [form.phone]);

  if (!user?.permissions.includes('enquiry:create')) {
    return <p>Your account cannot add enquiries. Ask an admin.</p>;
  }
  const needsBranch = user.branch === null;
  const set = (patch: Partial<Form>) => {
    setForm((f) => ({ ...f, ...patch }));
    setErrors((e) => Object.fromEntries(Object.entries(e).filter(([k]) => !(k in patch) && !(k === 'doctor' && 'source' in patch))));
  };

  async function submit(e: FormEvent) {
    e.preventDefault();
    const err: Record<string, string> = {};
    if (form.phone.length !== 10) err.phone = 'Enter the 10-digit mobile number.';
    if (!form.name.trim()) err.name = 'Enter the name.';
    if (!form.type) err.type = 'Choose what they want.';
    if (!form.source) err.source = 'Choose where they heard of us.';
    if (form.source === 'doctor' && !form.doctor) err.doctor = 'Pick the referring doctor.';
    if (needsBranch && !form.branch) err.branch = 'Choose a branch.';
    setErrors(err);
    if (Object.keys(err).length || !form.type || !form.source) return;

    setBusy(true);
    try {
      const { data, error } = await api.POST('/api/leads', {
        body: {
          phone: form.phone,
          name: form.name.trim(),
          type: form.type,
          source: form.source,
          ...(form.area.trim() && { area: form.area.trim() }),
          ...(form.device.trim() && { device: form.device.trim() }),
          ...(form.source === 'doctor' && form.doctor && { sourceDoctorId: form.doctor.id }),
          ...(needsBranch && form.branch && { branch: form.branch }),
          ...(form.followUp && { nextFollowUpOn: form.followUp }),
        },
      });
      if (data) {
        localStorage.removeItem(draftKey);
        setDone(data);
        return;
      }
      const apiErr: Record<string, string> = {};
      if (error?.error === 'doctor_required') apiErr.doctor = 'Pick the referring doctor.';
      else if (error?.error === 'branch_required') apiErr.branch = 'Choose a branch.';
      else {
        // The API may list the fields it rejected (400 "issues"): show each next to its field.
        const issues = (error as { issues?: { path: string; message: string }[] } | undefined)?.issues ?? [];
        const names: Record<string, string> = { sourceDoctorId: 'doctor', nextFollowUpOn: 'followUp' };
        for (const i of issues) {
          const k = i.path.split('/').pop() ?? '';
          apiErr[names[k] ?? k] = i.message;
        }
        if (!Object.values(apiErr).some(Boolean)) apiErr.form = error?.message ?? 'Some details are not right. Please check them and try again.';
      }
      setErrors(apiErr);
    } catch {
      setErrors({ form: 'Not saved, try again. Your details are kept.' });
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <div className="mx-auto max-w-md space-y-4 rounded-lg border border-green-300 bg-green-50 p-5">
        <h1 className="text-lg font-semibold text-green-900">Enquiry saved</h1>
        <p>
          <b>{done.name}</b>
          <br />
          {done.phone} · {label(done.branch)}
        </p>
        <button
          onClick={() => {
            setForm(EMPTY);
            setErrors({});
            setDone(null);
          }}
          className="w-full rounded-lg bg-blue-700 py-3 text-base font-medium text-white"
        >
          New enquiry
        </button>
      </div>
    );
  }

  const field = (key: string, title: string, children: ReactNode) => (
    <div>
      <div className="mb-1 text-sm font-medium">{title}</div>
      {children}
      {errors[key] && <p className="mt-1 text-sm text-red-700">{errors[key]}</p>}
    </div>
  );
  const input = 'w-full rounded-lg border border-slate-300 bg-white px-3 py-3 text-base';

  return (
    <form onSubmit={submit} noValidate className="mx-auto max-w-md space-y-4 pb-8">
      <h1 className="text-lg font-semibold">New enquiry</h1>

      {field(
        'phone',
        'Phone',
        <input
          value={form.phone}
          onChange={(e) => set({ phone: tenDigits(e.target.value) })}
          type="tel"
          inputMode="numeric"
          autoComplete="off"
          autoFocus
          placeholder="10-digit mobile number"
          className={input}
        />,
      )}
      {open.length > 0 && (
        <div role="alert" className="rounded-lg border border-amber-400 bg-amber-50 p-3 text-sm">
          <b>This number already has {open.length === 1 ? 'an open lead' : `${open.length} open leads`}:</b>
          <ul className="mt-1 space-y-0.5">
            {open.map((l) => (
              <li key={l.id}>
                {l.name} · {label(l.type)} · {label(l.status)} · {fmtDate(l.createdAt)}
              </li>
            ))}
          </ul>
          <p className="mt-1 text-slate-700">You can still save a new enquiry if it is a different request.</p>
        </div>
      )}

      {field('name', 'Name', <input value={form.name} onChange={(e) => set({ name: e.target.value })} autoComplete="off" className={input} />)}
      {field('area', 'Area (optional)', <input value={form.area} onChange={(e) => set({ area: e.target.value })} autoComplete="off" className={input} />)}
      {field('type', 'What do they want?', <Choice options={TYPES} value={form.type} onChange={(type) => set({ type })} />)}
      {field('device', 'Device (optional)', <input value={form.device} onChange={(e) => set({ device: e.target.value })} placeholder="e.g. CPAP" autoComplete="off" className={input} />)}
      {field('source', 'How did they hear of us?', <Choice options={SOURCES} value={form.source} onChange={(source) => set({ source })} cols={3} />)}
      {form.source === 'doctor' &&
        field(
          'doctor',
          'Doctor',
          <DoctorPicker
            value={form.doctor}
            onChange={(doctor) => set({ doctor })}
            canAdd={user.permissions.includes('leads:write')}
            branch={needsBranch ? form.branch : ''}
          />,
        )}
      {needsBranch && field('branch', 'Branch', <Choice options={BRANCHES} value={form.branch} onChange={(branch) => set({ branch })} cols={3} />)}
      {field('followUp', 'Next follow-up date (optional)', <input type="date" value={form.followUp} onChange={(e) => set({ followUp: e.target.value })} className={input} />)}

      {errors.form && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{errors.form}</p>}
      <button disabled={busy} className="w-full rounded-lg bg-blue-700 py-3 text-base font-medium text-white disabled:opacity-50">
        {busy ? 'Saving…' : 'Save enquiry'}
      </button>
    </form>
  );
}
