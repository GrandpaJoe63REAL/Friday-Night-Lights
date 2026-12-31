import { it } from 'vitest';
import { longRun } from './helpers';

it('plays 8 straight years as standard', () => longRun(1, 'standard'), 120000);
