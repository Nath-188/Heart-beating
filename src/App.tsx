import { useCallback, useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Eye,
  EyeOff,
  RotateCcw,
  SlidersHorizontal,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { CodeRainBackground } from './components/CodeRainBackground';
import {
  ExperiencePhase,
  ExperienceScene,
  HeartCodeCanvas,
} from './components/HeartCodeCanvas';
import { soundEngine } from './utils/sound';

function readInitialParams() {
  if (typeof window === 'undefined') {
    return { msg: 'i LOVE you', para: '' };
  }
  const params = new URLSearchParams(window.location.search);
  const rawMsg = params.get('msg')?.trim();
  const rawPara = params.get('para')?.trim();
  return {
    msg: rawMsg ? rawMsg.slice(0, 28) : 'i LOVE you',
    para: rawPara ? rawPara.slice(0, 48) : '',
  };
}

export default function App() {
  const initial = readInitialParams();

  const [scene, setScene] = useState<ExperienceScene>('none');
  const [phase, setPhase] = useState<ExperiencePhase>('idle');
  const [replayKey, setReplayKey] = useState(0);

  const [message, setMessage] = useState(initial.msg);
  const [dedication, setDedication] = useState(initial.para);

  const [soundOn, setSoundOn] = useState(true);
  const [controlsHidden, setControlsHidden] = useState(false);
  const [editorOpen, setEditorOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const [draftMsg, setDraftMsg] = useState(initial.msg);
  const [draftPara, setDraftPara] = useState(initial.para);

  const handleIgniteScene = useCallback(
    (target: 'heart' | 'couple' | 'garden') => {
      soundEngine.setEnabled(soundOn);
      soundEngine.unlock();
      setEditorOpen(false);
      setScene(target);
      setPhase('igniting');
    },
    [soundOn]
  );

  const handlePhaseChange = useCallback((next: ExperiencePhase) => {
    setPhase(next);
  }, []);

  const handleReplay = useCallback(() => {
    setEditorOpen(false);
    setScene('none');
    setPhase('idle');
    setReplayKey((k) => k + 1);
  }, []);

  const toggleSound = useCallback(() => {
    setSoundOn((prev) => {
      const next = !prev;
      soundEngine.setEnabled(next);
      return next;
    });
  }, []);

  const applyCustomMessage = (e: React.FormEvent) => {
    e.preventDefault();
    const nextMsg = draftMsg.trim() || 'i LOVE you';
    const nextPara = draftPara.trim();
    setMessage(nextMsg);
    setDedication(nextPara);
    setEditorOpen(false);

    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      if (nextMsg === 'i LOVE you') {
        url.searchParams.delete('msg');
      } else {
        url.searchParams.set('msg', nextMsg);
      }
      if (!nextPara) {
        url.searchParams.delete('para');
      } else {
        url.searchParams.set('para', nextPara);
      }
      window.history.replaceState({}, '', url.toString());
    }
  };

  const handleCopyLink = async () => {
    if (typeof window === 'undefined') return;
    const url = new URL(window.location.href);
    const nextMsg = draftMsg.trim() || 'i LOVE you';
    const nextPara = draftPara.trim();
    if (nextMsg === 'i LOVE you') url.searchParams.delete('msg');
    else url.searchParams.set('msg', nextMsg);
    if (!nextPara) url.searchParams.delete('para');
    else url.searchParams.set('para', nextPara);

    try {
      await navigator.clipboard.writeText(url.toString());
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard might be restricted in embedded preview
    }
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (editorOpen) setEditorOpen(false);
        else if (controlsHidden) setControlsHidden(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [editorOpen, controlsHidden]);

  const showToolbar = phase === 'beating' && !controlsHidden;

  return (
    <main className="relative w-screen h-screen bg-black overflow-hidden select-none">
      {/* Ultra-subtle background numbers & code layer (appears after click) */}
      <CodeRainBackground
        active={scene !== 'none' && phase !== 'idle'}
        message={message}
      />

      {/* Main interactive dark stage: two secret spots, red code heart, and hugging code girls + outline heart */}
      <HeartCodeCanvas
        scene={scene}
        phase={phase}
        message={message}
        dedication={dedication}
        replayKey={replayKey}
        onIgniteScene={handleIgniteScene}
        onPhaseChange={handlePhaseChange}
      />

      {/* Quiet post-reveal bottom controls */}
      {showToolbar && (
        <nav
          aria-label="Controles de la escena"
          className="fixed bottom-5 left-1/2 -translate-x-1/2 z-30 flex items-center gap-1 px-2 py-1.5 rounded-xl bg-zinc-950/80 border border-rose-950/50 backdrop-blur-md transition-opacity duration-500"
        >
          <button
            type="button"
            onClick={handleReplay}
            className="inline-flex items-center gap-2 px-3.5 py-2 min-h-[40px] rounded-lg text-xs font-medium text-zinc-300 hover:text-rose-200 hover:bg-rose-950/40 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
          >
            <RotateCcw className="w-3.5 h-3.5 text-rose-400" />
            <span>Reiniciar</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setDraftMsg(message);
              setDraftPara(dedication);
              setEditorOpen((o) => !o);
            }}
            className="inline-flex items-center gap-2 px-3.5 py-2 min-h-[40px] rounded-lg text-xs font-medium text-zinc-300 hover:text-rose-200 hover:bg-rose-950/40 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-rose-400" />
            <span>Personalizar</span>
          </button>

          <button
            type="button"
            onClick={toggleSound}
            aria-pressed={soundOn}
            className="inline-flex items-center gap-2 px-3.5 py-2 min-h-[40px] rounded-lg text-xs font-medium text-zinc-300 hover:text-rose-200 hover:bg-rose-950/40 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
          >
            {soundOn ? (
              <Volume2 className="w-3.5 h-3.5 text-rose-400" />
            ) : (
              <VolumeX className="w-3.5 h-3.5 text-zinc-500" />
            )}
            <span>{soundOn ? 'Sonido activo' : 'Sonido'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setEditorOpen(false);
              setControlsHidden(true);
            }}
            aria-label="Ocultar controles"
            className="inline-flex items-center gap-2 px-3 py-2 min-h-[40px] rounded-lg text-xs font-medium text-zinc-400 hover:text-zinc-200 hover:bg-white/5 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
          >
            <EyeOff className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Ocultar</span>
          </button>
        </nav>
      )}

      {/* Discreet restore button when UI is hidden */}
      {phase === 'beating' && controlsHidden && (
        <button
          type="button"
          onClick={() => setControlsHidden(false)}
          aria-label="Mostrar controles"
          className="fixed bottom-4 right-4 z-30 inline-flex items-center justify-center w-10 h-10 rounded-lg text-zinc-600 hover:text-rose-300 hover:bg-zinc-900/60 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
        >
          <Eye className="w-4 h-4" />
        </button>
      )}

      {/* Minimal Customization Popover */}
      {editorOpen && phase === 'beating' && (
        <div
          role="dialog"
          aria-label="Personalizar mensaje del corazón"
          className="fixed bottom-20 left-1/2 -translate-x-1/2 z-40 w-[calc(100vw-2rem)] max-w-sm p-5 rounded-xl bg-zinc-950/95 border border-rose-950/70 backdrop-blur-md shadow-2xl"
        >
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-medium text-zinc-100">
              Personalizar mensaje
            </h2>
            <button
              type="button"
              onClick={() => setEditorOpen(false)}
              aria-label="Cerrar"
              className="p-1.5 rounded-md text-zinc-400 hover:text-zinc-100 hover:bg-white/5 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <form onSubmit={applyCustomMessage} className="space-y-4">
            <div>
              <label
                htmlFor="heart-msg"
                className="block text-xs text-zinc-400 mb-1.5"
              >
                Mensaje en el código
              </label>
              <input
                id="heart-msg"
                type="text"
                maxLength={28}
                value={draftMsg}
                onChange={(e) => setDraftMsg(e.target.value)}
                placeholder="i LOVE you"
                className="w-full px-3 py-2 rounded-lg bg-black border border-zinc-800 text-sm font-code text-rose-200 placeholder:text-zinc-600 focus:outline-none focus:border-rose-500"
              />
            </div>

            <div>
              <label
                htmlFor="heart-para"
                className="block text-xs text-zinc-400 mb-1.5"
              >
                Dedicatoria debajo del corazón (opcional)
              </label>
              <input
                id="heart-para"
                type="text"
                maxLength={48}
                value={draftPara}
                onChange={(e) => setDraftPara(e.target.value)}
                placeholder="Para ti"
                className="w-full px-3 py-2 rounded-lg bg-black border border-zinc-800 text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-rose-500"
              />
            </div>

            <div className="flex items-center justify-between gap-2 pt-1">
              <button
                type="button"
                onClick={handleCopyLink}
                className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] rounded-lg border border-zinc-800 text-xs font-medium text-zinc-300 hover:text-white hover:border-zinc-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-rose-400" />
                    <span>Enlace copiado</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5 text-zinc-400" />
                    <span>Copiar enlace</span>
                  </>
                )}
              </button>

              <button
                type="submit"
                className="px-4 py-2 min-h-[40px] rounded-lg bg-rose-600 hover:bg-rose-500 text-xs font-medium text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Aplicar
              </button>
            </div>
          </form>
        </div>
      )}
    </main>
  );
}
