import Brand from './Brand.jsx';

const previewSlots = [
  { label: 'Fasting', when: 'Before breakfast', value: '96', color: '#e87451' },
  { label: 'After breakfast', when: 'Morning check-in', value: '128', color: '#d39a35' },
  { label: 'After lunch', when: 'Midday check-in', value: '142', color: '#1e6b57' },
  { label: 'After dinner', when: 'Evening check-in', value: '134', color: '#6d8cae' },
];

export default function AuthLayout({ eyebrow, title, subtitle, children }) {
  return (
    <div className="auth-page">
      <aside className="auth-story">
        <div className="auth-story-top">
          <Brand tone="light" />
        </div>

        <div className="auth-story-copy">
          <p className="eyebrow">A gentler daily rhythm</p>
          <h1>Your numbers, kept close and made clear.</h1>
          <p>
            Log four simple check-ins a day and watch the patterns appear — no
            clutter, no guesswork, just a clearer view of your blood glucose.
          </p>
        </div>

        <div className="auth-preview" aria-hidden="true">
          <div className="preview-head">
            <span>Today’s check-ins</span>
            <span className="preview-badge">4 daily slots</span>
          </div>
          <div className="preview-rows">
            {previewSlots.map((slot) => (
              <div className="preview-row" key={slot.label}>
                <span
                  className="preview-dot"
                  style={{ backgroundColor: slot.color }}
                />
                <div className="preview-row-copy">
                  <strong>{slot.label}</strong>
                  <span>{slot.when}</span>
                </div>
                <div className="preview-value">
                  {slot.value}
                  <span className="preview-unit">mg/dl</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        <p className="auth-story-foot">Small check-ins. Clearer mornings.</p>
      </aside>

      <main className="auth-panel">
        <div className="auth-card">
          <p className="eyebrow auth-eyebrow">{eyebrow}</p>
          <h2>{title}</h2>
          <p className="auth-subtitle">{subtitle}</p>
          {children}
        </div>
      </main>
    </div>
  );
}
