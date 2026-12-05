import { createHash } from 'node:crypto';
import type { BriefSnapshot, GitHubComment } from './types';

export const BRIEF_MARKER = '<!-- contribution-brief:v1 -->';
export const BRIEF_HEADING = '## Implementation brief';
export const REQUIRED_BRIEF_SECTIONS = [
  'Problem',
  'Desired behaviour',
  'Scope',
  'Out of scope',
  'Acceptance criteria',
  'Tests and docs',
  'Risks and unknowns',
  'Evidence',
] as const;

export interface BriefInput {
  issueNumber: number;
  problem: string;
  desiredBehaviour: string;
  scope: string;
  outOfScope: string;
  acceptanceCriteria: string[];
  testsAndDocs: string;
  risksAndUnknowns: string;
  evidence: string;
}

export function normalizeBriefText(text: string): string {
  return text.replace(/\r\n/g, '\n').trim();
}

export function hashBrief(text: string): string {
  return createHash('sha256')
    .update(normalizeBriefText(text), 'utf8')
    .digest('hex');
}

export function createBriefMarkdown(input: BriefInput): string {
  const criteria = input.acceptanceCriteria
    .map((criterion) => criterion.trim())
    .filter(Boolean)
    .map((criterion) =>
      criterion.startsWith('- [') ? criterion : `- [ ] ${criterion}`,
    )
    .join('\n');

  return [
    BRIEF_MARKER,
    BRIEF_HEADING,
    '',
    `**Issue:** #${input.issueNumber}`,
    '',
    '### Problem',
    input.problem.trim(),
    '',
    '### Desired behaviour',
    input.desiredBehaviour.trim(),
    '',
    '### Scope',
    input.scope.trim(),
    '',
    '### Out of scope',
    input.outOfScope.trim(),
    '',
    '### Acceptance criteria',
    criteria || '- [ ] ',
    '',
    '### Tests and docs',
    input.testsAndDocs.trim(),
    '',
    '### Risks and unknowns',
    input.risksAndUnknowns.trim(),
    '',
    '### Evidence',
    input.evidence.trim(),
    '',
  ].join('\n');
}

export function sectionText(body: string, heading: string): string {
  const marker = `### ${heading}`;
  const start = body.indexOf(marker);
  if (start === -1) return '';
  const contentStart = start + marker.length;
  const next = body.indexOf('\n### ', contentStart);
  const end = next === -1 ? body.length : next;
  return body.slice(contentStart, end).trim();
}

export function validateBriefMarkdown(body: string): string[] {
  const errors: string[] = [];
  if (!body.includes(BRIEF_MARKER)) {
    errors.push(`Missing ${BRIEF_MARKER}`);
  }
  if (!body.includes(BRIEF_HEADING)) {
    errors.push(`Missing heading "${BRIEF_HEADING}"`);
  }
  for (const heading of REQUIRED_BRIEF_SECTIONS) {
    if (!sectionText(body, heading)) {
      errors.push(`Missing content for "### ${heading}"`);
    }
  }
  const criteria = sectionText(body, 'Acceptance criteria');
  if (
    criteria &&
    !criteria
      .split('\n')
      .some((line) => /^-\s+\[[ xX]\]\s+\S/.test(line.trim()))
  ) {
    errors.push('Acceptance criteria must contain at least one checklist item');
  }
  if (/\bTBD\b/i.test(body)) {
    errors.push('Replace TBD with an explicit unknown or decision needed');
  }
  return errors;
}

export function isBriefComment(comment: Pick<GitHubComment, 'body'>): boolean {
  return comment.body.includes(BRIEF_MARKER);
}

export function briefSnapshotFromComment(
  issueNumber: number,
  comment: GitHubComment,
): BriefSnapshot {
  return {
    issueNumber,
    commentId: comment.id,
    authorLogin: comment.user.login,
    body: comment.body,
    sha256: hashBrief(comment.body),
    createdAt: comment.created_at,
    updatedAt: comment.updated_at,
  };
}
