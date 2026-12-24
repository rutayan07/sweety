import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { api, errorFields } from '../api.js';
import ReadingForm from '../components/ReadingForm.jsx';
import ReadingList from '../components/ReadingList.jsx';
import { SLOT_BY_VALUE } from '../constants.js';
import { formatDateMedium, todayString } from '../dates.js';

const SLOT_ORDER = {
  fasting: 0,
  after_breakfast: 1,
  after_lunch: 2,
  after_dinner: 3,
};

function sortReadings(list) {
  return [...list].sort((a, b) => {
    const byDate = b.date.localeCompare(a.date);
    if (byDate !== 0) return byDate;
    return (SLOT_ORDER[a.slot] ?? 99) - (SLOT_ORDER[b.slot] ?? 99);
  });
}

export default function Readings() {
  const today = useMemo(() => todayString(), []);
  const [readings, setReadings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [editing, setEditing] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const [deleteError, setDeleteError] = useState('');
  const [notice, setNotice] = useState('');
  const formColumnRef = useRef(null);

  const loadReadings = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const data = await api('/api/readings');
      setReadings(sortReadings(data));
    } catch (error) {
      setLoadError(errorFields(error).form || 'Please try again in a moment.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadReadings();
  }, [loadReadings]);

  useEffect(() => {
    if (!notice) return undefined;
    const timer = window.setTimeout(() => setNotice(''), 3600);
    return () => window.clearTimeout(timer);
  }, [notice]);

  function handleSaved(savedReading, mode) {
    setReadings((current) => {
      const exists = current.some((reading) => reading.id === savedReading.id);
      const next = exists
        ? current.map((reading) =>
            reading.id === savedReading.id ? savedReading : reading,
          )
        : [...current, savedReading];
      return sortReadings(next);
    });
    setEditing(null);
    setDeleteError('');
    setNotice(
      mode === 'edit'
        ? 'Reading updated. Your reports are up to date.'
        : 'Reading saved. Nicely done.',
    );
  }

  function handleEdit(reading) {
    setEditing(reading);
    setDeleteError('');
    formColumnRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  async function handleDelete(reading) {
    const slot = SLOT_BY_VALUE[reading.slot];
    const confirmed = window.confirm(
      `Delete your ${slot?.label ?? reading.slot} reading (${reading.value} mg/dl) from ${formatDateMedium(reading.date)}?`,
    );
    if (!confirmed) return;

    setDeletingId(reading.id);
    setDeleteError('');

    try {
      await api(`/api/readings/${reading.id}`, { method: 'DELETE' });
      setReadings((current) =>
        current.filter((item) => item.id !== reading.id),
      );
      if (editing?.id === reading.id) {
        setEditing(null);
      }
      setNotice('Reading deleted.');
    } catch (error) {
      setDeleteError(errorFields(error).form || 'We couldn’t delete that reading.');
    } finally {
      setDeletingId(null);
    }
  }

  const todayCount = readings.filter((reading) => reading.date === today).length;

  return (
    <section className="page readings-page">
      <header className="page-head">
        <div>
          <p className="eyebrow">Daily check-ins</p>
          <h1>Readings</h1>
          <p className="page-intro">
            Keep your blood glucose readings in one calm place. Add a check-in,
            make a correction, or look back at the days before.
          </p>
        </div>

        <div className="today-pill" aria-label={`${todayCount} of 4 slots logged today`}>
          <span className="today-pill-dot" aria-hidden="true" />
          <div>
            <span>Today</span>
            <strong>{todayCount} of 4 slots logged</strong>
          </div>
        </div>
      </header>

      {deleteError && (
        <div className="form-alert" role="alert">
          {deleteError}
        </div>
      )}

      <div className="readings-layout">
        <aside className="readings-form-column" ref={formColumnRef}>
          <ReadingForm
            editing={editing}
            today={today}
            onSaved={handleSaved}
            onCancelEdit={() => setEditing(null)}
          />
        </aside>

        <div className="readings-list-column">
          <ReadingList
            readings={readings}
            loading={loading}
            error={loadError}
            onRetry={loadReadings}
            onEdit={handleEdit}
            onDelete={handleDelete}
            editingId={editing?.id ?? null}
            deletingId={deletingId}
            today={today}
          />
        </div>
      </div>

      {notice && (
        <div className="toast" role="status">
          <span className="toast-check" aria-hidden="true">
            ✓
          </span>
          {notice}
        </div>
      )}
    </section>
  );
}
