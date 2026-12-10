import { describe, expect, it } from 'vitest';
import {
  ApprovalError,
  formatApprovalRecord,
  parseApprovalCommand,
  parseApprovalRecord,
  verifyApproval,
  type VerifyApprovalInput,
} from '../../scripts/contribution/approval';
import { hashBrief } from '../../scripts/contribution/brief';
import { approvalRecord, briefBody, comment } from './helpers';

function validInput(): VerifyApprovalInput {
  const brief = comment(10, briefBody(), 'github-actions[bot]', 'Bot');
  const approval = comment(
    20,
    '/approve https://github.com/o/r/issues/1#issuecomment-10',
    'maintainer',
    'User',
    { created_at: '2026-01-01T00:01:00Z', updated_at: '2026-01-01T00:01:00Z' },
  );
  return {
    repository: 'o/r',
    issueNumber: 1,
    issueState: 'open' as const,
    approvalComment: approval,
    briefComment: brief,
    permission: 'write',
    maintainers: ['maintainer'],
    trustedBots: ['github-actions[bot]'],
    baseSha: 'base-sha',
  };
}

describe('approval snapshot', () => {
  it('parses URL and short ID forms and accepts a bare command', () => {
    expect(
      parseApprovalCommand(
        '/approve https://github.com/o/r/issues/1#issuecomment-42',
      ).target,
    ).toEqual({ commentId: 42, repository: 'o/r', issueNumber: 1 });
    expect(
      parseApprovalCommand('/approve #issuecomment-42').target?.commentId,
    ).toBe(42);
    expect(parseApprovalCommand('/approve 42').target?.commentId).toBe(42);
    expect(parseApprovalCommand('/approve').target).toBeUndefined();
    expect(() => parseApprovalCommand('/approve 1 2')).toThrow(ApprovalError);
  });

  it('accepts a bare approval bound to the resolved brief', () => {
    const input = validInput();
    input.approvalComment.body = '/approve';
    const record = verifyApproval(input);
    expect(record.briefCommentId).toBe(10);
    expect(record.briefSha256).toBe(hashBrief(briefBody()));
  });

  it('accepts a maintainer approval of an unchanged brief', () => {
    const record = verifyApproval(validInput());
    expect(record.issueNumber).toBe(1);
    expect(record.briefCommentId).toBe(10);
    expect(record.briefSha256).toBe(hashBrief(briefBody()));
    expect(record.approvedBy).toBe('maintainer');
    expect(record.approvalCommentId).toBe(20);
  });

  it('rejects a non-maintainer approval', () => {
    const input = validInput();
    input.permission = 'read';
    input.approvalComment.user.login = 'not-a-maintainer';
    expect(() => verifyApproval(input)).toThrow(/not a repository maintainer/);
  });

  it('rejects a bot approval', () => {
    const input = validInput();
    input.approvalComment.user = { login: 'github-actions[bot]', type: 'Bot' };
    expect(() => verifyApproval(input)).toThrow(/Bots cannot approve/);
  });

  it('rejects a brief edited after creation', () => {
    const input = validInput();
    input.briefComment.updated_at = '2026-01-01T00:02:00Z';
    expect(() => verifyApproval(input)).toThrow(/edited after it was created/);
  });

  it('rejects a brief created after approval', () => {
    const input = validInput();
    input.briefComment.created_at = '2026-01-01T00:02:00Z';
    input.briefComment.updated_at = '2026-01-01T00:02:00Z';
    expect(() => verifyApproval(input)).toThrow(/created or modified after/);
  });

  it('rejects a brief from an untrusted author', () => {
    const input = validInput();
    input.briefComment.user = { login: 'random-user', type: 'User' };
    expect(() => verifyApproval(input)).toThrow(/not a trusted bot/);
  });

  it('rejects an approval for a different issue or repository', () => {
    const input = validInput();
    input.approvalComment.body =
      '/approve https://github.com/o/r/issues/2#issuecomment-10';
    expect(() => verifyApproval(input)).toThrow(/not #1/);

    const repoInput = validInput();
    repoInput.approvalComment.body =
      '/approve https://github.com/o/other/issues/1#issuecomment-10';
    expect(() => verifyApproval(repoInput)).toThrow(/not o\/r/);
  });

  it('rejects a changed brief when a snapshot hash is supplied', () => {
    const input = validInput();
    input.expectedBriefSha256 = 'f'.repeat(64);
    expect(() => verifyApproval(input)).toThrow(/does not match the approved/);
  });

  it('round-trips an approval record', () => {
    const record = approvalRecord({ briefSha256: hashBrief(briefBody()) });
    expect(parseApprovalRecord(formatApprovalRecord(record))).toEqual(record);
  });
});
