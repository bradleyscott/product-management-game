import { readFile } from 'node:fs/promises';
import { assertConfig, readConfig } from './config';
import { createGitHubClient, type GitHubClient } from './github';
import { MockGitHubClient } from './mock-github';
import { DryRunAgentRunner, OpenCodeAgentRunner } from './agents';
import type { AgentRunner } from './agents';
import {
  approveIssue,
  clarifyIssue,
  implementIssue,
  revisePullRequest,
  runEvent,
} from './orchestrator';
import type { WebhookEvent } from './router';

function arg(name: string): string | undefined {
  const index = process.argv.indexOf(`--${name}`);
  return index === -1 ? undefined : process.argv[index + 1];
}

function numberArg(name: string): number | undefined {
  const value = arg(name);
  if (!value) return undefined;
  const parsed = Number.parseInt(value, 10);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : undefined;
}

function runnerFor(config: ReturnType<typeof readConfig>): AgentRunner {
  return config.dryRun ? new DryRunAgentRunner() : new OpenCodeAgentRunner();
}

function withDryRunFlag<T extends { dryRun: boolean }>(config: T): T {
  if (process.argv.includes('--dry-run')) {
    return { ...config, dryRun: true };
  }
  return config;
}

async function readEvent(): Promise<WebhookEvent> {
  const path = process.env.GITHUB_EVENT_PATH;
  if (!path)
    throw new Error('GITHUB_EVENT_PATH is required for the event command.');
  const eventName = process.env.GITHUB_EVENT_NAME;
  if (!eventName)
    throw new Error('GITHUB_EVENT_NAME is required for the event command.');
  const raw = JSON.parse(await readFile(path, 'utf8')) as Record<
    string,
    unknown
  >;
  return {
    eventName,
    action: typeof raw.action === 'string' ? raw.action : undefined,
    sender: raw.sender as WebhookEvent['sender'],
    repository: raw.repository as WebhookEvent['repository'],
    issue: raw.issue as WebhookEvent['issue'],
    comment: raw.comment as WebhookEvent['comment'],
    review: raw.review as WebhookEvent['review'],
    pull_request: raw.pull_request as WebhookEvent['pull_request'],
    inputs: raw.inputs as WebhookEvent['inputs'],
  };
}

async function main(): Promise<void> {
  const command = process.argv[2] ?? 'event';
  const config = withDryRunFlag(readConfig());
  const role =
    command === 'implement'
      ? 'implement'
      : command === 'revise'
        ? 'review'
        : 'clarify';
  if (!config.enabled) {
    throw new Error(
      'Contribution automation is disabled. Set CONTRIBUTION_ENABLED=true.',
    );
  }
  if (command !== 'event' && command !== 'ignore') {
    assertConfig(config, role);
  }
  let client: GitHubClient = createGitHubClient(config);
  let deps = { client, config, runner: runnerFor(config) };

  switch (command) {
    case 'event': {
      const event = await readEvent();
      if (process.env.CONTRIBUTION_GITHUB_MOCK === 'true') {
        client = MockGitHubClient.fromEvent(event);
        deps = { client, config, runner: runnerFor(config) };
      }
      const result = await runEvent(deps, event);
      console.log(JSON.stringify(result));
      if (!result.ok) process.exitCode = 1;
      return;
    }
    case 'clarify': {
      const issueNumber = numberArg('issue');
      if (!issueNumber) throw new Error('--issue is required.');
      const result = await clarifyIssue(deps, issueNumber, { manual: true });
      console.log(JSON.stringify(result));
      if (!result.ok) process.exitCode = 1;
      return;
    }
    case 'approve': {
      const issueNumber = numberArg('issue');
      const commentId = numberArg('comment-id');
      if (!issueNumber || !commentId) {
        throw new Error('--issue and --comment-id are required.');
      }
      const result = await approveIssue(deps, issueNumber, commentId);
      console.log(JSON.stringify(result));
      return;
    }
    case 'implement': {
      const issueNumber = numberArg('issue');
      const approvalCommentId = numberArg('approval-comment-id');
      if (!issueNumber || !approvalCommentId) {
        throw new Error('--issue and --approval-comment-id are required.');
      }
      const result = await implementIssue(deps, issueNumber, approvalCommentId);
      console.log(JSON.stringify(result));
      if (!result.ok) process.exitCode = 1;
      return;
    }
    case 'revise': {
      const prNumber = numberArg('pr');
      const actor = arg('actor') ?? process.env.GITHUB_ACTOR;
      if (!prNumber || !actor) {
        throw new Error('--pr and --actor (or GITHUB_ACTOR) are required.');
      }
      const result = await revisePullRequest(
        deps,
        prNumber,
        actor,
        numberArg('review-id'),
      );
      console.log(JSON.stringify(result));
      if (!result.ok) process.exitCode = 1;
      return;
    }
    default:
      throw new Error(`Unknown command "${command}".`);
  }
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  console.error(JSON.stringify({ ok: false, error: message }));
  process.exitCode = 1;
});
