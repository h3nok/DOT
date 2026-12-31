import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { HelmetProvider } from 'react-helmet-async';
import { beforeEach, expect, it, vi } from 'vitest';
import { SiteContentProvider } from '../../content/editable/SiteContentProvider';
import * as service from '../../services/SiteContentService';
import PageCopyStudio from './PageCopyStudio';
import AMM from '../../content/amm.json';

vi.mock('../../dot/useAuth', () => ({ useAuth: () => ({ isOwner: true }) }));
vi.mock('./studio/StudioShell', () => ({
  StudioShell: ({ children }: { children: React.ReactNode }) => <main>{children}</main>,
  StudioMasthead: ({ eyebrow, title, lede, actions, children }: { eyebrow: string; title: React.ReactNode; lede?: React.ReactNode; actions?: React.ReactNode; children?: React.ReactNode }) => (
    <header><p>{eyebrow}</p><h1>{title}</h1>{lede && <p>{lede}</p>}{actions}{children}</header>
  ),
}));
vi.mock('../../services/SiteContentService', () => ({ siteContentAvailable: () => true, fetchDrafts: vi.fn(), fetchPublishedContent: async () => ({}), saveBlock: vi.fn(), revertBlock: vi.fn() }));
const row: service.SiteContentDraft = { key: 'amm.model.thesisaction', draft_value: 'My private opening', published_value: 'Published opening', updated_at: '2026-10-15T10:00:00Z', published_at: null };
beforeEach(() => { vi.resetAllMocks(); vi.mocked(service.fetchDrafts).mockResolvedValue([row]); });
const open = () => render(<HelmetProvider><MemoryRouter><SiteContentProvider><PageCopyStudio /></SiteContentProvider></MemoryRouter></HelmetProvider>);

it('offers the Chapter One reading link in Opening under its own saved-content key', async () => {
  const chapter = { ...row, key: 'amm.opening.chapteroneaction', draft_value: 'A saved private invitation', published_value: AMM.heroAction };
  vi.mocked(service.fetchDrafts).mockResolvedValue([chapter]);
  vi.mocked(service.saveBlock).mockResolvedValue({ ...chapter, draft_value: 'The revised introduction', published_value: 'The revised introduction' });
  open();
  expect(screen.queryByRole('textbox', { name: 'Opening paragraph' })).toBeNull();
  const input = await screen.findByRole('textbox', { name: 'Chapter One link' });
  expect(input).toHaveValue(chapter.draft_value);
  expect(screen.getByRole('textbox', { name: 'Primary reading link' })).toHaveValue(AMM.model.thesisAction);
  expect(input.closest('details')).toHaveAttribute('open');
  expect(input.closest('details')?.querySelector('summary')).toHaveTextContent('Opening');
  fireEvent.change(input, { target: { value: 'The revised introduction' } });
  fireEvent.click(within(screen.getByRole('region', { name: 'Chapter One link' })).getByRole('button', { name: 'Publish change' }));
  await screen.findByText('Published on the page.');
  expect(service.saveBlock).toHaveBeenCalledWith(chapter.key, 'The revised introduction', { publish: true, expectedUpdatedAt: chapter.updated_at });
});

it('reopens saved drafts and separates saving from publishing with a revision check', async () => {
  vi.mocked(service.saveBlock).mockResolvedValue({ ...row, draft_value: 'Revised opening', updated_at: '2026-10-15T11:00:00Z' });
  open();
  const input = await screen.findByRole('textbox', { name: 'Primary reading link' });
  expect(input).toHaveValue('My private opening');
  const field = within(screen.getByRole('region', { name: 'Primary reading link' }));
  expect(field.getByText('Published opening')).toBeInTheDocument();
  fireEvent.change(input, { target: { value: 'Revised opening' } });
  fireEvent.click(field.getByRole('button', { name: 'Save draft' }));
  await field.findByText('Draft saved privately.');
  expect(service.saveBlock).toHaveBeenLastCalledWith(row.key, 'Revised opening', { publish: false, expectedUpdatedAt: row.updated_at });
  fireEvent.click(field.getByRole('button', { name: 'Publish change' }));
  await field.findByText('Published on the page.');
  expect(service.saveBlock).toHaveBeenLastCalledWith(row.key, 'Revised opening', { publish: true, expectedUpdatedAt: '2026-10-15T11:00:00Z' });
});

it('keeps a failed or conflicting edit in the field', async () => {
  vi.mocked(service.saveBlock).mockRejectedValue(new Error('A newer saved edit exists.'));
  open();
  const input = await screen.findByRole('textbox', { name: 'Primary reading link' });
  fireEvent.change(input, { target: { value: 'Keep this text' } });
  fireEvent.click(within(screen.getByRole('region', { name: 'Primary reading link' })).getByRole('button', { name: 'Save draft' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('A newer saved edit exists.');
  expect(input).toHaveValue('Keep this text');
});

it('does not offer default text for editing when saved drafts could not be read', async () => {
  vi.mocked(service.fetchDrafts).mockImplementation(async (_signal, strict) => { if (strict) throw new Error('Draft service offline'); return []; });
  open();
  expect(await screen.findByRole('alert')).toHaveTextContent('Draft service offline');
  expect(screen.queryByRole('textbox')).toBeNull();
  expect(service.saveBlock).not.toHaveBeenCalled();
});

it('lets a human editor search and publish edits to home diagnosis sentences and batch-publish drafts', async () => {
  const convictionDraft: service.SiteContentDraft = {
    key: 'amm.home.thesis.worth',
    draft_value: 'Every person arrives with dignity before any market measures them.',
    published_value: null,
    updated_at: '2026-12-12T10:00:00Z',
    published_at: null,
  };
  vi.mocked(service.fetchDrafts).mockResolvedValue([row, convictionDraft]);
  vi.mocked(service.saveBlock).mockImplementation(async (key, value) => ({
    key,
    draft_value: value,
    published_value: value,
    updated_at: '2026-12-12T10:05:00Z',
    published_at: '2026-12-12T10:05:00Z',
  }));
  open();
  const search = await screen.findByRole('searchbox', { name: 'Find words on AMM' });
  fireEvent.change(search, { target: { value: 'Conviction' } });
  const convictionInput = await screen.findByRole('textbox', { name: 'Conviction (above the articles)' });
  expect(convictionInput).toHaveValue(convictionDraft.draft_value);

  fireEvent.click(screen.getByRole('button', { name: /Publish all drafts \(2\)/ }));
  await screen.findByText('Published 2 saved drafts on the live page.');
  expect(service.saveBlock).toHaveBeenCalledWith('amm.home.thesis.worth', convictionDraft.draft_value, { publish: true, expectedUpdatedAt: convictionDraft.updated_at });
});
