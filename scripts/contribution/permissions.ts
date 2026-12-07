import type { Permission } from './types';

const MAINTAINER_PERMISSIONS: Permission[] = ['admin', 'maintain', 'write'];

export function isMaintainerPermission(permission: Permission): boolean {
  return MAINTAINER_PERMISSIONS.includes(permission);
}

export function isMaintainerActor(
  login: string,
  permission: Permission,
  allowlist: string[],
): boolean {
  return (
    isMaintainerPermission(permission) ||
    allowlist.includes(login.toLowerCase())
  );
}

export function isBotActor(actor: { login: string; type: string }): boolean {
  return actor.type === 'Bot' || actor.login.endsWith('[bot]');
}
