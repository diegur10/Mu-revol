import { useState } from 'react';
import { Download, Monitor, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  className?: string;
  label?: string;
}

export function PWAInstallButton({ className = '', label = 'Instalar App' }: PWAInstallButtonProps) {
  const { canPrompt, isInstalled, isIOS, promptInstall } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) return null;

  const handleClick = async () => {
    if (canPrompt) {
      const result = await promptInstall();
      if (result === 'unavailable') {
        setShowGuide(true);
      }
      return;
    }
    setShowGuide(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={`pixel-btn flex items-center justify-center gap-2 border-emerald-500/70 bg-emerald-950/40 px-3.5 py-2 font-pixel text-xs sm:text-sm font-bold text-emerald-300 hover:border-emerald-300 hover:text-emerald-200 whitespace-nowrap shrink-0 ${className}`}
      >
        <Download className="h-4 w-4 shrink-0" />
        <span>{label}</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="pixel-panel-gold relative w-full max-w-md space-y-4 p-5 text-left"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-amber-500/25 pb-3">
              <div className="flex items-center gap-2.5">
                <img
                  src="/pwa-192x192.png"
                  alt="MU REVOL"
                  className="pixelated h-10 w-10 border border-amber-500/50 bg-[#09090d]"
                />
                <div>
                  <h3 className="font-pixel text-lg font-bold text-amber-300">
                    Instalar MU REVOL
                  </h3>
                  <p className="text-xs text-stone-400">
                    Juega a pantalla completa como aplicación nativa
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Cerrar"
                className="p-1 text-stone-400 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {isIOS ? (
              <div className="space-y-2.5 text-sm text-stone-200">
                <div className="flex items-center gap-2 font-pixel text-sm font-bold text-emerald-300">
                  <Smartphone className="h-4 w-4 shrink-0" />
                  <span>En iPhone / iPad (Safari):</span>
                </div>
                <ol className="list-decimal space-y-1.5 pl-5 text-xs leading-relaxed text-stone-300">
                  <li>
                    Toca el botón <strong className="inline-flex items-center gap-1 text-amber-300"><Share className="h-3.5 w-3.5 inline" /> Compartir</strong> en la barra del navegador.
                  </li>
                  <li>
                    Desliza hacia abajo y elige <strong className="text-amber-300">&ldquo;Añadir a pantalla de inicio&rdquo;</strong>.
                  </li>
                  <li>
                    Pulsa <strong className="text-emerald-300">&ldquo;Añadir&rdquo;</strong> y abre MU REVOL desde tu pantalla de inicio.
                  </li>
                </ol>
              </div>
            ) : (
              <div className="space-y-3 text-xs leading-relaxed text-stone-300">
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2 font-pixel text-sm font-bold text-emerald-300">
                    <Smartphone className="h-4 w-4 shrink-0" />
                    <span>En Celular (Chrome / Edge):</span>
                  </div>
                  <p>
                    Abre el menú del navegador (<strong className="text-amber-300">⋮</strong>) y pulsa{' '}
                    <strong className="text-amber-300">&ldquo;Instalar aplicación&rdquo;</strong> o{' '}
                    <strong className="text-amber-300">&ldquo;Añadir a pantalla de inicio&rdquo;</strong>.
                  </p>
                </div>
                <div className="space-y-1.5 border-t border-stone-800 pt-2.5">
                  <div className="flex items-center gap-2 font-pixel text-sm font-bold text-sky-300">
                    <Monitor className="h-4 w-4 shrink-0" />
                    <span>En PC (Chrome / Edge):</span>
                  </div>
                  <p>
                    Haz clic en el icono de <strong className="text-amber-300">Instalar</strong> en la barra de direcciones o abre el menú del navegador y selecciona{' '}
                    <strong className="text-amber-300">&ldquo;Instalar MU REVOL&rdquo;</strong>.
                  </p>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="pixel-btn w-full py-2 font-pixel text-sm font-bold text-amber-300"
            >
              Entendido
            </button>
          </div>
        </div>
      )}
    </>
  );
}
