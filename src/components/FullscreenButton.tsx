import { Maximize2, Minimize2 } from 'lucide-react';
import { useFullscreen } from '../hooks/useFullscreen';

interface FullscreenButtonProps {
  compact?: boolean;
  className?: string;
}

export function FullscreenButton({ compact = false, className = '' }: FullscreenButtonProps) {
  const { isFullscreen, toggleFullscreen } = useFullscreen();

  return (
    <button
      type="button"
      onClick={toggleFullscreen}
      title={
        isFullscreen
          ? 'Salir de pantalla completa'
          : 'Maximizar a pantalla completa (ideal para PC, celular y TikTok Live)'
      }
      aria-label={isFullscreen ? 'Salir de pantalla completa' : 'Pantalla completa'}
      className={
        compact
          ? `flex h-7 items-center gap-1 border px-1.5 transition-colors whitespace-nowrap shrink-0 ${
              isFullscreen
                ? 'border-amber-400 bg-amber-500/25 text-amber-200'
                : 'border-[#6b532e] bg-[#16131c] text-stone-100 hover:border-amber-400 hover:text-amber-300'
            } ${className}`
          : `pixel-btn flex items-center gap-2 px-3.5 py-2 font-pixel text-xs sm:text-sm font-bold whitespace-nowrap shrink-0 ${
              isFullscreen ? 'border-amber-400 text-amber-200' : 'text-sky-300 hover:text-sky-200'
            } ${className}`
      }
    >
      {isFullscreen ? (
        <Minimize2 className={compact ? 'h-3.5 w-3.5' : 'h-4 w-4 shrink-0'} />
      ) : (
        <Maximize2 className={compact ? 'h-3.5 w-3.5' : 'h-4 w-4 shrink-0'} />
      )}
      {compact ? (
        <span className="hidden xl:inline font-pixel text-[11px] font-bold">
          {isFullscreen ? 'Salir' : 'Pantalla'}
        </span>
      ) : (
        <span>{isFullscreen ? 'Salir Pantalla Completa' : 'Pantalla Completa'}</span>
      )}
    </button>
  );
}
