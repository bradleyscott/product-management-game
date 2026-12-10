import { describe, expect, it } from 'vitest';
import {
  createBriefMarkdown,
  hashBrief,
  normalizeBriefText,
  validateBriefMarkdown,
} from '../../scripts/contribution/brief';
import { briefBody } from './helpers';

describe('contribution brief', () => {
  it('normalizes line endings before hashing', () => {
    expect(normalizeBriefText('a\r\nb\r\n')).toBe('a\nb');
    expect(hashBrief('a\r\nb')).toBe(hashBrief('a\nb'));
  });

  it('creates a valid implementation brief', () => {
    const body = briefBody();
    expect(validateBriefMarkdown(body)).toEqual([]);
    expect(body).toContain('## Implementation brief');
    expect(body).toContain('- [ ] At 390x844');
  });

  it('rejects a brief without required sections', () => {
    const body = createBriefMarkdown({
      issueNumber: 1,
      problem: 'Only a problem',
      desiredBehaviour: '',
      scope: '',
      outOfScope: '',
      acceptanceCriteria: [],
      testsAndDocs: '',
      risksAndUnknowns: '',
      evidence: '',
    });
    const errors = validateBriefMarkdown(body);
    expect(errors).toContain('Missing content for "### Desired behaviour"');
    expect(errors).toContain(
      'Acceptance criteria must contain at least one checklist item',
    );
  });

  it('rejects unresolved TBD markers', () => {
    const body = briefBody().replace(
      'No known unknowns.',
      'TBD: decide whether to change the desktop layout.',
    );
    expect(validateBriefMarkdown(body)).toContain(
      'Replace TBD with an explicit unknown or decision needed',
    );
  });

  it('requires the brief marker at the start and rejects approval records', () => {
    const prefixed = `Not a brief\n${briefBody()}`;
    expect(validateBriefMarkdown(prefixed)).toContain(
      'Brief must start with <!-- contribution-brief:v1 -->',
    );
    const withApproval = `${briefBody()}\n<!-- contribution-approval:v1 -->\n`;
    expect(validateBriefMarkdown(withApproval)).toContain(
      'Brief must not contain an approval record',
    );
  });

  it('requires a checklist item for acceptance criteria', () => {
    const body = briefBody().replace(
      '- [ ] At 390x844 the confirm action is reachable without horizontal scrolling.\n- [ ] Existing keyboard flow is unchanged.',
      '- The action should work.',
    );
    expect(validateBriefMarkdown(body)).toContain(
      'Acceptance criteria must contain at least one checklist item',
    );
  });
});
