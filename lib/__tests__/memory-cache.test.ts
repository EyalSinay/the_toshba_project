import { expect, it, vi } from 'vitest';
import { createMemoryCache } from '../memory-cache';

it('loads once for simultaneous readers, and again after it is invalidated', async () => {
  let version = 0;
  const load = vi.fn(async () => ++version);
  const cache = createMemoryCache(load);
  expect(await Promise.all([cache.get(), cache.get()])).toEqual([1, 1]);
  cache.invalidate();
  expect(await cache.get()).toBe(2);
  expect(load).toHaveBeenCalledTimes(2);
});

it('tries again after a failed load', async () => {
  const load = vi.fn().mockRejectedValueOnce(new Error('down')).mockResolvedValue('up');
  const cache = createMemoryCache(load);
  await expect(cache.get()).rejects.toThrow('down');
  expect(await cache.get()).toBe('up');
});

it('does not keep a load that was invalidated midway', async () => {
  const finish: Array<(value: string) => void> = [];
  const cache = createMemoryCache(() => new Promise<string>((resolve) => finish.push(resolve)));
  const outdated = cache.get();
  cache.invalidate();
  const fresh = cache.get();
  finish[1]('new');
  finish[0]('old');
  expect(await outdated).toBe('old');
  expect(await fresh).toBe('new');
  expect(await cache.get()).toBe('new');
});
