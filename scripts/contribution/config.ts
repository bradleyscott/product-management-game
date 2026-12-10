import type { ContributionConfig } from './types';

function bool(value: string | undefined, fallback: boolean): boolean {
  if (value === undefined || value === '') return fallback;
  return value === 'true' || value === '1';
}

function integer(value: string | undefined, fallback: number): number {
  if (!value) return fallback;
  const parsed = Number.parseInt(value, 10);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : fallback;
}

function list(value: string | undefined): string[] {
  return (value ?? '')
    .split(',')
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);
}

export function readConfig(
  env: NodeJS.ProcessEnv = process.env,
): ContributionConfig {
  return {
    enabled: bool(env.CONTRIBUTION_ENABLED, false),
    dryRun: bool(env.CONTRIBUTION_DRY_RUN, true),
    allowImplementation: bool(env.CONTRIBUTION_ALLOW_IMPLEMENTATION, false),
    allowRevision: bool(env.CONTRIBUTION_ALLOW_REVISION, false),
    maintainers: list(env.CONTRIBUTION_MAINTAINERS),
    trustedBots: list(env.CONTRIBUTION_TRUSTED_BOTS),
    models: {
      clarify: env.CONTRIBUTION_MODEL_CLARIFY || undefined,
      implement: env.CONTRIBUTION_MODEL_IMPLEMENT || undefined,
      review: env.CONTRIBUTION_MODEL_REVIEW || undefined,
    },
    limits: {
      maxClarifyRounds: integer(env.CONTRIBUTION_MAX_CLARIFY_ROUNDS, 3),
      maxMaintainerClarifyRounds: integer(
        env.CONTRIBUTION_MAX_MAINTAINER_CLARIFY_ROUNDS,
        20,
      ),
      maxRevisionRounds: integer(env.CONTRIBUTION_MAX_REVISION_ROUNDS, 3),
      maxRuntimeMinutes: integer(env.CONTRIBUTION_MAX_RUNTIME_MINUTES, 45),
    },
    repo:
      env.GITHUB_REPOSITORY ??
      env.CONTRIBUTION_REPOSITORY ??
      'owner/repository',
    token: env.GITHUB_TOKEN ?? '',
  };
}

export function assertConfig(
  config: ContributionConfig,
  role: 'clarify' | 'implement' | 'review',
): void {
  if (!config.enabled) {
    throw new Error(
      'Contribution automation is disabled. Set CONTRIBUTION_ENABLED=true in the workflow variables.',
    );
  }
  if (config.dryRun) return;
  const model = config.models[role];
  if (!model) {
    throw new Error(
      `CONTRIBUTION_MODEL_${role.toUpperCase()} is required when dry-run is disabled. ` +
        'Use an exact model ID from `opencode models`; no model is hardcoded.',
    );
  }
  if (role === 'implement' && !config.allowImplementation) {
    throw new Error(
      'Implementation is disabled. Set CONTRIBUTION_ALLOW_IMPLEMENTATION=true only after the sandbox approval tests pass.',
    );
  }
  if (!config.token) {
    throw new Error('GITHUB_TOKEN is required outside dry-run mode.');
  }
}

export function redactConfig(
  config: ContributionConfig,
): Record<string, unknown> {
  return {
    enabled: config.enabled,
    dryRun: config.dryRun,
    allowImplementation: config.allowImplementation,
    allowRevision: config.allowRevision,
    maintainers: config.maintainers,
    trustedBots: config.trustedBots,
    models: config.models,
    limits: config.limits,
    repo: config.repo,
    token: config.token ? '[redacted]' : '',
  };
}
