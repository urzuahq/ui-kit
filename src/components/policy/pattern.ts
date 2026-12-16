/**
 * Suggests a rule pattern from a concrete command: the program and its
 * first sub-command stay literal, the rest becomes `*`.
 * "pnpm db:migrate --env staging" → "pnpm db:migrate *"
 */
export function commandPattern(command: string): string {
  const tokens = command.trim().split(/\s+/).filter(Boolean);
  if (tokens.length <= 1) return tokens[0] ?? '';
  const keep = tokens[1]?.startsWith('-') ? 1 : 2;
  const head = tokens.slice(0, keep).join(' ');
  return tokens.length > keep ? `${head} *` : head;
}

function escape(text: string): string {
  return text.replace(/[.+?^${}()|[\]\\]/g, '\\$&');
}

/** Glob-style match where `*` spans anything, including spaces. */
export function matchesPattern(pattern: string, command: string): boolean {
  const re = new RegExp(
    `^${pattern.trim().split('*').map(escape).join('.*')}$`
  );
  return re.test(command.trim());
}

export interface PolicyRule {
  pattern: string;
  scope: string;
  expires: string;
  [key: string]: string;
}

/** Reads every named field of a `.uk-policy` block into a rule. */
export function readPolicy(root: Element): PolicyRule {
  const rule: PolicyRule = { pattern: '', scope: 'agent', expires: 'never' };
  for (const field of root.querySelectorAll<
    HTMLInputElement | HTMLSelectElement
  >('input[name], select[name]')) {
    if (
      field instanceof HTMLInputElement &&
      (field.type === 'radio' || field.type === 'checkbox') &&
      !field.checked
    ) {
      continue;
    }
    rule[field.name] = field.value;
  }
  return rule;
}

/**
 * Sentence for the preview: what else the rule would allow among recent
 * commands, so a broad pattern is visible before it is saved.
 */
export function describeMatches(pattern: string, samples: string[]): string {
  if (!pattern.trim()) return 'Enter a pattern. An empty rule allows nothing.';
  if (pattern.trim() === '*') return 'Matches every command this agent runs.';
  const hits = samples.filter(s => matchesPattern(pattern, s));
  if (samples.length === 0) return '';
  if (hits.length === 0)
    return `Matches none of the ${samples.length} recent commands.`;
  return `Also matches ${hits.length} of ${samples.length} recent commands: ${hits.slice(0, 3).join(', ')}${hits.length > 3 ? ', …' : ''}`;
}
