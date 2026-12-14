import type AMM from '../amm.json';
import type MODEL from '../amm-model.json';

export type AmmHomeModel = typeof MODEL.home;
export type AmmGroupBucket = 'home' | 'figures' | 'inquiry' | 'archive' | 'shared';

export interface CopyField {
  group: string;
  path: string;
  label: string;
  key: string;
  text: string;
  source: 'copy' | 'model';
  hint?: string;
}

export interface AmmGroupMeta {
  bucket: AmmGroupBucket;
  href: string;
  sectionId: string;
}

export const AMM_GROUP_META: Readonly<Record<string, AmmGroupMeta>>;
export function ammCopyFields(content: typeof AMM, homeModel?: AmmHomeModel): CopyField[];
export function resolveAmmCopy(content: typeof AMM, resolve: (key: string, text: string) => string): typeof AMM;
export function resolveAmmHomeModel(homeModel: AmmHomeModel, resolve: (key: string, text: string) => string): AmmHomeModel;
