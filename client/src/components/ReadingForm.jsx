import { useEffect, useRef, useState } from 'react';
import { api, errorFields } from '../api.js';
import { SLOT_OPTIONS } from '../constants.js';

function emptyForm(today) {
  return { date: today, slot: 'fasting', value: '' };
}

function formFromReading(reading, today) {
  if (!reading) return emptyForm(today);
  return {
    date: reading.date,
    slot: reading.slot,
    value: String(reading.value),
  };
}

export default function ReadingForm({ editing, today, onSaved, onCancelEdit }) {
  const [form, setForm] = useState(() => formFromReading(editing, today));
  const [errors, setErrors] = useState({});
  const [pending, setPending] = useState(false);
  const valueInputRef = useRef(null);
  const isEditing = Boolean(editing);
  const editingId = editing?.id ?? null;

  useEffect(() => {
    setForm(formFromReading(editing, today));
    setErrors({});
  }, [editingId, today]);

  useEffect(() => {
    if (editingId) {
      valueInputRef.current?.focus();
    }
  }, [editingId]);

  function handleChange(event) {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
    if (errors[name]) {
      setErrors((current) => {
        const next = { ...current };
        delete next[name];
        return next;
      });
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setErrors({});
    setPending(true);

    try {
      const path = isEditing ? `/api/readings/${editing.id}` : '/api/readings';
      const saved = await api(path, {
        method: isEditing ? 'PUT' : 'POST',
        body: {
          date: form.date,
          slot: form.slot,
          value: form.value,
        },
      });

      onSaved(saved, isEditing ? 'edit' : 'add');
      setForm(emptyForm(today));
      setErrors({});
      setPending(false);
    } catch (error) {
      setErrors(errorFields(error));
      setPending(false);
    }
  }

  function handleCancel() {
    setForm(emptyForm(today));
    setErrors({});
    onCancelEdit();
  }

  const generalError = Object.entries(errors).find(
    ([field]) => !['date', 'slot', 'value'].includes(field),
  )?.[1];

  return (
    <div className={`form-card${isEditing ? ' form-card--editing' : ''}`}>
      <div className="form-card-head">
        <p className="form-kicker">{isEditing ? 'Editing check-in' : 'New check-in'}</p>
        <h2>{isEditing ? 'Update this reading' : 'Log a reading'}</h2>
        <p>
          {isEditing
            ? 'Adjust the date, time slot or value, then save your changes.'
            : 'Four simple check-ins a day: fasting, after breakfast, after lunch and after dinner.'}
        </p>
      </div>

      <form className="reading-form" onSubmit={handleSubmit} noValidate>
        {generalError && (
          <div className="form-alert" role="alert">
            {generalError}
          </div>
        )}

        <div className="field">
          <label htmlFor="reading-date">Date</label>
          <input
            id="reading-date"
            name="date"
            type="date"
            max={today}
            value={form.date}
            onChange={handleChange}
            aria-invalid={Boolean(errors.date)}
            aria-describedby={errors.date ? 'reading-date-error' : undefined}
          />
          {errors.date && (
            <p className="field-error" id="reading-date-error" role="alert">
              {errors.date}
            </p>
          )}
        </div>

        <div className="field">
          <label htmlFor="reading-slot">Time slot</label>
          <select
            id="reading-slot"
            name="slot"
            value={form.slot}
            onChange={handleChange}
            aria-invalid={Boolean(errors.slot)}
            aria-describedby={errors.slot ? 'reading-slot-error' : undefined}
          >
            {SLOT_OPTIONS.map((slot) => (
              <option key={slot.value} value={slot.value}>
                {slot.label}
              </option>
            ))}
          </select>
          {errors.slot && (
            <p className="field-error" id="reading-slot-error" role="alert">
              {errors.slot}
            </p>
          )}
        </div>

        <div className="field">
          <label htmlFor="reading-value">Blood glucose value</label>
          <div className="input-with-unit">
            <input
              ref={valueInputRef}
              id="reading-value"
              name="value"
              type="text"
              inputMode="numeric"
              autoComplete="off"
              placeholder="e.g. 110"
              value={form.value}
              onChange={handleChange}
              aria-invalid={Boolean(errors.value)}
              aria-describedby={
                errors.value ? 'reading-value-error' : 'reading-value-hint'
              }
            />
            <span className="input-unit" aria-hidden="true">
              mg/dl
            </span>
          </div>
          {errors.value ? (
            <p className="field-error" id="reading-value-error" role="alert">
              {errors.value}
            </p>
          ) : (
            <p className="field-hint" id="reading-value-hint">
              A whole number between 40 and 600.
            </p>
          )}
        </div>

        <div className="form-actions">
          <button className="btn btn-primary btn-full" type="submit" disabled={pending}>
            {pending
              ? 'Saving…'
              : isEditing
                ? 'Save changes'
                : 'Save reading'}
          </button>
          {isEditing && (
            <button
              className="btn btn-secondary"
              type="button"
              onClick={handleCancel}
              disabled={pending}
            >
              Cancel
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
