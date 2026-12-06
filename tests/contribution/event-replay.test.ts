import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  classifyEvent,
  type WebhookEvent,
} from '../../scripts/contribution/router';
import { MockGitHubClient } from '../../scripts/contribution/mock-github';
import { runEvent } from '../../scripts/contribution/orchestrator';
import { DryRunAgentRunner } from '../../scripts/contribution/agents';
import { dryRunConfig } from './helpers';

function fixture(name: string): WebhookEvent {
  return JSON.parse(
    readFileSync(new URL(`./fixtures/${name}`, import.meta.url), 'utf8'),
  ) as WebhookEvent;
}

describe('contribution event replay', () => {
  const config = dryRunConfig();

  it('replays a new issue into clarification', () => {
    expect(classifyEvent(fixture('issue-opened.json'), config)).toMatchObject({
      kind: 'clarify',
      issueNumber: 7,
    });
  });

  it('replays an approval comment into approval validation', () => {
    expect(
      classifyEvent(fixture('issue-comment-approve.json'), config),
    ).toMatchObject({
      kind: 'approve',
      issueNumber: 7,
      commentId: 101,
    });
  });

  it('replays a changes-requested review into revision', () => {
    expect(
      classifyEvent(fixture('review-changes-requested.json'), config),
    ).toMatchObject({
      kind: 'revise',
      prNumber: 12,
      reviewId: 303,
    });
  });

  it('replays a bot comment as ignored', () => {
    expect(classifyEvent(fixture('bot-comment.json'), config).kind).toBe(
      'ignore',
    );
  });

  it('is stable when the same event is replayed twice', () => {
    const event = fixture('issue-opened.json');
    expect(classifyEvent(event, config)).toEqual(classifyEvent(event, config));
  });

  it('runs a fixture through the mock client without external writes', async () => {
    const event = fixture('issue-opened.json');
    const client = MockGitHubClient.fromEvent(event);
    const result = await runEvent(
      { client, config, runner: new DryRunAgentRunner() },
      event,
    );
    expect(result.ok).toBe(true);
    expect(result.message).toMatch(/Dry-run/);
  });
});
