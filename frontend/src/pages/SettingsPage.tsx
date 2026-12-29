import { useMemo, useState } from 'react';
import { Check, Code2, Moon, Palette, SlidersHorizontal, Sun } from 'lucide-react';
import { THEMES, type ThemeDefinition } from '../themes';
import { useSettings } from '../context/SettingsContext';
import { Toast } from '../components/Toast';

type ThemeFilter = 'all' | 'light' | 'dark';

function ThemePreviewCard({
  theme,
  active,
  onSelect,
}: {
  theme: ThemeDefinition;
  active: boolean;
  onSelect: () => void;
}) {
  const { tokens } = theme;
  return (
    <button
      type="button"
      className={`theme-card${active ? ' active' : ''}`}
      onClick={onSelect}
      aria-pressed={active}
    >
      <div
        className="theme-preview"
        style={{
          background: tokens.bg,
          borderColor: tokens.border,
        }}
        aria-hidden="true"
      >
        <div
          className="theme-preview-header"
          style={{
            background: tokens.headerBg,
            borderBottomColor: tokens.border,
          }}
        >
          <span
            className="theme-preview-logo"
            style={{ background: tokens.brandGradient }}
          />
          <span
            className="theme-preview-pill"
            style={{ background: tokens.accentSoft, color: tokens.accent }}
          />
          <span
            className="theme-preview-dot"
            style={{ background: tokens.surfaceSubtle, borderColor: tokens.border }}
          />
        </div>

        <div className="theme-preview-body">
          <div
            className="theme-preview-tile"
            style={{ background: tokens.surface, borderColor: tokens.border }}
          >
            <div
              className="theme-preview-photo"
              style={{ background: tokens.surfaceSubtle }}
            />
            <div className="theme-preview-lines">
              <span style={{ background: tokens.text, width: '68%' }} />
              <span style={{ background: tokens.textSubtle, width: '44%' }} />
            </div>
          </div>

          <div
            className="theme-preview-tile"
            style={{ background: tokens.surface, borderColor: tokens.border }}
          >
            <div
              className="theme-preview-photo"
              style={{ background: tokens.accentSoft }}
            />
            <div className="theme-preview-lines">
              <span style={{ background: tokens.accent, width: '52%' }} />
              <span style={{ background: tokens.textMuted, width: '74%' }} />
            </div>
          </div>
        </div>
      </div>

      <div className="theme-card-info">
        <div className="theme-card-title-row">
          <span className="theme-card-name">{theme.name}</span>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
            <span className="theme-mode-badge">
              {theme.mode === 'light' ? <Sun size={11} /> : <Moon size={11} />}
              <span>{theme.mode}</span>
            </span>
            {active && (
              <span className="theme-active-check" aria-label="Active theme">
                <Check size={13} />
              </span>
            )}
          </div>
        </div>
        <p className="theme-card-desc">{theme.description}</p>
        {theme.author && (
          <span className="theme-card-author">by {theme.author}</span>
        )}
      </div>
    </button>
  );
}

export function SettingsPage() {
  const { settings, activeTheme, saving, selectTheme, updatePreferences } = useSettings();
  const [filter, setFilter] = useState<ThemeFilter>('all');
  const [toast, setToast] = useState<{ message: string; kind: 'success' | 'error' } | null>(null);

  const visibleThemes = useMemo(() => {
    if (filter === 'all') return THEMES;
    return THEMES.filter((t) => t.mode === filter);
  }, [filter]);

  const classicThemes = visibleThemes.filter((t) => (t.category ?? 'custom') === 'classic');
  const creativeThemes = visibleThemes.filter((t) => t.category === 'creative');
  const customThemes = visibleThemes.filter((t) => !t.category || t.category === 'custom');

  const handleSelectTheme = async (theme: ThemeDefinition) => {
    try {
      await selectTheme(theme.id);
      setToast({ message: `Theme saved: ${theme.name}`, kind: 'success' });
    } catch (err: unknown) {
      setToast({
        message: err instanceof Error ? err.message : 'Failed to save theme',
        kind: 'error',
      });
    }
  };

  const handleToggle = async (
    key: 'show_filenames' | 'confirm_delete' | 'reduced_motion',
    value: boolean,
    label: string,
  ) => {
    try {
      await updatePreferences({ [key]: value });
      setToast({ message: `${label} saved`, kind: 'success' });
    } catch (err: unknown) {
      setToast({
        message: err instanceof Error ? err.message : 'Failed to save setting',
        kind: 'error',
      });
    }
  };

  const handleSearchLayout = async (layout: 'grid' | 'full') => {
    try {
      await updatePreferences({ search_layout: layout });
      setToast({ message: 'Default search layout saved', kind: 'success' });
    } catch (err: unknown) {
      setToast({
        message: err instanceof Error ? err.message : 'Failed to save setting',
        kind: 'error',
      });
    }
  };

  const renderGroup = (title: string, subtitle: string, items: ThemeDefinition[]) => {
    if (items.length === 0) return null;
    return (
      <div className="theme-group">
        <div className="theme-group-header">
          <h3 className="theme-group-title">{title}</h3>
          <span className="theme-group-subtitle">{subtitle}</span>
        </div>
        <div className="theme-grid">
          {items.map((theme) => (
            <ThemePreviewCard
              key={theme.id}
              theme={theme}
              active={activeTheme.id === theme.id}
              onSelect={() => handleSelectTheme(theme)}
            />
          ))}
        </div>
      </div>
    );
  };

  return (
    <section className="settings-page">
      <div className="page-header">
        <div>
          <h1 className="page-title">Settings</h1>
          <p className="page-subtitle">
            Preferences are saved to your MemoryBox database and synced across browsers.
          </p>
        </div>
        {saving && <span className="unsaved-badge">Saving…</span>}
      </div>

      <div className="panel-card settings-section">
        <div className="settings-section-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
            <Palette size={19} style={{ color: 'var(--accent)' }} />
            <div>
              <h2 className="settings-section-title">Appearance &amp; Themes</h2>
              <p className="settings-section-desc">
                Active theme: <strong>{activeTheme.name}</strong> ({activeTheme.mode}) —{' '}
                {THEMES.length} themes installed. The header sun/moon button switches between your
                last-used light and dark themes.
              </p>
            </div>
          </div>

          <div className="scope-pills" role="group" aria-label="Filter themes">
            {(['all', 'light', 'dark'] as ThemeFilter[]).map((mode) => (
              <button
                key={mode}
                type="button"
                className={`scope-pill${filter === mode ? ' active' : ''}`}
                onClick={() => setFilter(mode)}
                style={{ textTransform: 'capitalize' }}
              >
                {mode}
              </button>
            ))}
          </div>
        </div>

        {renderGroup('Classic', 'Clean, familiar palettes for everyday browsing', classicThemes)}
        {renderGroup('Creative', 'Photography-inspired original themes', creativeThemes)}
        {renderGroup('Custom & Community', 'Themes added inside frontend/src/themes/presets/', customThemes)}
      </div>

      <div className="panel-card settings-section">
        <div className="settings-section-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
            <SlidersHorizontal size={19} style={{ color: 'var(--accent)' }} />
            <div>
              <h2 className="settings-section-title">Display &amp; Behavior</h2>
              <p className="settings-section-desc">
                Customize how galleries, search results, and delete actions behave.
              </p>
            </div>
          </div>
        </div>

        <div className="settings-rows">
          <div className="settings-row">
            <div>
              <div className="settings-row-label">Default search layout</div>
              <div className="settings-row-desc">
                Choose how full-resolution results open on the Search page.
              </div>
            </div>
            <div className="scope-pills" role="group" aria-label="Default search layout">
              <button
                type="button"
                className={`scope-pill${settings.search_layout === 'grid' ? ' active' : ''}`}
                onClick={() => handleSearchLayout('grid')}
              >
                Large Grid
              </button>
              <button
                type="button"
                className={`scope-pill${settings.search_layout === 'full' ? ' active' : ''}`}
                onClick={() => handleSearchLayout('full')}
              >
                Full Width
              </button>
            </div>
          </div>

          <label className="settings-row toggle-row">
            <div>
              <div className="settings-row-label">Show filenames on untitled photos</div>
              <div className="settings-row-desc">
                When off, untitled cards on the Recent page display &ldquo;Untitled&rdquo; instead of the raw filename.
              </div>
            </div>
            <input
              type="checkbox"
              className="toggle-input"
              checked={settings.show_filenames}
              onChange={(e) => handleToggle('show_filenames', e.target.checked, 'Filename preference')}
            />
          </label>

          <label className="settings-row toggle-row">
            <div>
              <div className="settings-row-label">Confirm before deleting</div>
              <div className="settings-row-desc">
                Show an inline confirmation prompt before permanently removing a photo.
              </div>
            </div>
            <input
              type="checkbox"
              className="toggle-input"
              checked={settings.confirm_delete}
              onChange={(e) => handleToggle('confirm_delete', e.target.checked, 'Delete confirmation')}
            />
          </label>

          <label className="settings-row toggle-row">
            <div>
              <div className="settings-row-label">Reduced motion</div>
              <div className="settings-row-desc">
                Disable card hover lifts and smooth theme transitions.
              </div>
            </div>
            <input
              type="checkbox"
              className="toggle-input"
              checked={settings.reduced_motion}
              onChange={(e) => handleToggle('reduced_motion', e.target.checked, 'Motion preference')}
            />
          </label>
        </div>
      </div>

      <div className="panel-card contribute-card">
        <div className="contribute-icon">
          <Code2 size={20} />
        </div>
        <div style={{ flex: 1 }}>
          <h2 className="settings-section-title" style={{ marginBottom: '0.25rem' }}>
            Create or fork a custom theme
          </h2>
          <p className="settings-section-desc" style={{ marginBottom: '0.65rem' }}>
            MemoryBox auto-discovers every <code>.ts</code> file placed in{' '}
            <code>frontend/src/themes/presets/</code>. Copy any preset, adjust its colors, rebuild,
            and it will appear here automatically — no backend or registry edits required.
          </p>
          <pre className="code-snippet">
            <code>{`frontend/src/themes/presets/my-theme.ts   # Drop a new preset here\nfrontend/src/themes/README.md             # Template & token guide`}</code>
          </pre>
        </div>
      </div>

      {toast && (
        <Toast message={toast.message} kind={toast.kind} onDone={() => setToast(null)} />
      )}
    </section>
  );
}
