import React from 'react';
import { History, X } from 'lucide-react';

interface ChangelogEntry {
  version: string;
  tag: string;
  tagColor: string;
  title: string;
  description: string;
}

const LATEST_CHANGELOG_ENTRIES: ChangelogEntry[] = [
  {
    version: '#10',
    tag: 'Joyas',
    tagColor: 'border-pink-400/60 bg-pink-950/50 text-pink-200',
    title: 'Íconos Clásicos de Joyas (Bless, Soul, Chaos, Life)',
    description:
      'Se actualizaron todos los íconos y drops en el suelo de Jewel of Bless, Soul, Chaos y Life con sus diseños pixel-art originales según su nombre.',
  },
  {
    version: '#09',
    tag: 'NPC Buff',
    tagColor: 'border-sky-400/60 bg-sky-950/50 text-sky-200',
    title: 'Soldado Elfa en Puertas de Todas las Ciudades',
    description:
      'Reemplaza al Mensajero del Arcángel en Lorencia y aparece en la entrada de Devias. Otorga Aura Roja (+35% Daño) y Aura Verde (+35% Defensa) por 5 min hasta Nv. 150 y menos de 3 resets.',
  },
  {
    version: '#08',
    tag: 'NPCs',
    tagColor: 'border-blue-400/60 bg-blue-950/50 text-blue-200',
    title: 'Sacerdota Devin, Tabernero Lumen, Marlon y Chaos Goblin',
    description:
      'Nuevos sprites pixel-art animados para Sabio Marlon, Chaos Goblin, Tabernero Lumen y Sacerdota Devin con su trineo rúnico en Lorencia.',
  },
  {
    version: '#07',
    tag: 'Avisos',
    tagColor: 'border-yellow-400/60 bg-yellow-950/50 text-yellow-200',
    title: 'Anuncios Globales Amarillos Titilantes en Pantalla',
    description:
      'Mensaje clásico "Bienvenido \'<personaje>\'!" al entrar y avisos globales parpadeantes minuto a minuto para Blood Castle e Invasión Dorada.',
  },
  {
    version: '#06',
    tag: 'Ciudades',
    tagColor: 'border-amber-400/60 bg-amber-950/50 text-amber-200',
    title: 'Baúl de Ciudad Animado en Cada Ciudad',
    description:
      'Se reemplazó al Guardián del Baúl por el cofre animado rojo y dorado (Baúl de Ciudad) en Lorencia y Devias, con animación de apertura, luz, oro y gemas.',
  },
  {
    version: '#05',
    tag: 'NPC',
    tagColor: 'border-rose-400/60 bg-rose-950/50 text-rose-200',
    title: 'Chica de Pociones Amy Animada',
    description:
      'Nuevo sprite pixel-art con animaciones de reposo, caminata, carrera, ataque con poción roja y conjuro rosado mientras recorre la zona segura de Lorencia.',
  },
  {
    version: '#04',
    tag: 'Equipo',
    tagColor: 'border-cyan-400/60 bg-cyan-950/50 text-cyan-200',
    title: 'Anillos y Colgantes Clásicos + Ranura de Colgante',
    description:
      'Se reemplazaron los íconos de anillos y colgantes por sus diseños clásicos y se añadió la ranura dedicada para equipar Colgantes junto al Anillo.',
  },
  {
    version: '#03',
    tag: 'Buffs',
    tagColor: 'border-indigo-400/60 bg-indigo-950/50 text-indigo-200',
    title: 'Globos de Buffs y Utilidad (DW y DK)',
    description:
      'El Mago dispone de Mana Shield (40s), Teleport y Aura de Evasión (+70% esquiva, 40s); el DK cuenta con Aura Inner (40s), Velocidad de Movimiento y Gancho Férreo.',
  },
  {
    version: '#02',
    tag: 'Combate',
    tagColor: 'border-purple-400/60 bg-purple-950/50 text-purple-200',
    title: '3 Poderes Abajo y Nuevo Twisting Slash',
    description:
      'DK y Mago muestran sus 3 ataques principales seleccionables abajo y el Dark Knight luce la nueva animación giratoria violeta en Twisting Slash.',
  },
  {
    version: '#01',
    tag: 'Misiones',
    tagColor: 'border-emerald-400/60 bg-emerald-950/50 text-emerald-200',
    title: 'Señales de Misiones Activas y Alas S1-S3',
    description:
      'Flecha guía y marcadores exclusivos para misiones activas, y bonificaciones completas S1/S2/S3 en las alas evolucionadas.',
  },
];

interface ChangelogModalProps {
  onClose: () => void;
}

export function ChangelogModal({ onClose }: ChangelogModalProps) {
  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="pixel-panel-gold flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden"
      >
        <div className="flex items-center justify-between border-b border-stone-800 px-5 py-3.5">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center border border-amber-500/60 bg-amber-950/35">
              <History className="h-5 w-5 text-amber-300" />
            </div>
            <div>
              <h2 className="font-pixel text-lg sm:text-xl font-bold text-amber-300">
                Changelog · Últimos 10 Cambios
              </h2>
              <p className="text-xs text-stone-300">
                Historial reciente de mejoras, animaciones y ajustes del reino.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-stone-400 hover:text-white"
            aria-label="Cerrar Changelog"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-2.5 overflow-y-auto p-4">
          {LATEST_CHANGELOG_ENTRIES.map((entry) => (
            <div
              key={entry.version}
              className="border border-stone-800 bg-[#0d0b14] p-3 transition-colors hover:border-amber-500/45"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="font-mono-tabular text-xs font-bold text-amber-400">
                    {entry.version}
                  </span>
                  <h3 className="font-pixel text-sm font-bold text-stone-100">
                    {entry.title}
                  </h3>
                </div>
                <span
                  className={`border px-1.5 py-0.5 font-pixel text-[10px] font-bold ${entry.tagColor}`}
                >
                  {entry.tag}
                </span>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-stone-300">
                {entry.description}
              </p>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-stone-800 px-5 py-2.5">
          <span className="text-[11px] text-stone-400">
            Agradecimientos especiales a <strong className="font-semibold text-amber-300">Charly</strong>{' '}
            <em className="italic text-stone-300">&ldquo;nada podría ser mejor sin su ayuda(?)&rdquo;</em>
          </span>
          <button
            type="button"
            onClick={onClose}
            className="pixel-btn px-4 py-1.5 font-pixel text-xs font-bold text-amber-200"
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
}
