import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { ArrowRight, Check, ExternalLink, RotateCcw, Save } from 'lucide-react';
import AMM from '../../content/amm.json';
import { AMM_MODEL, splitTerm } from '../../content/ammModel';
import {
  AMM_GROUP_META,
  ammCopyFields,
  type AmmGroupBucket,
  type CopyField,
} from '../../content/editable/ammCopy.js';
import { useSiteContent } from '../../content/editable/SiteContentProvider';
import { fetchDrafts, type SiteContentDraft } from '../../services/SiteContentService';
import { AmmButton, AmmTextField } from '../amm/AmmControls';
import { FeaturedWritingStudioCard } from './pages/FeaturedWritingStudioCard';
import { StudioPagesSwitcher } from './studio/StudioPagesSwitcher';
import { StudioMasthead, StudioShell } from './studio/StudioShell';
import { TextLink } from '../../shared/design-system/Editorial';
import '../../attention-os/forms/forms.css';
import './page-copy-studio.css';

const fields = ammCopyFields(AMM, AMM_MODEL.home);
const allGroups = [...new Set(fields.map(field => field.group))];

type FilterId = 'all' | AmmGroupBucket | 'drafts';

const FILTERS: ReadonlyArray<{ id: FilterId; label: string }> = [
  { id: 'all', label: 'All sections' },
  { id: 'home', label: 'Home page' },
  { id: 'figures', label: 'Figures' },
  { id: 'inquiry', label: 'Inquiry' },
  { id: 'archive', label: 'Book & archive' },
  { id: 'shared', label: 'Shared & footer' },
  { id: 'drafts', label: 'Drafts' },
];

function groupBucket(group: string): AmmGroupBucket {
  if (group.startsWith('Archive · ')) return 'archive';
  return AMM_GROUP_META[group]?.bucket ?? 'shared';
}

function groupLiveHref(group: string): string {
  if (group.startsWith('Archive · ')) return '/amm/editions';
  return AMM_GROUP_META[group]?.href ?? '/amm';
}

function isUnpublishedDraft(row?: SiteContentDraft): boolean {
  if (!row || row.draft_value === null) return false;
  return row.draft_value.trim() !== (row.published_value ?? '').trim();
}

/** AMM page copy studio: draft privately, preview inline, publish deliberately (ADR-0021). */
export default function PageCopyStudio() {
  const { save } = useSiteContent();
  const [search, setSearch] = useSearchParams();
  const requestedSection = search.get('section');
  const initialGroup = requestedSection && allGroups.includes(requestedSection) ? requestedSection : allGroups[0];

  const [rows, setRows] = useState<SiteContentDraft[] | null>(null);
  const [error, setError] = useState('');
  const [batchNotice, setBatchNotice] = useState('');
  const [batchBusy, setBatchBusy] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [filter, setFilter] = useState<FilterId>('all');
  const [query, setQuery] = useState('');
  const [dirtyKeys, setDirtyKeys] = useState<Set<string>>(new Set());
  // Monotonic: once a section is opened, keep its fields mounted so collapsing
  // and reopening a group never discards unsaved typing.
  const [mountedGroups, setMountedGroups] = useState<Set<string>>(() => new Set([initialGroup]));

  const rowMap = useMemo(
    () => new Map((rows ?? []).map(row => [row.key, row])),
    [rows],
  );

  const upsertRow = useCallback((next: SiteContentDraft | null, removedKey?: string) => {
    setRows(current => {
      if (!current) return current;
      if (removedKey) return current.filter(item => item.key !== removedKey);
      if (!next) return current;
      const exists = current.some(item => item.key === next.key);
      return exists
        ? current.map(item => (item.key === next.key ? next : item))
        : [...current, next];
    });
  }, []);

  const markDirty = useCallback((key: string, dirty: boolean) => {
    setDirtyKeys(current => {
      if (current.has(key) === dirty) return current;
      const next = new Set(current);
      if (dirty) next.add(key); else next.delete(key);
      return next;
    });
  }, []);

  useEffect(() => {
    if (!requestedSection || !allGroups.includes(requestedSection)) return;
    setMountedGroups(current => (current.has(requestedSection) ? current : new Set([...current, requestedSection])));
    const target = document.querySelector<HTMLElement>(`[data-amm-group="${CSS.escape(requestedSection)}"]`);
    if (target instanceof HTMLDetailsElement) target.open = true;
    target?.scrollIntoView({ block: 'start', behavior: 'auto' });
  }, [requestedSection, rows]);

  useEffect(() => {
    if (!dirtyKeys.size) return;
    const protect = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ''; };
    const protectLink = (event: MouseEvent) => {
      const link = (event.target as Element).closest?.('a[href]');
      if (!link || link.getAttribute('href')?.startsWith('#') || link.getAttribute('target') === '_blank' || event.ctrlKey || event.metaKey || event.shiftKey) return;
      if (!window.confirm('Leave with unsaved page changes? Save each changed field as a draft to keep it.')) { event.preventDefault(); event.stopPropagation(); }
    };
    window.addEventListener('beforeunload', protect);
    document.addEventListener('click', protectLink, true);
    return () => { window.removeEventListener('beforeunload', protect); document.removeEventListener('click', protectLink, true); };
  }, [dirtyKeys.size]);

  useEffect(() => {
    const abort = new AbortController();
    setError('');
    void fetchDrafts(abort.signal, true).then(value => {
      if (!abort.signal.aborted) setRows(value);
    }).catch(reason => {
      if (!abort.signal.aborted) setError(reason instanceof Error ? reason.message : 'Could not load your saved edits.');
    });
    return () => abort.abort();
  }, [attempt]);

  const draftRows = useMemo(
    () => (rows ?? []).filter(row => fields.some(field => field.key === row.key) && isUnpublishedDraft(row)),
    [rows],
  );
  const overrideCount = useMemo(
    () => (rows ?? []).filter(row => fields.some(field => field.key === row.key && row.published_value && row.published_value.trim() !== field.text.trim())).length,
    [rows],
  );

  const needle = query.trim().toLowerCase();
  const fieldMatches = useCallback((field: CopyField) => {
    const row = rowMap.get(field.key);
    if (filter === 'drafts' && !isUnpublishedDraft(row) && !dirtyKeys.has(field.key)) return false;
    if (filter !== 'all' && filter !== 'drafts' && groupBucket(field.group) !== filter) return false;
    if (!needle) return true;
    const haystack = [field.group, field.label, field.text, field.hint ?? '', row?.draft_value ?? '', row?.published_value ?? ''].join(' ').toLowerCase();
    return haystack.includes(needle);
  }, [dirtyKeys, filter, needle, rowMap]);

  const visibleGroups = useMemo(
    () => allGroups.filter(group => fields.some(field => field.group === group && fieldMatches(field))),
    [fieldMatches],
  );

  async function publishAllDrafts() {
    if (!draftRows.length || batchBusy) return;
    setBatchBusy(true);
    setBatchNotice('');
    let publishedCount = 0;
    try {
      for (const row of draftRows) {
        if (!row.draft_value?.trim()) continue;
        const result = await save(row.key, row.draft_value, { publish: true, expectedUpdatedAt: row.updated_at });
        if (result) upsertRow(result);
        publishedCount += 1;
      }
      setBatchNotice(publishedCount === 1 ? 'Published 1 saved draft on the live page.' : `Published ${publishedCount} saved drafts on the live page.`);
    } catch (reason) {
      setBatchNotice(reason instanceof Error ? reason.message : 'Could not publish every draft. Remaining drafts are preserved.');
    } finally {
      setBatchBusy(false);
    }
  }

  const chooseFilter = (next: FilterId) => {
    setFilter(next);
    if (requestedSection) {
      const params = new URLSearchParams(search);
      params.delete('section');
      setSearch(params, { replace: true });
    }
    if (next === 'home') {
      setMountedGroups(current => new Set([...current, 'Opening', 'Home · The thesis', 'Home · The model', 'Home · What AMM proposes', 'Home · The book']));
    } else if (next === 'drafts') {
      setMountedGroups(new Set(allGroups));
    }
  };

  return (
    <StudioShell publication="amm">
      <div className="page-copy-studio">
        <Helmet><title>Edit AMM’s pages</title><meta name="robots" content="noindex, nofollow" /></Helmet>
        <StudioPagesSwitcher active="amm" />
        <StudioMasthead
          eyebrow="Pages · American Millennial Manifesto"
          title="AMM’s pages."
          lede="Maintain every headline, thesis article, diagnosis passage, and caption on the AMM home page and companion pages. Save private drafts, preview headings, and publish deliberately."
          actions={<AmmButton variant="secondary" to="/studio/pages/dot" label="DOT’s pages" endIcon={<ArrowRight />} />}
        >
          <p className="page-copy-hint">
            Published wording appears on the website immediately. Passages drawn from the working book stay linked to their source chapters and can always be restored to their original wording.
          </p>
          <p className="studio-masthead-links">
            <TextLink to="/amm">View the page</TextLink>
            <TextLink to="/amm/editions">View editions and signup</TextLink>
            <TextLink to="/amm/figures">View the figures</TextLink>
          </p>
        </StudioMasthead>

        <nav className="page-copy-tabs" aria-label="AMM page sections">
          {FILTERS.map(item => (
            <button
              key={item.id}
              type="button"
              aria-current={filter === item.id ? 'page' : undefined}
              onClick={() => chooseFilter(item.id)}
            >
              {item.label}
              {item.id === 'drafts' && draftRows.length > 0 && (
                <span className="page-copy-tab-count">{draftRows.length}</span>
              )}
            </button>
          ))}
        </nav>

        <div className="page-copy-toolbar">
          <div className="intent-field page-copy-search">
            <label htmlFor="amm-page-find">Find words on AMM</label>
            <input
              id="amm-page-find"
              type="search"
              placeholder="Search any heading, article, or sentence…"
              value={query}
              onChange={event => setQuery(event.target.value)}
            />
          </div>
          {rows !== null && (
            <div className="page-copy-summary">
              <span className="page-copy-summary-stat">
                {draftRows.length === 0 ? 'No unpublished drafts' : draftRows.length === 1 ? '1 unpublished draft' : `${draftRows.length} unpublished drafts`}
                {overrideCount > 0 && ` · ${overrideCount} live ${overrideCount === 1 ? 'override' : 'overrides'}`}
              </span>
              {draftRows.length > 0 && (
                <AmmButton
                  variant="primary"
                  label={batchBusy ? 'Publishing drafts…' : `Publish all drafts (${draftRows.length})`}
                  icon={<Check />}
                  disabled={batchBusy}
                  onClick={() => void publishAllDrafts()}
                />
              )}
            </div>
          )}
        </div>

        {batchNotice && <p role="status" className="page-copy-batch-notice">{batchNotice}</p>}

        {error ? (
          <p role="alert" className="page-copy-error">{error} <AmmButton onClick={() => setAttempt(value => value + 1)} label="Try again" /></p>
        ) : rows === null ? (
          <p role="status" className="page-copy-hint">Opening your saved page copy…</p>
        ) : visibleGroups.length === 0 ? (
          <p className="page-copy-hint">
            {filter === 'drafts'
              ? 'No unpublished drafts right now. Every saved change is live.'
              : `No AMM fields match “${query}”.`}
          </p>
        ) : (
          <>
            {(filter === 'all' || filter === 'home') && !needle && (
              <FeaturedWritingStudioCard surface="amm" />
            )}
            <div className="page-copy-sections">
            {visibleGroups.map(group => {
              const groupFields = fields.filter(field => field.group === group && fieldMatches(field));
              const forceOpen = Boolean(needle) || filter === 'drafts' || filter === 'home';
              const isMounted = forceOpen || mountedGroups.has(group);
              const groupDrafts = groupFields.filter(field => isUnpublishedDraft(rowMap.get(field.key))).length;
              return (
                <details
                  key={group}
                  data-amm-group={group}
                  open={forceOpen ? true : group === initialGroup ? true : undefined}
                  onToggle={event => {
                    if (event.currentTarget.open) {
                      setMountedGroups(current => (current.has(group) ? current : new Set([...current, group])));
                    }
                  }}
                >
                  <summary>{group}</summary>
                  {isMounted && (
                    <div className="page-copy-group-body">
                      <div className="page-copy-group-bar">
                        <span>
                          {groupFields.length} {groupFields.length === 1 ? 'field' : 'fields'}
                          {groupDrafts > 0 && ` · ${groupDrafts} ${groupDrafts === 1 ? 'private draft' : 'private drafts'}`}
                        </span>
                        <Link to={groupLiveHref(group)} target="_blank" rel="noreferrer">
                          <span>View live section</span>
                          <ExternalLink aria-hidden="true" />
                        </Link>
                      </div>
                      {groupFields.map(field => (
                        <CopyEditor
                          key={field.key}
                          field={field}
                          row={rowMap.get(field.key)}
                          onDirty={markDirty}
                          onRowChange={upsertRow}
                        />
                      ))}
                    </div>
                  )}
                </details>
              );
            })}
            </div>
          </>
        )}
      </div>
    </StudioShell>
  );
}

function CopyEditor({
  field,
  row,
  onDirty,
  onRowChange,
}: {
  field: CopyField;
  row?: SiteContentDraft;
  onDirty: (key: string, dirty: boolean) => void;
  onRowChange: (next: SiteContentDraft | null, removedKey?: string) => void;
}) {
  const { save, revert } = useSiteContent();
  const [value, setValue] = useState(row?.draft_value ?? row?.published_value ?? field.text);
  const [saved, setSaved] = useState(value);
  const [live, setLive] = useState(row?.published_value ?? field.text);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [updatedAt, setUpdatedAt] = useState(row?.updated_at ?? null);
  const [confirmRestore, setConfirmRestore] = useState(false);

  // Sync if a batch publish updated this row from outside.
  useEffect(() => {
    if (!row || row.updated_at === updatedAt) return;
    const nextLive = row.published_value ?? field.text;
    setLive(nextLive);
    setUpdatedAt(row.updated_at);
    if (row.draft_value === row.published_value && row.draft_value !== null) {
      setSaved(row.draft_value);
      setValue(row.draft_value);
    }
  }, [field.text, row, updatedAt]);

  const dirty = value !== saved;
  const unpublished = value.trim() !== live.trim();
  const changed = Boolean(row) && (saved.trim() !== field.text.trim() || live.trim() !== field.text.trim());
  const showTermPreview = field.label.includes('(term: what it means)') && value.includes(': ');
  const termPreview = showTermPreview ? splitTerm(value) : null;

  useEffect(() => {
    onDirty(field.key, dirty);
    return () => onDirty(field.key, false);
  }, [dirty, field.key, onDirty]);

  async function commit(publish: boolean) {
    setBusy(true); setError(''); setNotice('');
    try {
      const result = await save(field.key, value, { publish, expectedUpdatedAt: updatedAt });
      const text = value.trim();
      if (result) {
        setUpdatedAt(result.updated_at);
        onRowChange(result);
      }
      setSaved(text); setValue(text);
      if (publish) setLive(text);
      setNotice(publish ? 'Published on the page.' : 'Draft saved privately.');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not save. Your changes remain here.');
    } finally {
      setBusy(false);
    }
  }

  async function restore() {
    setBusy(true); setError(''); setNotice('');
    try {
      await revert(field.key);
      setValue(field.text); setSaved(field.text); setLive(field.text); setUpdatedAt(null); setConfirmRestore(false);
      onRowChange(null, field.key);
      setNotice('Original wording restored on the page.');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not restore. Nothing was changed.');
    } finally {
      setBusy(false);
    }
  }

  const stateKind = dirty ? 'unsaved' : unpublished ? 'draft' : 'live';
  const stateLabel = dirty ? 'Unsaved changes' : unpublished ? 'Private draft' : 'Published wording';

  return (
    <section
      className="page-copy-field"
      aria-label={field.label}
      onKeyDown={event => {
        if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
          event.preventDefault();
          if (!busy && dirty && value.trim()) void commit(false);
        }
      }}
    >
      <AmmTextField
        label={field.label}
        id={field.key}
        value={value}
        rows={Math.min(8, Math.max(2, Math.ceil(value.length / 70)))}
        maxLength={4000}
        disabled={busy}
        onChange={event => { setValue(event.target.value); setNotice(''); }}
      />
      {field.hint && <p className="page-copy-field-hint">{field.hint}</p>}
      {termPreview && (
        <div className="page-copy-term-preview" aria-label="Heading preview">
          <span className="page-copy-term-preview__term">{termPreview.term}</span>
          {termPreview.cue && <span className="page-copy-term-preview__cue">{termPreview.cue}</span>}
        </div>
      )}
      <div className="page-copy-actions">
        <AmmButton label="Save draft" disabled={busy || !dirty || !value.trim()} onClick={() => void commit(false)} icon={<Save />} />
        <AmmButton label="Publish change" variant="primary" disabled={busy || !unpublished || !value.trim()} onClick={() => void commit(true)} icon={<Check />} />
        <span className="page-copy-state" data-state={stateKind}>{stateLabel}</span>
        {field.source === 'model' && changed && (
          <span className="page-copy-source-tag">Edited from book default</span>
        )}
        {changed && !confirmRestore && (
          <AmmButton label="Restore original wording" variant="quiet" disabled={busy} onClick={() => setConfirmRestore(true)} icon={<RotateCcw />} />
        )}
      </div>
      {confirmRestore && (
        <div className="page-copy-restore" role="group" aria-label="Restore original wording">
          <p>Put the original wording back on the page? It reads: “{field.text}”</p>
          <div className="page-copy-actions">
            <AmmButton label="Restore it" variant="primary" disabled={busy} onClick={() => void restore()} />
            <AmmButton label="Keep mine" disabled={busy} onClick={() => setConfirmRestore(false)} />
          </div>
        </div>
      )}
      {unpublished && (
        <details className="page-copy-current">
          <summary>Currently published</summary>
          <p>{live}</p>
        </details>
      )}
      <p role="status" className="page-copy-status">{notice}</p>
      {error && <p role="alert" className="page-copy-error">{error}</p>}
    </section>
  );
}
