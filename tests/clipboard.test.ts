import { afterEach, describe, expect, it, vi } from 'vitest';
import { copyText, shareOrCopy } from '../src/ui/clipboard';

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

describe('shareOrCopy', () => {
  const target = {
    title: 'Table Stakes — A · The Fixer',
    url: 'https://example.com/share/a/?r=v1.0',
  };

  it('copies the result link on desktop, even when the browser can share', async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { share, clipboard: { writeText } });

    await expect(
      shareOrCopy(target, { canShare: true, useShareSheet: false }),
    ).resolves.toBe('copied');
    expect(writeText).toHaveBeenCalledWith(target.url);
    expect(share).not.toHaveBeenCalled();
  });

  it('shares the result link on a touch device', async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { share, clipboard: { writeText } });

    await expect(
      shareOrCopy(target, { canShare: true, useShareSheet: true }),
    ).resolves.toBe('shared');
    expect(share).toHaveBeenCalledWith(target);
    expect(writeText).not.toHaveBeenCalled();
  });

  it('does not copy when the player cancels the share sheet', async () => {
    const share = vi
      .fn()
      .mockRejectedValue(new DOMException('cancelled', 'AbortError'));
    const writeText = vi.fn();
    vi.stubGlobal('navigator', { share, clipboard: { writeText } });

    await expect(
      shareOrCopy(target, { canShare: true, useShareSheet: true }),
    ).resolves.toBe('cancelled');
    expect(writeText).not.toHaveBeenCalled();
  });

  it('copies the result link when the share sheet fails', async () => {
    const share = vi.fn().mockRejectedValue(new Error('no share target'));
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { share, clipboard: { writeText } });

    await expect(
      shareOrCopy(target, { canShare: true, useShareSheet: true }),
    ).resolves.toBe('copied');
    expect(writeText).toHaveBeenCalledWith(target.url);
  });

  it('copies the result link when the browser has no share sheet', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { clipboard: { writeText } });

    await expect(
      shareOrCopy(target, { canShare: false, useShareSheet: true }),
    ).resolves.toBe('copied');
    expect(writeText).toHaveBeenCalledWith(target.url);
  });

  it('reports failure when sharing is unavailable and copying fails', async () => {
    vi.stubGlobal('navigator', {});
    stubDocument(() => false);

    await expect(
      shareOrCopy(target, { canShare: false, useShareSheet: false }),
    ).resolves.toBe('failed');
  });
});
