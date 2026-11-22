export type ShareOutcome = 'shared' | 'downloaded' | 'cancelled';

export type ShareDeps = {
  toPng: (node: HTMLElement) => Promise<string>;
  download: (dataUrl: string, filename: string) => void;
  share?: (file: File) => Promise<void>;
};

const FILENAME = 'paldo-malssami.png';

export async function shareCard(node: HTMLElement, deps: ShareDeps): Promise<ShareOutcome> {
  const dataUrl = await deps.toPng(node);
  if (deps.share) {
    const blob = await (await fetch(dataUrl)).blob();
    try {
      await deps.share(new File([blob], FILENAME, { type: 'image/png' }));
      return 'shared';
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return 'cancelled';
      throw e;
    }
  }
  deps.download(dataUrl, FILENAME);
  return 'downloaded';
}

export async function browserShareDeps(): Promise<ShareDeps> {
  const { toPng } = await import('html-to-image');
  const probe = new File([], FILENAME, { type: 'image/png' });
  const canShareFiles = typeof navigator.canShare === 'function' && navigator.canShare({ files: [probe] });
  return {
    toPng: (node) => toPng(node, { pixelRatio: 2 }),
    download: (dataUrl, filename) => {
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = filename;
      a.click();
    },
    share: canShareFiles
      ? (file) => navigator.share({ files: [file], title: '팔도말싸미' })
      : undefined,
  };
}
