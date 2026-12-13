export type WorkspaceAccess = { platform_assigned: boolean; platform_access: boolean };

export function requiresMfa(access: WorkspaceAccess) {
  return access.platform_assigned && !access.platform_access;
}

export function canVerifyFactor(factor: { factor_type: string; status: string }, hasVerifiedFactor: boolean) {
  return factor.factor_type === 'totp' &&
    (factor.status === 'verified' || (factor.status === 'unverified' && !hasVerifiedFactor));
}
