import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, errorFields } from '../api.js';
import { SLOT_BY_VALUE, SLOT_OPTIONS } from '../constants.js';
import {
  formatDateLong,
  formatDateMedium,
  formatRangeLong,
  todayString,
} from '../dates.js';

const TABS = [
  { value: 'daily', label: 'Daily' },
  { value: 'month_to_date', label: 'Month to date' },
  { value: 'previous_month', label: 'Previous month' },
];

const SLOT_ORDER = {
  fasting: 0,
  after_breakfast: 1,
  after_lunch: 2,
  after_dinner: 3,
};

function HighIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="m5 16 5-5 4 3 5-7" />
      <path d="M14 7h5v5" />
    </svg>
  );
}

function LowIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="m5 8 5 5 4-3 5 7" />
      <path d="M14 17h5v-5" />
    </svg>
  );
}

function AverageIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M4 9c2.5-3 5-3 7.5 0s5 3 8.5 0" />
      <path d="M4 15c2.5-3 5-3 7.5 0s5 3 8.5 0" />
    </svg>
  );
}

function CountIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M9 7h10M9 12h10M9 17h7" />
      <circle cx="4.5" cy="7" r="1" />
      <circle cx="4.5" cy="12" r="1" />
      <circle cx="4.5" cy="17" r="1" />
    </svg>
  );
}

function EmptyReportIllustration() {
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true">
      <rect x="8" y="10" width="48" height="44" rx="14" fill="currentColor" opacity="0.12" />
      <path
        d="M17 20v27M17 47h31"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <path
        d="m23 39 8-10 7 5 8-11"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="46" cy="23" r="3.2" fill="#e87451" />
    </svg>
  );
}

function groupReadingsNewestFirst(readings) {
  const sorted = [...readings].sort((a, b) => {
    const byDate = a.date.localeCompare(b.date);
    if (byDate !== 0) return byDate;
    return (SLOT_ORDER[a.slot] ?? 99) - (SLOT_ORDER[b.slot] ?? 99);
  });

  const groups = [];
  for (const reading of sorted) {
    const last = groups[groups.length - 1];
    if (last && last.date === reading.date) {
      last.items.push(reading);
    } else {
      groups.push({ date: reading.date, items: [reading] });
    }
  }
  return groups.reverse();
}

function MetricCards({ report }) {
  const metrics = [
    {
      key: 'high',
      label: 'Highest',
      icon: <HighIcon />,
      value: report.highest === null ? '—' : report.highest,
      hasValue: report.highest !== null,
      unit: 'mg/dl',
      caption: 'Peak reading in this range',
    },
    {
      key: 'low',
      label: 'Lowest',
      icon: <LowIcon />,
      value: report.lowest === null ? '—' : report.lowest,
      hasValue: report.lowest !== null,
      unit: 'mg/dl',
      caption: 'Lowest reading in this range',
    },
    {
      key: 'avg',
      label: 'Average',
      icon: <AverageIcon />,
      value: report.average === null ? '—' : report.average.toFixed(1),
      hasValue: report.average !== null,
      unit: 'mg/dl',
      caption: 'Rounded to one decimal place',
    },
    {
      key: 'count',
      label: 'Readings',
      icon: <CountIcon />,
      value: report.count,
      hasValue: true,
      unit: report.count === 1 ? 'reading' : 'readings',
      caption: 'Total check-ins in this range',
    },
  ];

  return (
    <div className="report-metrics">
      {metrics.map((metric) => (
        <article className={`metric-card metric-card--${metric.key}`} key={metric.key}>
          <div className="metric-top">
            <span className="metric-label">{metric.label}</span>
            <span className="metric-icon">{metric.icon}</span>
          </div>
          <div className="metric-value-row">
            <strong>{metric.value}</strong>
            {metric.hasValue && <span className="metric-unit">{metric.unit}</span>}
          </div>
          <p className="metric-caption">{metric.caption}</p>
        </article>
      ))}
    </div>
  );
}

function DailyBreakdown({ report }) {
  const bySlot = new Map(report.readings.map((reading) => [reading.slot, reading]));

  return (
    <section className="report-card" aria-label="Daily slot breakdown">
      <div className="report-card-head">
        <div>
          <p className="form-kicker">Daily breakdown</p>
          <h2>{formatDateLong(report.from)}</h2>
        </div>
        <span className="report-count-pill">{report.count} of 4 slots logged</span>
      </div>

      <ul className="daily-slots">
        {SLOT_OPTIONS.map((slot) => {
          const reading = bySlot.get(slot.value);
          return (
            <li
              className={`daily-slot${reading ? '' : ' is-missing'}`}
              key={slot.value}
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
              {reading ? (
                <div className="daily-slot-value">
                  <strong>{reading.value}</strong>
                  <span>mg/dl</span>
                </div>
              ) : (
                <span className="not-recorded">Not recorded</span>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function RangeLog({ report }) {
  const groups = groupReadingsNewestFirst(report.readings);

  return (
    <section className="report-card" aria-label="Readings in this range">
      <div className="report-card-head">
        <div>
          <p className="form-kicker">Reading log</p>
          <h2>{formatRangeLong(report.from, report.to)}</h2>
        </div>
        <span className="report-count-pill">
          {report.count} {report.count === 1 ? 'reading' : 'readings'}
        </span>
      </div>

      <div className="report-log" tabIndex={0} aria-label="Scrollable reading log">
        {groups.map((group) => (
          <div className="report-log-day" key={group.date}>
            <div className="report-log-date">
              <strong>{formatDateMedium(group.date)}</strong>
              <span>{group.items.length} of 4 slots</span>
            </div>
            <div className="report-log-items">
              {group.items.map((reading) => {
                const slot = SLOT_BY_VALUE[reading.slot];
                return (
                  <div className="report-log-item" key={reading.id}>
                    <span
                      className="slot-indicator slot-indicator--small"
                      style={{
                        backgroundColor: slot?.color ?? '#77827b',
                        boxShadow: `0 0 0 3px ${slot?.color ?? '#77827b'}22`,
                      }}
                      aria-hidden="true"
                    />
                    <span className="report-log-slot">
                      {slot?.label ?? reading.slot}
                    </span>
                    <span className="report-log-value">
                      <strong>{reading.value}</strong>
                      <span>mg/dl</span>
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

function EmptyReport() {
  return (
    <div className="empty-report">
      <div className="empty-illustration">
        <EmptyReportIllustration />
      </div>
      <h2>No readings here yet</h2>
      <p>Add one to see your report.</p>
      <Link to="/readings" className="btn btn-primary">
        Add a reading
      </Link>
    </div>
  );
}

function ReportsLoading() {
  return (
    <div role="status" aria-live="polite">
      <span className="sr-only">Loading report…</span>
      <div className="report-metrics" aria-hidden="true">
        {[0, 1, 2, 3].map((item) => (
          <div className="metric-card skeleton-metric" key={item}>
            <div className="skeleton-line skeleton-label" />
            <div className="skeleton-line skeleton-value" />
            <div className="skeleton-line skeleton-caption" />
          </div>
        ))}
      </div>
      <div className="report-card report-card--skeleton" aria-hidden="true">
        <div className="skeleton-line skeleton-title" />
        <div className="skeleton-line skeleton-row" />
        <div className="skeleton-line skeleton-row" />
        <div className="skeleton-line skeleton-row" />
        <div className="skeleton-line skeleton-row skeleton-row--short" />
      </div>
    </div>
  );
}

export default function Reports() {
  const today = useMemo(() => todayString(), []);
  const [range, setRange] = useState('daily');
  const [date, setDate] = useState(today);
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const requestIdRef = useRef(0);

  const loadReport = useCallback(async () => {
    const requestId = ++requestIdRef.current;
    setError('');

    if (range === 'daily' && !date) {
      setReport(null);
      setLoading(false);
      return;
    }

    setLoading(true);

    const params = new URLSearchParams({ range });
    if (range === 'daily') {
      params.set('date', date);
    }

    try {
      const data = await api(`/api/reports?${params.toString()}`);
      if (requestId === requestIdRef.current) {
        setReport(data);
      }
    } catch (requestError) {
      if (requestId === requestIdRef.current) {
        setReport(null);
        const fields = errorFields(requestError);
        setError(
          Object.values(fields)[0] ||
            'We couldn’t load this report. Please try again.',
        );
      }
    } finally {
      if (requestId === requestIdRef.current) {
        setLoading(false);
      }
    }
  }, [range, date, reloadKey]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  function handleTabKeyDown(event) {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) {
      return;
    }
    event.preventDefault();

    const currentIndex = TABS.findIndex((tab) => tab.value === range);
    let nextIndex = currentIndex;
    if (event.key === 'ArrowRight') {
      nextIndex = (currentIndex + 1) % TABS.length;
    } else if (event.key === 'ArrowLeft') {
      nextIndex = (currentIndex - 1 + TABS.length) % TABS.length;
    } else if (event.key === 'Home') {
      nextIndex = 0;
    } else if (event.key === 'End') {
      nextIndex = TABS.length - 1;
    }

    const nextTab = TABS[nextIndex];
    setRange(nextTab.value);
    document.getElementById(`report-tab-${nextTab.value}`)?.focus();
  }

  function handleDateChange(event) {
    setDate(event.target.value);
  }

  return (
    <section className="page reports-page">
      <header className="page-head">
        <div>
          <p className="eyebrow">Patterns at a glance</p>
          <h1>Reports</h1>
          <p className="page-intro">
            A clear summary of your highest, lowest and average readings — for a
            single day or a whole month, without the noise.
          </p>
        </div>
      </header>

      <div className="report-toolbar">
        <div className="report-tabs" role="tablist" aria-label="Report range">
          {TABS.map((tab) => (
            <button
              key={tab.value}
              id={`report-tab-${tab.value}`}
              type="button"
              role="tab"
              aria-selected={range === tab.value}
              aria-controls="report-panel"
              tabIndex={range === tab.value ? 0 : -1}
              className="report-tab"
              onClick={() => setRange(tab.value)}
              onKeyDown={handleTabKeyDown}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {range === 'daily' && (
          <div className="report-date-control">
            <label htmlFor="report-date">Report date</label>
            <input
              id="report-date"
              type="date"
              max={today}
              value={date}
              onChange={handleDateChange}
            />
          </div>
        )}
      </div>

      <div
        id="report-panel"
        className="report-panel"
        role="tabpanel"
        aria-labelledby={`report-tab-${range}`}
      >
        {loading && <ReportsLoading />}

        {!loading && error && (
          <div className="list-message list-message--error report-message" role="alert">
            <h2>We couldn’t load this report</h2>
            <p>{error}</p>
            <button
              className="btn btn-secondary btn-small"
              type="button"
              onClick={() => setReloadKey((key) => key + 1)}
            >
              Try again
            </button>
          </div>
        )}

        {!loading && !error && range === 'daily' && !date && (
          <div className="empty-report empty-report--date">
            <h2>Choose a date</h2>
            <p>Pick a day above to see its daily report.</p>
          </div>
        )}

        {!loading && !error && report && (
          <>
            <MetricCards report={report} />
            {report.count === 0 ? (
              <EmptyReport />
            ) : range === 'daily' ? (
              <DailyBreakdown report={report} />
            ) : (
              <RangeLog report={report} />
            )}
          </>
        )}
      </div>
    </section>
  );
}
