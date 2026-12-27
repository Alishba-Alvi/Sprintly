import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, FolderSimplePlus, X } from '@phosphor-icons/react';
import { useCreateProjectMutation, useGetMyProjectsQuery } from '../app/api';
import './createProjectModal.css';

// The board and home pastels: the soft shade is shown, the deeper one is saved so initials stay readable.
const COLORS = {
  Wine: ['#f3dfe4', '#7c2438'],
  Pink: ['#fbdcf0', '#c43d6b'],
  Peach: ['#fbe6cc', '#a8620c'],
  Aqua: ['#c9edf7', '#0b736f'],
  Lilac: ['#dcd3fb', '#6443c4'],
} as const;

// "Scoutfarm AI" -> "SA", "Sprintly" -> "SPR"
function suggestKey(name: string) {
  const words = name.toUpperCase().replace(/[^A-Z ]/g, '').split(' ').filter(Boolean);
  return words.length > 1 ? words.map((w) => w[0]).join('').slice(0, 5) : (words[0] ?? '').slice(0, 3);
}

/** A dialog over the current screen for starting a project. Escape and the close button dismiss it. */
export function CreateProjectModal({ onClose }: { onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const nameInput = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();
  const { data: projects } = useGetMyProjectsQuery();
  const [createProject, { isLoading, error }] = useCreateProjectMutation();
  const [name, setName] = useState('');
  const [ownKey, setOwnKey] = useState<string | null>(null);
  const [description, setDescription] = useState('');
  const [colour, setColour] = useState<keyof typeof COLORS>('Wine');
  const key = ownKey ?? suggestKey(name);
  const taken = !!projects?.some((p) => p.key === key);
  const validKey = /^[A-Z]{2,5}$/.test(key) && !taken;
  const ready = !!name.trim() && validKey;
  const keyProblem = taken ? 'Already in use' : key.length === 1 ? 'Add one more letter' : '';

  useEffect(() => {
    const el = dialog.current;
    if (el && !el.open) el.showModal();
    nameInput.current?.focus();
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ready || isLoading) return;
    try {
      const project = await createProject({ key, name: name.trim(), description }).unwrap();
      // The server has no colour field yet, so the sidebar reads it from here.
      try {
        localStorage.setItem(`sprintly-colour-${project.name}`, COLORS[colour][1]);
      } catch { /* storage is optional */ }
      navigate(`/projects/${project.id}/board`);
    } catch {
      // shown above the button
    }
  };

  return (
    <dialog ref={dialog} className="cpm" aria-labelledby="cpm-title" onClose={onClose}
      style={{ '--soft': COLORS[colour][0], '--tone': COLORS[colour][1] } as React.CSSProperties}>
      <form onSubmit={submit}>
        <button type="button" className="cpm-close" aria-label="Close" onClick={onClose}><X size={18} /></button>
        <div className="cpm-body">
          <header className="cpm-head">
            {/* Same outline weight and soft tile as the sidebar, tinted with the chosen colour. */}
            <span className="cpm-icon" aria-hidden="true"><FolderSimplePlus size={20} weight="regular" /></span>
            <h2 id="cpm-title">Create project</h2>
          </header>

          <label className="cpm-field">
            <span>Name</span>
            <input ref={nameInput} required maxLength={100} placeholder="Website redesign" autoComplete="off" value={name} onChange={(e) => setName(e.target.value)} />
          </label>

          <div className="cpm-row">
            <label className="cpm-field">
              <span>Key {keyProblem && <em role="alert">{keyProblem}</em>}</span>
              <input required maxLength={5} placeholder="WEB" autoComplete="off" value={key} aria-invalid={!!keyProblem}
                onChange={(e) => setOwnKey(e.target.value.toUpperCase().replace(/[^A-Z]/g, ''))} />
            </label>
            <fieldset className="cpm-colours">
              <legend>Colour</legend>
              <div>
                {Object.entries(COLORS).map(([id, [soft, deep]]) => (
                  <label key={id} title={id} style={{ '--swatch': soft, '--deep': deep } as React.CSSProperties}>
                    <input type="radio" name="colour" aria-label={id} checked={colour === id} onChange={() => setColour(id as keyof typeof COLORS)} />
                    <Check size={13} weight="bold" aria-hidden="true" />
                  </label>
                ))}
              </div>
            </fieldset>
          </div>

          <label className="cpm-field">
            <span>Description <em>optional</em></span>
            <textarea rows={2} maxLength={500} placeholder="What is it for?" value={description} onChange={(e) => setDescription(e.target.value)} />
          </label>
          {error && <p role="alert" className="cpm-error">The project wasn’t created. Check your connection or try another key.</p>}
        </div>

        <footer className="cpm-foot">
          <span>{validKey ? <>First issue: <b>{key}-1</b></> : ''}</span>
          <button type="button" className="cpm-cancel" onClick={onClose}>Cancel</button>
          <button type="submit" className="cpm-primary" disabled={!ready || isLoading}>{isLoading ? 'Creating…' : 'Create'}</button>
        </footer>
      </form>
    </dialog>
  );
}
