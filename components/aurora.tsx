/**
 * Sfondo "aura" creativo: 3 blob radiali sfocati che fluttuano lentamente.
 * Pure CSS (vedi globals.css). Rispetta prefers-reduced-motion.
 * Va messo dentro un contenitore `relative`, sta dietro al contenuto (-z).
 */
export function Aurora() {
  return (
    <div className="aurora" aria-hidden>
      <div className="aurora-blob aurora-1" />
      <div className="aurora-blob aurora-2" />
      <div className="aurora-blob aurora-3" />
      <div className="aurora-blob aurora-4" />
    </div>
  );
}
