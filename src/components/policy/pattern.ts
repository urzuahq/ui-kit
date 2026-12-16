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

const KIND_LABEL: Record<string, string> = {
  command: 'Command',
  merge: 'PR merge',
  deploy: 'Deploy',
  status: 'Status change',
};

/** Visible name for an approval kind: "merge" → "PR merge"; unknown kinds are shown as written. */
export function kindLabel(kind: string): string {
  const key = kind.trim().toLowerCase();
  return KIND_LABEL[key] ?? (kind.trim().replace(/[-_]+/g, ' ') || 'Command');
}

/**
 * Suggests a rule pattern from a non-command target. A trailing number or id
 * after `#` or `/` becomes `*`: "acme/api#142" → "acme/api#*". A plain word
 * stays literal so the rule covers exactly that target.
 */
export function subjectPattern(subject: string): string {
  const text = subject.trim();
  const hash = text.lastIndexOf('#');
  if (hash > 0 && hash < text.length - 1) return `${text.slice(0, hash + 1)}*`;
  if (/\s/.test(text)) return commandPattern(text);
  const slash = text.lastIndexOf('/');
  if (slash > 0 && slash < text.length - 1)
    return `${text.slice(0, slash + 1)}*`;
  return text;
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
export function describeMatches(
  pattern: string,
  samples: string[],
  noun = 'command'
): string {
  if (!pattern.trim()) return 'Enter a pattern. An empty rule allows nothing.';
  if (pattern.trim() === '*')
    return `Matches every ${noun} this agent ${noun === 'command' ? 'runs' : 'makes'}.`;
  const hits = samples.filter(s => matchesPattern(pattern, s));
  if (samples.length === 0) return '';
  if (hits.length === 0)
    return `Matches none of the ${samples.length} recent ${noun}s.`;
  return `Also matches ${hits.length} of ${samples.length} recent ${noun}s: ${hits.slice(0, 3).join(', ')}${hits.length > 3 ? ', …' : ''}`;
}
