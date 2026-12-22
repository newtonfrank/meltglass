import type { GuideSlug } from '../routes.js';
import { guideSections } from './guides.js';
import { referenceSections } from './reference.js';
import type { DocSection } from './types.js';

export const sectionsOf: Record<GuideSlug, readonly DocSection[]> = { ...guideSections, ...referenceSections };
