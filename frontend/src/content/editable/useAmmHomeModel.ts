import { useMemo } from 'react';
import { AMM_MODEL } from '../ammModel';
import { resolveAmmHomeModel } from './ammCopy.js';
import { useSiteContent } from './SiteContentProvider';

/** Resolved AMM home passages: defaults to amm-model.json, updated live by Studio edits. */
export function useAmmHomeModel() {
  const { resolve } = useSiteContent();
  return useMemo(() => resolveAmmHomeModel(AMM_MODEL.home, resolve), [resolve]);
}
