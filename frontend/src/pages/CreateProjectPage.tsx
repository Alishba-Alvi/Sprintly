import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useCreateProjectMutation, useGetMyProjectsQuery } from '../app/api';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import './createProject.css';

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
  const key = ownKey ?? suggestKey(name);
  const taken = projects?.some((p) => p.key === key);
  const ready = name.trim() && /^[A-Z]{2,5}$/.test(key) && !taken;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ready) return;
    try {
      const project = await createProject({ key, name: name.trim(), description }).unwrap();
      navigate(`/projects/${project.id}/board`);
    } catch {
      // shown below the form
    }
  };

  return (
    <div className="np">
      <form onSubmit={submit}>
        <h1>New project</h1>
        <p className="np-lead">Name it, and we suggest a short key for you.</p>

        <label htmlFor="np-name">Project name</label>
        <input id="np-name" autoFocus required maxLength={100} placeholder="e.g. Scoutfarm AI" value={name} onChange={(e) => setName(e.target.value)} />

        <label htmlFor="np-key">Key</label>
        <input id="np-key" required maxLength={5} value={key} aria-describedby="np-key-help"
          onChange={(e) => setOwnKey(e.target.value.toUpperCase().replace(/[^A-Z]/g, ''))} />
        <small id="np-key-help" className={taken ? 'np-bad' : ''}>
          {taken ? 'You already have a project with this key.' : `2 to 5 letters. Issues will be numbered ${key || 'KEY'}-1, ${key || 'KEY'}-2.`}
        </small>

        <label htmlFor="np-about">Description <em>optional</em></label>
        <textarea id="np-about" rows={3} placeholder="What is this project for?" value={description} onChange={(e) => setDescription(e.target.value)} />

        {error && <p role="alert" className="np-bad">Could not create the project. That key may already be in use, so try another.</p>}
        <div className="np-actions">
          <Link to="/projects">Cancel</Link>
          <button type="submit" disabled={!ready || isLoading}>{isLoading ? 'Creating…' : 'Create project'}</button>
        </div>
      </form>
    </div>
  );
}
