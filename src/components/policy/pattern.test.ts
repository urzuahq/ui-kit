import { describe, expect, it } from 'vitest';

import {
  commandPattern,
  describeMatches,
  kindLabel,
  matchesPattern,
  readPolicy,
  subjectPattern,
} from './pattern';

describe('commandPattern', () => {
  it('keeps the program and sub-command', () => {
    expect(commandPattern('pnpm db:migrate --env staging')).toBe(
      'pnpm db:migrate *'
    );
    expect(commandPattern('git push')).toBe('git push');
    expect(commandPattern('ls')).toBe('ls');
    expect(commandPattern('rm -rf build')).toBe('rm *');
    expect(commandPattern('  ')).toBe('');
  });
});

describe('matchesPattern', () => {
  it('treats * as anything and the rest literally', () => {
    expect(matchesPattern('pnpm test *', 'pnpm test api --watch')).toBe(true);
    expect(matchesPattern('pnpm test *', 'pnpm testx')).toBe(false);
    expect(matchesPattern('a.b', 'axb')).toBe(false);
    expect(matchesPattern('*', 'anything')).toBe(true);
  });
});

describe('describeMatches', () => {
  const samples = [
    'pnpm db:migrate --env prod',
    'pnpm test',
    'pnpm db:migrate --env dev',
  ];
  it('names what else the rule allows', () => {
    expect(describeMatches('pnpm db:migrate *', samples)).toBe(
      'Also matches 2 of 3 recent commands: pnpm db:migrate --env prod, pnpm db:migrate --env dev'
    );
    expect(describeMatches('cargo *', samples)).toBe(
      'Matches none of the 3 recent commands.'
    );
    expect(describeMatches('*', samples)).toBe(
      'Matches every command this agent runs.'
    );
    expect(describeMatches('', samples)).toMatch(/empty rule/);
  });
});

describe('readPolicy', () => {
  it('reads named fields, skipping unchecked radios', () => {
    const root = document.createElement('fieldset');
    root.innerHTML = `
      <input name="pattern" value="git push *">
      <select name="scope"><option value="agent">a</option><option value="project" selected>p</option></select>
      <input type="radio" name="expires" value="never">
      <input type="radio" name="expires" value="24h" checked>`;
    expect(readPolicy(root)).toEqual({
      pattern: 'git push *',
      scope: 'project',
      expires: '24h',
    });
  });
});

describe('subjectPattern and kindLabel', () => {
  it('wildcards the trailing id of a target', () => {
    expect(subjectPattern('acme/api#142')).toBe('acme/api#*');
    expect(subjectPattern('acme/api/prod')).toBe('acme/api/*');
    expect(subjectPattern('production')).toBe('production');
    expect(subjectPattern('deploy api production')).toBe('deploy api *');
  });

  it('names kinds', () => {
    expect(kindLabel('merge')).toBe('PR merge');
    expect(kindLabel('record-status')).toBe('record status');
    expect(kindLabel('')).toBe('Command');
  });

  it('words the preview for another kind', () => {
    expect(describeMatches('acme/*', ['acme/a', 'x/b'], 'request')).toBe(
      'Also matches 1 of 2 recent requests: acme/a'
    );
    expect(describeMatches('*', [], 'request')).toBe(
      'Matches every request this agent makes.'
    );
  });
});
