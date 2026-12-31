import { it } from 'vitest';
import { longRun } from './helpers';

it('plays 8 straight years as underdog', () => longRun(2, 'underdog'), 120000);
