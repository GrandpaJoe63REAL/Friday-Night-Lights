import { it } from 'vitest';
import { longRun } from './helpers';

it('plays 8 straight years as powerhouse', () => longRun(3, 'powerhouse'), 120000);
