import { useCallback, useEffect, useState } from 'react';

interface FullscreenDocument extends Document {
  webkitFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => Promise<void> | void;
}

interface FullscreenElement extends HTMLElement {
  webkitRequestFullscreen?: () => Promise<void> | void;
}

function getNativeFullscreenElement(): Element | null {
  if (typeof document === 'undefined') return null;
  const doc = document as FullscreenDocument;
  return doc.fullscreenElement || doc.webkitFullscreenElement || null;
}

export function useFullscreen() {
  const [isNativeFullscreen, setIsNativeFullscreen] = useState<boolean>(() =>
    Boolean(getNativeFullscreenElement())
  );
  const [isFallbackExpanded, setIsFallbackExpanded] = useState<boolean>(() => {
    if (typeof document === 'undefined') return false;
    return document.documentElement.classList.contains('mu-expanded');
  });

  useEffect(() => {
    const syncState = () => {
      const active = Boolean(getNativeFullscreenElement());
      setIsNativeFullscreen(active);
      if (active) {
        document.documentElement.classList.add('mu-expanded');
        setIsFallbackExpanded(false);
      }
    };

    document.addEventListener('fullscreenchange', syncState);
    document.addEventListener('webkitfullscreenchange', syncState);
    return () => {
      document.removeEventListener('fullscreenchange', syncState);
      document.removeEventListener('webkitfullscreenchange', syncState);
    };
  }, []);

  const isFullscreen = isNativeFullscreen || isFallbackExpanded;

  const toggleFullscreen = useCallback(async () => {
    if (typeof document === 'undefined') return;
    const doc = document as FullscreenDocument;
    const el = document.documentElement as FullscreenElement;

    if (getNativeFullscreenElement()) {
      try {
        if (doc.exitFullscreen) {
          await doc.exitFullscreen();
        } else if (doc.webkitExitFullscreen) {
          await doc.webkitExitFullscreen();
        }
      } catch {
        // ignore exit error
      }
      doc.documentElement.classList.remove('mu-expanded');
      setIsFallbackExpanded(false);
      return;
    }

    if (isFallbackExpanded) {
      doc.documentElement.classList.remove('mu-expanded');
      setIsFallbackExpanded(false);
      return;
    }

    // Attempt native Fullscreen API first (Android, PC, iPad, etc.)
    try {
      if (el.requestFullscreen) {
        await el.requestFullscreen({ navigationUI: 'hide' } as FullscreenOptions);
        doc.documentElement.classList.add('mu-expanded');
        return;
      }
      if (el.webkitRequestFullscreen) {
        await el.webkitRequestFullscreen();
        doc.documentElement.classList.add('mu-expanded');
        return;
      }
    } catch {
      // Fallback below for iOS Safari / restricted iframes
    }

    // Viewport-maximize fallback for iOS iPhone Safari and embedded views
    doc.documentElement.classList.add('mu-expanded');
    setIsFallbackExpanded(true);
    try {
      window.scrollTo(0, 1);
    } catch {
      // ignore
    }
  }, [isFallbackExpanded]);

  return {
    isFullscreen,
    isNativeFullscreen,
    isFallbackExpanded,
    toggleFullscreen,
  };
}
