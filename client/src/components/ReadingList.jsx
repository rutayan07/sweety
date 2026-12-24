import { SLOT_BY_VALUE } from '../constants.js';
import { formatDateLong, formatDateMedium } from '../dates.js';

function groupByDate(readings) {
  const groups = [];
  for (const reading of readings) {
    const last = groups[groups.length - 1];
    if (last && last.date === reading.date) {
      last.items.push(reading);
    } else {
      groups.push({ date: reading.date, items: [reading] });
    }
  }
  return groups;
}

function EmptyIllustration() {
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true">
      <rect x="10" y="8" width="44" height="48" rx="14" fill="currentColor" opacity="0.12" />
      <rect
        x="17"
        y="17"
        width="30"
        height="32"
        rx="8"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.4"
      />
      <path
        d="M25 27h14M25 34h9"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <circle cx="42" cy="43" r="9" fill="#fffdf9" stroke="currentColor" strokeWidth="2.4" />
      <path
        d="M42 38.5c2.5 3 4.2 5 4.2 7a4.2 4.2 0 0 1-8.4 0c0-2 1.7-4 4.2-7Z"
        fill="#e87451"
      />
    </svg>
  );
}

function ListSkeleton() {
  return (
    <div className="reading-skeletons" aria-hidden="true">
      {[0, 1, 2].map((item) => (
        <div className="day-card skeleton-card" key={item}>
          <div className="skeleton-line skeleton-title" />
          <div className="skeleton-line skeleton-row" />
          <div className="skeleton-line skeleton-row skeleton-row--short" />
        </div>
      ))}
    </div>
  );
}

export default function ReadingList({
  readings,
  loading,
  error,
  onRetry,
  onEdit,
  onDelete,
  editingId,
  deletingId,
  today,
}) {
  if (loading) {
    return <ListSkeleton />;
  }

  if (error) {
    return (
      <div className="list-message list-message--error" role="alert">
        <h2>We couldn’t load your readings</h2>
        <p>{error}</p>
        <button className="btn btn-secondary btn-small" type="button" onClick={onRetry}>
          Try again
        </button>
      </div>
    );
  }

  if (readings.length === 0) {
    return (
      <div className="empty-readings">
        <div className="empty-illustration">
          <EmptyIllustration />
        </div>
        <h2>No readings yet</h2>
        <p>
          Log your first check-in with the form and it will appear here, grouped
          by day.
        </p>
      </div>
    );
  }

  const groups = groupByDate(readings);

  return (
    <div className="reading-groups" aria-label="Your readings">
      {groups.map((group) => (
        <article className="day-card" key={group.date}>
          <header className="day-head">
            <div>
              <h2>{formatDateLong(group.date)}</h2>
              <div className="day-meta">
                {group.date === today && <span className="day-badge">Today</span>}
                <span>
                  {group.items.length} of 4 slots logged
                </span>
              </div>
            </div>
          </header>

          <ul className="reading-rows">
            {group.items.map((reading) => {
              const slot = SLOT_BY_VALUE[reading.slot] ?? {
                label: reading.slot,
                hint: '',
                color: '#77827b',
              };
              const isEditing = editingId === reading.id;
              const isDeleting = deletingId === reading.id;

              return (
                <li
                  className={`reading-row${isEditing ? ' is-editing' : ''}`}
                  key={reading.id}
                >
                  <span
                    className="slot-indicator"
                    style={{
                      backgroundColor: slot.color,
                      boxShadow: `0 0 0 4px ${slot.color}22`,
                    }}
                    aria-hidden="true"
                  />
                  <div className="reading-slot">
                    <strong>{slot.label}</strong>
                    <span>{slot.hint}</span>
                  </div>
                  <div className="reading-value">
                    <strong>{reading.value}</strong>
                    <span>mg/dl</span>
                  </div>
                  <div className="reading-actions">
                    <button
                      className="icon-action"
                      type="button"
                      onClick={() => onEdit(reading)}
                      aria-label={`Edit ${slot.label} reading from ${formatDateMedium(reading.date)}`}
                    >
                      Edit
                    </button>
                    <button
                      className="icon-action icon-action--danger"
                      type="button"
                      onClick={() => onDelete(reading)}
                      disabled={isDeleting}
                      aria-label={`Delete ${slot.label} reading from ${formatDateMedium(reading.date)}`}
                    >
                      {isDeleting ? 'Deleting…' : 'Delete'}
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        </article>
      ))}
    </div>
  );
}
