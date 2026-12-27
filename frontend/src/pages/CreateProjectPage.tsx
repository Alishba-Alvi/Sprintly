import { useState } from 'react';
import { FolderSimple, Flask, Globe, Kanban, Plant, RocketLaunch, Storefront, DeviceMobile, PaintBrush } from '@phosphor-icons/react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Check, Info, Pencil } from 'lucide-react';
import { useCreateProjectMutation, useGetMyProjectsQuery } from '../app/api';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import './createProject.css';

const ICONS = { folder: FolderSimple, rocket: RocketLaunch, board: Kanban, web: Globe, mobile: DeviceMobile, shop: Storefront, plant: Plant, lab: Flask, design: PaintBrush } as const;
const COLORS = { burgundy: '#801f39', peach: '#f2a891', sage: '#9db39b', forest: '#46695a', orchid: '#cd8cc7' } as const;
type ProjectStyle = { icon: keyof typeof ICONS; color: keyof typeof COLORS };

// "Scoutfarm AI" -> "SA", "Sprintly" -> "SPR"
function suggestKey(name: string) {
  const words = name.toUpperCase().replace(/[^A-Z ]/g, '').split(' ').filter(Boolean);
  return words.length > 1 ? words.map((w) => w[0]).join('').slice(0, 5) : (words[0] ?? '').slice(0, 3);
}

export default function CreateProjectPage() {
  useDocumentTitle('New project');
  const navigate = useNavigate();
  const { data: projects } = useGetMyProjectsQuery();
  const [createProject, { isLoading, error }] = useCreateProjectMutation();
  const [name, setName] = useState('');
  const [ownKey, setOwnKey] = useState<string | null>(null);
  const [description, setDescription] = useState('');
  const [style, setStyle] = useState<ProjectStyle>({ icon: 'folder', color: 'burgundy' });
  const Icon = ICONS[style.icon];
  const [picking, setPicking] = useState(false);
  const key = ownKey ?? suggestKey(name);
  const taken = projects?.some((p) => p.key === key);
  const ready = name.trim() && /^[A-Z]{2,5}$/.test(key) && !taken;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ready) return;
    try {
      const project = await createProject({ key, name: name.trim(), description }).unwrap();
      // Read back by the sidebar ring. The server has no fields for these yet.
      try {
        localStorage.setItem(`sprintly-colour-${project.name}`, COLORS[style.color]);
        localStorage.setItem(`sprintly-icon-${project.name}`, style.icon);
      } catch { /* storage is optional */ }
      navigate(`/projects/${project.id}/board`);
    } catch {
      // shown below the form
    }
  };

  return (
    <div className="cp" style={{ '--tone': COLORS[style.color] } as React.CSSProperties}>
      <Art />
      <form onSubmit={submit}>
        <h1>Create a project</h1>
        <p className="cp-lead">Bring your ideas to life. Organise, collaborate and get things done.</p>

        <div className="cp-top">
          <div className="cp-tile">
            <Icon size={44} />
            <button type="button" aria-label="Change icon" aria-expanded={picking} onClick={() => setPicking(!picking)}><Pencil size={14} /></button>
            {picking && (
              <div className="cp-picker">
                {Object.entries(ICONS).map(([id, Glyph]) => (
                  <button key={id} type="button" aria-label={id} aria-pressed={style.icon === id}
                    onClick={() => { setStyle({ ...style, icon: id as ProjectStyle['icon'] }); setPicking(false); }}>
                    <Glyph size={20} />
                  </button>
                ))}
              </div>
            )}
          </div>
          <div className="cp-field">
            <label htmlFor="cp-name">Project name</label>
            <input id="cp-name" autoFocus required maxLength={100} placeholder="Name your project..." value={name} onChange={(e) => setName(e.target.value)} />
          </div>
        </div>

        <label htmlFor="cp-key">Key <span title="The key starts every issue ID, like WEB-1"><Info size={14} /></span></label>
        <div className="cp-keyrow">
          <input id="cp-key" required maxLength={5} placeholder="WEB" value={key} aria-describedby="cp-help"
            onChange={(e) => setOwnKey(e.target.value.toUpperCase().replace(/[^A-Z]/g, ''))} />
          <small id="cp-help" className={taken ? 'cp-bad' : ''}>{taken ? 'You already use this key.' : '2 to 5 letters, used in issue IDs'}</small>
        </div>

        <fieldset>
          <legend>Colour</legend>
          {Object.entries(COLORS).map(([id, hex]) => (
            <label key={id} className="cp-swatch" style={{ '--swatch': hex } as React.CSSProperties}>
              <input type="radio" name="color" aria-label={id} checked={style.color === id} onChange={() => setStyle({ ...style, color: id as ProjectStyle['color'] })} />
              <Check size={18} />
            </label>
          ))}
          <select aria-label="Colour name" value={style.color} onChange={(e) => setStyle({ ...style, color: e.target.value as ProjectStyle['color'] })}>
            {Object.keys(COLORS).map((id) => <option key={id} value={id}>{id[0].toUpperCase() + id.slice(1)}</option>)}
          </select>
        </fieldset>

        <label htmlFor="cp-about">Description <em>(optional)</em></label>
        <textarea id="cp-about" rows={3} maxLength={500} placeholder="What is this project for?" value={description} onChange={(e) => setDescription(e.target.value)} />

        {error && <p role="alert" className="cp-bad">Could not create the project. Try a different key.</p>}
        <div className="cp-actions">
          <Link to="/projects">Cancel</Link>
          <button type="submit" disabled={!ready || isLoading}>{isLoading ? 'Creating…' : 'Create project'} <ArrowRight size={18} /></button>
        </div>
      </form>
    </div>
  );
}

/** Soft ribbons and a ringed folder that takes the chosen colour. */
function Art() {
  return (
    <svg className="cp-art" viewBox="0 0 700 940" preserveAspectRatio="xMaxYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id="a" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#f6d5d8" /><stop offset="1" stopColor="#fbeceb" /></linearGradient>
        <linearGradient id="b" x1="0" y1="0" x2="1" y2="0.6"><stop offset="0" stopColor="#e9bfc3" /><stop offset="1" stopColor="#5d1f2c" /></linearGradient>
      </defs>
      <path d="M330 0C210 150 150 330 300 440S640 470 700 370V0Z" fill="url(#a)" opacity="0.85" />
      <path d="M0 560C40 420 150 420 260 500S520 650 700 470V240C560 190 520 330 420 440S120 400 0 560Z" fill="url(#b)" opacity="0.75" />
      <path d="M60 640C220 560 330 700 500 690S650 590 700 570V940H330C300 800 200 700 60 640Z" fill="#dfe6da" opacity="0.6" />
      <g transform="rotate(12 350 340)">
        <ellipse cx="350" cy="350" rx="235" ry="52" fill="none" stroke="#f1b9c1" strokeWidth="13" />
        <path d="M210 235q0-28 28-28h72q18 0 28 17l10 16h112q28 0 28 28v162q0 28-28 28H238q-28 0-28-28Z" style={{ fill: 'var(--tone)' }} />
        <rect x="246" y="262" width="240" height="172" rx="22" fill="#f8d9dc" />
        <rect x="236" y="278" width="236" height="180" rx="22" style={{ fill: 'var(--tone)' }} />
        <rect x="236" y="278" width="236" height="180" rx="22" fill="#fff" opacity="0.12" />
        <path d="M115 350A235 52 0 0 0 585 350" fill="none" stroke="#f1b9c1" strokeWidth="13" />
      </g>
    </svg>
  );
}