import { describe, it, expect } from 'vitest';
import {
  canAgreeWithResponse,
  canEditResponse,
  canDeleteResponse,
  canViewCluster,
  canViewResponse,
  canEditCluster,
} from '../opinion/rules';
import type { DomainCluster, DomainOpinionResponse } from '../types';

function makeCluster(overrides: Partial<DomainCluster> = {}): DomainCluster {
  return {
    id: 'cluster-1',
    ownerUserId: 'owner-1',
    visibility: 'Private',
    ...overrides,
  };
}

function makeResponse(overrides: Partial<DomainOpinionResponse> = {}): DomainOpinionResponse {
  return {
    id: 'resp-1',
    clusterId: 'cluster-1',
    articleId: 'art-1',
    userId: 'user-1',
    ...overrides,
  };
}

describe('who sees an opinion', () => {
  const sees = (
    viewerId: string | null,
    { published = true, visibility = 'Public' as DomainCluster['visibility'], hasAccess = false },
  ) =>
    canViewResponse(
      { userId: 'author', published, cluster: makeCluster({ ownerUserId: 'author', visibility }) },
      viewerId,
      hasAccess,
    );

  it('is its author only, until it is published', () => {
    expect(sees('author', { published: false })).toBe(true);
    expect(sees('reader', { published: false, hasAccess: true })).toBe(false);
    expect(sees(null, { published: false })).toBe(false);
  });

  it('follows the cluster afterwards', () => {
    expect(sees(null, {})).toBe(true);
    expect(sees('reader', { visibility: 'Shared' })).toBe(false);
    expect(sees('reader', { visibility: 'Shared', hasAccess: true })).toBe(true);
    expect(sees('reader', { visibility: 'Private', hasAccess: true })).toBe(false);
    expect(sees('author', { visibility: 'Private' })).toBe(true);
  });
});

describe('opinion rules', () => {
  it('lets verified users agree, but not with their own opinion', () => {
    const reader = { id: 'reader', status: 'VerifiedUser', role: 'User' } as const;
    expect(canAgreeWithResponse(reader, makeResponse()).success).toBe(true);
    expect(canAgreeWithResponse(reader, makeResponse({ userId: 'reader' })).success).toBe(false);
    expect(
      canAgreeWithResponse({ ...reader, status: 'PendingVerification' }, makeResponse()).success,
    ).toBe(false);
  });

  describe('canEditResponse', () => {
    it('allows the response author', () => {
      expect(canEditResponse(makeResponse(), 'user-1')).toEqual({ success: true });
    });

    it('rejects non-author', () => {
      const result = canEditResponse(makeResponse(), 'other-user');
      expect(result.success).toBe(false);
    });
  });

  describe('canDeleteResponse', () => {
    it('allows the response author', () => {
      expect(canDeleteResponse(makeResponse(), 'user-1')).toEqual({ success: true });
    });

    it('rejects non-author', () => {
      const result = canDeleteResponse(makeResponse(), 'other-user');
      expect(result.success).toBe(false);
    });
  });

  describe('canViewCluster', () => {
    it('allows anyone to view Public cluster', () => {
      const cluster = makeCluster({ visibility: 'Public' });
      expect(canViewCluster(cluster, 'random-user', false)).toEqual({ success: true });
    });

    it('allows owner to view Private cluster', () => {
      expect(canViewCluster(makeCluster(), 'owner-1', false)).toEqual({ success: true });
    });

    it('rejects non-owner from Private cluster', () => {
      const result = canViewCluster(makeCluster(), 'other-user', false);
      expect(result.success).toBe(false);
    });

    it('allows owner to view Shared cluster', () => {
      const cluster = makeCluster({ visibility: 'Shared' });
      expect(canViewCluster(cluster, 'owner-1', false)).toEqual({ success: true });
    });

    it('allows user with access to view Shared cluster', () => {
      const cluster = makeCluster({ visibility: 'Shared' });
      expect(canViewCluster(cluster, 'other-user', true)).toEqual({ success: true });
    });

    it('rejects user without access from Shared cluster', () => {
      const cluster = makeCluster({ visibility: 'Shared' });
      const result = canViewCluster(cluster, 'other-user', false);
      expect(result.success).toBe(false);
    });

    it('allows owner of Shared cluster even without explicit access entry', () => {
      const cluster = makeCluster({ visibility: 'Shared' });
      // Owner passes via ownerUserId check, not via hasAccess
      expect(canViewCluster(cluster, 'owner-1', false)).toEqual({ success: true });
    });
  });

  describe('canEditCluster', () => {
    it('allows the cluster owner', () => {
      expect(canEditCluster(makeCluster(), 'owner-1')).toEqual({ success: true });
    });

    it('rejects non-owner', () => {
      const result = canEditCluster(makeCluster(), 'other-user');
      expect(result.success).toBe(false);
    });
  });
});
