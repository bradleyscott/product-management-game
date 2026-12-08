import type {
  ContributionPhase,
  ContributionState,
  StateEvent,
  TransitionResult,
} from './types';

export const LABELS: Record<ContributionPhase, string> = {
  idle: 'contribution:idle',
  clarifying: 'contribution:clarifying',
  ready: 'contribution:ready-for-approval',
  approved: 'contribution:approved',
  implementing: 'contribution:implementing',
  'review-ready': 'contribution:review-ready',
  'changes-requested': 'contribution:changes-requested',
  merged: 'contribution:merged',
  blocked: 'contribution:blocked',
};

export const ALL_CONTRIBUTION_LABELS = Object.values(LABELS);

export function initialState(
  issueNumber: number,
  at = new Date().toISOString(),
): ContributionState {
  return { issueNumber, phase: 'idle', updatedAt: at };
}

function labelsFor(phase: ContributionPhase): string[] {
  return [LABELS[phase]];
}

export function transition(
  state: ContributionState,
  event: StateEvent,
): TransitionResult {
  const fail = (error: string): TransitionResult => ({
    state,
    actions: [],
    error,
  });

  switch (event.type) {
    case 'issue-opened':
      if (state.phase !== 'idle') {
        return {
          state,
          actions: [{ type: 'noop', reason: 'issue already tracked' }],
        };
      }
      return {
        state: { ...state, phase: 'clarifying', updatedAt: event.at },
        actions: [
          {
            type: 'label',
            add: labelsFor('clarifying'),
            remove: ALL_CONTRIBUTION_LABELS,
          },
        ],
      };

    case 'brief-ready':
      if (state.phase !== 'clarifying' && state.phase !== 'ready') {
        return fail(`cannot publish a brief from phase ${state.phase}`);
      }
      return {
        state: {
          ...state,
          phase: 'ready',
          briefCommentId: event.commentId,
          briefSha256: event.sha256,
          updatedAt: event.at,
        },
        actions: [
          {
            type: 'label',
            add: labelsFor('ready'),
            remove: ALL_CONTRIBUTION_LABELS,
          },
        ],
      };

    case 'approval-valid':
      if (state.phase !== 'ready') {
        return fail(`approval is not allowed from phase ${state.phase}`);
      }
      if (
        state.briefCommentId === event.briefCommentId &&
        state.briefSha256 === event.briefSha256 &&
        state.approvalCommentId
      ) {
        return {
          state,
          actions: [{ type: 'noop', reason: 'approval already recorded' }],
        };
      }
      return {
        state: {
          ...state,
          phase: 'approved',
          briefCommentId: event.briefCommentId,
          briefSha256: event.briefSha256,
          approvalCommentId: event.approvalCommentId,
          updatedAt: event.at,
        },
        actions: [
          {
            type: 'label',
            add: labelsFor('approved'),
            remove: ALL_CONTRIBUTION_LABELS,
          },
          {
            type: 'dispatch-implementation',
            issueNumber: state.issueNumber,
            approvalCommentId: event.approvalCommentId,
          },
        ],
      };

    case 'implementation-started':
      if (state.phase !== 'approved') {
        return fail(
          `implementation is not authorized from phase ${state.phase}`,
        );
      }
      return {
        state: { ...state, phase: 'implementing', updatedAt: event.at },
        actions: [
          {
            type: 'label',
            add: labelsFor('implementing'),
            remove: ALL_CONTRIBUTION_LABELS,
          },
        ],
      };

    case 'pr-opened':
      if (state.phase !== 'implementing') {
        return fail(`cannot open a PR from phase ${state.phase}`);
      }
      return {
        state: {
          ...state,
          phase: 'review-ready',
          prNumber: event.prNumber,
          updatedAt: event.at,
        },
        actions: [
          {
            type: 'label',
            add: labelsFor('review-ready'),
            remove: ALL_CONTRIBUTION_LABELS,
          },
        ],
      };

    case 'changes-requested':
      if (state.phase !== 'review-ready') {
        return fail(`changes cannot be requested from phase ${state.phase}`);
      }
      return {
        state: { ...state, phase: 'changes-requested', updatedAt: event.at },
        actions: [
          {
            type: 'label',
            add: labelsFor('changes-requested'),
            remove: ALL_CONTRIBUTION_LABELS,
          },
        ],
      };

    case 'revision-started':
      if (state.phase !== 'changes-requested') {
        return fail(`revision is not authorized from phase ${state.phase}`);
      }
      return {
        state: { ...state, phase: 'review-ready', updatedAt: event.at },
        actions: [
          {
            type: 'label',
            add: labelsFor('review-ready'),
            remove: ALL_CONTRIBUTION_LABELS,
          },
        ],
      };

    case 'merged':
      if (state.phase === 'merged') {
        return { state, actions: [{ type: 'noop', reason: 'already merged' }] };
      }
      return {
        state: { ...state, phase: 'merged', updatedAt: event.at },
        actions: [
          {
            type: 'label',
            add: labelsFor('merged'),
            remove: ALL_CONTRIBUTION_LABELS,
          },
        ],
      };

    case 'approval-invalidated':
      if (
        ![
          'approved',
          'implementing',
          'review-ready',
          'changes-requested',
        ].includes(state.phase)
      ) {
        return fail(`nothing to invalidate from phase ${state.phase}`);
      }
      return {
        state: {
          ...state,
          phase: 'ready',
          approvalCommentId: undefined,
          updatedAt: event.at,
        },
        actions: [
          {
            type: 'label',
            add: labelsFor('ready'),
            remove: ALL_CONTRIBUTION_LABELS,
          },
          {
            type: 'comment',
            body:
              'Approval invalidated because the approved brief changed. ' +
              'A maintainer must approve the current brief again.',
          },
        ],
      };

    case 'blocked':
      return {
        state: { ...state, phase: 'blocked', updatedAt: event.at },
        actions: [
          {
            type: 'label',
            add: labelsFor('blocked'),
            remove: ALL_CONTRIBUTION_LABELS,
          },
        ],
      };

    default: {
      const exhaustive: never = event;
      return fail(`unknown event ${JSON.stringify(exhaustive)}`);
    }
  }
}

export function canImplement(state: ContributionState): boolean {
  return state.phase === 'approved' && Boolean(state.approvalCommentId);
}

export function phaseFromLabels(labels: string[]): ContributionPhase {
  for (const [phase, label] of Object.entries(LABELS) as Array<
    [ContributionPhase, string]
  >) {
    if (labels.includes(label)) return phase;
  }
  return 'idle';
}
