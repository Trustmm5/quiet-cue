import { useCallback, useEffect, useRef, useState } from 'react';
import { createRoot, Root } from 'react-dom/client';

interface DocumentPictureInPictureApi {
  requestWindow: (options?: { width?: number; height?: number }) => Promise<Window>;
  window?: Window | null;
}

declare global {
  interface Window {
    documentPictureInPicture?: DocumentPictureInPictureApi;
  }
}

export function useDocumentPip() {
  const [pipContainer, setPipContainer] = useState<HTMLElement | null>(null);
  const pipWindowRef = useRef<Window | null>(null);
  const rootRef = useRef<Root | null>(null);

  const isPipSupported =
    typeof window !== 'undefined' && Boolean(window.documentPictureInPicture);

  const closePip = useCallback(() => {
    if (rootRef.current) {
      rootRef.current.unmount();
      rootRef.current = null;
    }
    if (pipWindowRef.current && !pipWindowRef.current.closed) {
      pipWindowRef.current.close();
    }
    pipWindowRef.current = null;
    setPipContainer(null);
  }, []);

  const openPip = useCallback(async () => {
    if (pipWindowRef.current && !pipWindowRef.current.closed) {
      pipWindowRef.current.focus();
      return true;
    }

    try {
      let targetWin: Window | null = null;
      if (window.documentPictureInPicture) {
        targetWin = await window.documentPictureInPicture.requestWindow({
          width: 460,
          height: 520,
        });
      } else {
        targetWin = window.open(
          '',
          'QuietCueFloatingHud',
          'width=460,height=520,menubar=no,toolbar=no,location=no,status=no'
        );
      }

      if (!targetWin) {
        return false;
      }

      // Copy stylesheets so Tailwind classes render crisply in the floating window
      const head = targetWin.document.head;
      head.innerHTML = '';
      const title = targetWin.document.createElement('title');
      title.textContent = 'QuietCue HUD';
      head.appendChild(title);

      for (const sheet of Array.from(document.styleSheets)) {
        try {
          if (sheet.href) {
            const link = targetWin.document.createElement('link');
            link.rel = 'stylesheet';
            link.href = sheet.href;
            head.appendChild(link);
          } else {
            const cssRules = Array.from(sheet.cssRules)
              .map((r) => r.cssText)
              .join('\n');
            const style = targetWin.document.createElement('style');
            style.textContent = cssRules;
            head.appendChild(style);
          }
        } catch {
          // Skip cross-origin font stylesheets that block cssRules read
          if (sheet.href) {
            const link = targetWin.document.createElement('link');
            link.rel = 'stylesheet';
            link.href = sheet.href;
            head.appendChild(link);
          }
        }
      }

      targetWin.document.body.className = 'bg-[#0B0F17] text-slate-50 m-0 p-0 antialiased';
      targetWin.document.body.innerHTML = '';
      const mount = targetWin.document.createElement('div');
      mount.id = 'quietcue-pip-root';
      targetWin.document.body.appendChild(mount);

      targetWin.addEventListener('pagehide', () => {
        if (rootRef.current) {
          rootRef.current.unmount();
          rootRef.current = null;
        }
        pipWindowRef.current = null;
        setPipContainer(null);
      });

      pipWindowRef.current = targetWin;
      setPipContainer(mount);
      return true;
    } catch {
      return false;
    }
  }, []);

  const renderIntoPip = useCallback(
    (node: React.ReactNode) => {
      if (!pipContainer) return;
      if (!rootRef.current) {
        rootRef.current = createRoot(pipContainer);
      }
      rootRef.current.render(node);
    },
    [pipContainer]
  );

  useEffect(() => {
    return () => {
      closePip();
    };
  }, [closePip]);

  return {
    isPipSupported,
    isPipOpen: Boolean(pipContainer),
    openPip,
    closePip,
    renderIntoPip,
  };
}
