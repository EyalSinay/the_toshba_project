import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { useAutoSave } from '@/ui/hooks/use-auto-save';

type AutoSave = ReturnType<typeof useAutoSave>;

function mount(save: () => Promise<unknown>, initiallyReady = true, onLeave?: () => void) {
  const root = createRoot(document.createElement('div'));
  const current = {} as { autoSave: AutoSave };
  function Probe({ ready }: { ready: boolean }) {
    const autoSave = useAutoSave({ save, ready, onLeave });
    current.autoSave = autoSave;
    return null;
  }
  const render = (ready: boolean) => act(() => root.render(<Probe ready={ready} />));
  render(initiallyReady);
  return {
    current,
    setReady: render,
    touch: () => act(() => current.autoSave.touch()),
    unmount: () => act(() => root.unmount()),
  };
}

const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it('saves once after a run of changes', async () => {
  const save = vi.fn().mockResolvedValue(undefined);
  const { current, touch } = mount(save);
  touch();
  await wait(1000);
  touch();
  await wait(1000);
  expect(save).not.toHaveBeenCalled();
  expect(current.autoSave.status).toBe('unsaved');
  await wait(1000);
  expect(save).toHaveBeenCalledOnce();
  expect(current.autoSave.status).toBe('saved');
});

it('reports leaving after the last save, and only if something was saved', async () => {
  const onLeave = vi.fn();
  mount(vi.fn(), true, onLeave).unmount();
  await wait(0);
  expect(onLeave).not.toHaveBeenCalled();

  let finish = () => {};
  const { touch, unmount } = mount(
    () => new Promise<void>((resolve) => (finish = resolve)),
    true,
    onLeave,
  );
  touch();
  unmount();
  await wait(0);
  expect(onLeave).not.toHaveBeenCalled();
  finish();
  await wait(0);
  expect(onLeave).toHaveBeenCalledOnce();
});

it('never sends two saves at once', async () => {
  const finish: Array<() => void> = [];
  const save = vi.fn(() => new Promise<void>((resolve) => finish.push(resolve)));
  const { current, touch } = mount(save);
  touch();
  await wait(1500);
  touch();
  await wait(5000);
  expect(save).toHaveBeenCalledTimes(1);
  finish[0]();
  await wait(0);
  expect(save).toHaveBeenCalledTimes(2);
  finish[1]();
  await wait(0);
  expect(current.autoSave.status).toBe('saved');
});

it('holds changes back until everything has loaded', async () => {
  const save = vi.fn().mockResolvedValue(undefined);
  const { current, touch, setReady } = mount(save, false);
  touch();
  await wait(5000);
  expect(save).not.toHaveBeenCalled();
  expect(current.autoSave.isStuck).toBe(true);
  setReady(true);
  await wait(1500);
  expect(save).toHaveBeenCalledOnce();
});

it('saves when the page is left, unless the changes were given up', async () => {
  const save = vi.fn().mockResolvedValue(undefined);
  const left = mount(save);
  left.touch();
  left.unmount();
  expect(save).toHaveBeenCalledOnce();

  const deleted = mount(save);
  deleted.touch();
  act(() => deleted.current.autoSave.discard());
  deleted.unmount();
  expect(save).toHaveBeenCalledOnce();
});

it('keeps the changes after a failure and saves them on the next try', async () => {
  const save = vi.fn().mockRejectedValueOnce(new Error('down')).mockResolvedValue(undefined);
  const { current, touch } = mount(save);
  touch();
  await wait(1500);
  expect(current.autoSave.status).toBe('error');
  await act(() => current.autoSave.flush());
  expect(save).toHaveBeenCalledTimes(2);
  expect(current.autoSave.status).toBe('saved');
});
