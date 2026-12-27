import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Check } from 'lucide-react';
import { useCreateProjectMutation, useGetMyProjectsQuery } from '../app/api';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { ProgressRing } from '../components/layout/ProgressRing';
import './createProject.css';

// "Website Redesign" -> "WEB", "Mobile Banking App" -> "MBA"
function suggestKey(name: string) {
  const words = name.toUpperCase().replace(/[^A-Z ]/g, '').split(' ').filter(Boolean);
  return words.length > 2 ? words.map((w) => w[0]).join('').slice(0, 5) : (words[0] ?? '').slice(0, 3);
}

// Each colour has a deep tone for the ring and a soft one for the preview.
const COLOURS = [
  ['Burgundy', '#7c2438', '#fbe4ea'],
  ['Peach', '#b25a34', '#fde9d6'],
  ['Olive', '#5d7049', '#e8f0dc'],
  ['Teal', '#14756f', '#d9f1ee'],
  ['Blue', '#2563a8', '#deebfa'],
  ['Lilac', '#6d55a8', '#ebe5fa'],
] as const;

export default function CreateProjectPage() {
  useDocumentTitle('New project');
  const navigate = useNavigate();
  const { data: projects } = useGetMyProjectsQuery();
  const [createProject, { isLoading, error }] = useCreateProjectMutation();
  const [name, setName] = useState('');
  const [ownKey, setOwnKey] = useState<string | null>(null);
  const [description, setDescription] = useState('');
  const [[colour, tone, tint], setColour] = useState<(typeof COLOURS)[number]>(COLOURS[0]);
  const key = ownKey ?? suggestKey(name);
  const taken = projects?.some((p) => p.key === key);
  const ready = name.trim() && /^[A-Z]{2,5}$/.test(key) && !taken;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ready) return;
    try {
      const project = await createProject({ key, name: name.trim(), description }).unwrap();
      try { localStorage.setItem(`sprintly-colour-${project.name}`, tone); } catch { /* storage is optional */ }
      navigate(`/projects/${project.id}/board`);
    } catch {
      // shown below the form
    }
  };

  return (
    <div className="np" style={{ '--tone': tone, '--tint': tint } as React.CSSProperties}>
      <h1>Create a project</h1>

      <div className="np-grid">
        <form className="np-card" onSubmit={submit}>
          <div className="np-row">
            <label>
              Project name
              <input autoFocus required maxLength={100} placeholder="e.g. Website Redesign" value={name} onChange={(e) => setName(e.target.value)} />
            </label>
            <label>
              Key
              <input required maxLength={5} placeholder="WEB" value={key} aria-describedby="np-key-help" aria-invalid={taken || undefined}
                onChange={(e) => setOwnKey(e.target.value.toUpperCase().replace(/[^A-Z]/g, ''))} />
            </label>
          </div>
          <small id="np-key-help" className={taken ? 'np-bad' : ''}>
            {taken ? 'That key is already used.' : `Issues will look like ${key || 'KEY'}-1`}
          </small>

          <label>
            <span>Description <em>optional</em></span>
            <textarea rows={3} placeholder="What are you building?" value={description} onChange={(e) => setDescription(e.target.value)} />
          </label>

          <fieldset>
            <legend>Colour</legend>
            {COLOURS.map((c) => (
              <label key={c[0]} className="np-swatch" title={c[0]} style={{ background: c[1] }}>
                <input type="radio" name="colour" aria-label={c[0]} checked={colour === c[0]} onChange={() => setColour(c)} />
                <Check size={17} strokeWidth={3} aria-hidden="true" />
              </label>
            ))}
          </fieldset>

          {error && <p role="alert" className="np-bad">Could not create the project. That key may already be in use, so try another.</p>}
          <div className="np-actions">
            <Link to="/projects">Cancel</Link>
            <button type="submit" disabled={!ready || isLoading}>{isLoading ? 'Creating…' : 'Create project'}</button>
          </div>
        </form>

        <aside className="np-preview" aria-label="Preview">
          <span className="np-badge" key={colour + name.trim().charAt(0)}>
            <ProgressRing pct={ready ? 100 : name.trim() ? 60 : 15} index={0} name={name.trim() || '?'} colour={tone} />
          </span>
          <h2 className={name.trim() ? '' : 'np-ghost'}>{name.trim() || 'Project name'}</h2>
          {key && <p className="np-meta">{key}</p>}
          {description.trim() && <p className="np-about">{description.trim()}</p>}
        </aside>
      </div>
    </div>
  );
}
