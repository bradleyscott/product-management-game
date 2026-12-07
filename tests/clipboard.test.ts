import { afterEach, describe, expect, it, vi } from 'vitest';
import { copyText } from '../src/ui/clipboard';

function fakeTextarea() {
  return {
    value: '',
    style: {} as CSSStyleDeclaration,
    setAttribute: vi.fn(),
    focus: vi.fn(),
    select: vi.fn(),
    setSelectionRange: vi.fn(),
    remove: vi.fn(),
  };
}

function stubDocument(execCommand: () => boolean) {
  const area = fakeTextarea();
  const appendChild = vi.fn();
  vi.stubGlobal('document', {
    activeElement: null,
    body: { appendChild },
    createElement: vi.fn(() => area),
    execCommand: vi.fn(execCommand),
  });
  return { area, appendChild };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('copyText', () => {
  it('uses the async clipboard when it is available', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { clipboard: { writeText } });

    await expect(copyText('hello')).resolves.toBe(true);
    expect(writeText).toHaveBeenCalledWith('hello');
  });

  it('falls back to a temporary selection when the clipboard API is missing', async () => {
    vi.stubGlobal('navigator', {});
    const { area, appendChild } = stubDocument(() => true);

    await expect(copyText('hello')).resolves.toBe(true);
    expect(appendChild).toHaveBeenCalledWith(area);
    expect(area.value).toBe('hello');
    expect(area.select).toHaveBeenCalled();
    expect(area.setSelectionRange).toHaveBeenCalledWith(0, 5);
    expect(area.remove).toHaveBeenCalled();
  });

  it('falls back when writeText rejects', async () => {
    const writeText = vi.fn().mockRejectedValue(new Error('denied'));
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    const { area } = stubDocument(() => true);

    await expect(copyText('hello')).resolves.toBe(true);
    expect(writeText).toHaveBeenCalledWith('hello');
    expect(area.value).toBe('hello');
  });

  it('reports failure when both paths fail', async () => {
    const writeText = vi.fn().mockRejectedValue(new Error('denied'));
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    stubDocument(() => false);

    await expect(copyText('hello')).resolves.toBe(false);
  });

  it('does not attempt to copy an empty result', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { clipboard: { writeText } });

    await expect(copyText('')).resolves.toBe(false);
    expect(writeText).not.toHaveBeenCalled();
  });
});
