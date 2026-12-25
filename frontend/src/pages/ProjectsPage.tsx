import { useState } from 'react';
import { useSelector } from 'react-redux';
import type { RootState } from '../app/store';
import { Plus, Search } from 'lucide-react';
import {
  useGetMyProjectsQuery,
  useCreateProjectMutation,
} from '../app/api';
import { WorkTiles } from '../components/WorkTiles';
import './banner.css';
import { ProjectCard } from '../components/ProjectCard';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Textarea } from '../components/ui/Textarea';
import { ErrorBanner } from '../components/ui/ErrorBanner';
import { EmptyState } from '../components/ui/EmptyState';
import { SkeletonCard } from '../components/ui/Skeleton';
import { useDocumentTitle } from '../hooks/useDocumentTitle';

function ProjectsPage() {
  useDocumentTitle('Projects');

  const { data: projects, isLoading, error } = useGetMyProjectsQuery();
  const [createProject, { isLoading: isCreating, error: createError }] =
    useCreateProjectMutation();
  const user = useSelector((state: RootState) => state.auth.user);
  const [search, setSearch] = useState('');
  const shown = projects?.filter((p) => `${p.name} ${p.key}`.toLowerCase().includes(search.toLowerCase()));
  const [showForm, setShowForm] = useState(false);

  const [key, setKey] = useState('');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await createProject({ key, name, description }).unwrap();
      setKey('');
      setName('');
      setDescription('');
      setShowForm(false);
    } catch (err) {
      // handled by createError
    }
  };

  return (
    <div>
      <section className="hero">
        <div>
          <span className="kicker">{new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}</span>
          <h1>{new Date().getHours() < 12 ? 'Good morning' : new Date().getHours() < 18 ? 'Good afternoon' : 'Good evening'}{user?.name ? `, ${user.name.split(' ')[0]}` : ''}</h1>
          <p>
            {projects ? `You’re part of ${projects.length} ${projects.length === 1 ? 'project' : 'projects'}.` : 'Loading your projects…'}
          </p>
        </div>
        <WorkTiles projectIds={projects?.map((x) => x.id) ?? []} />
      </section>

      <div style={{ padding: 'var(--space-6)', display: 'flex', flexDirection: 'column', gap: 'var(--space-5)' }}>
        <div className="toolbar">
          {projects && projects.length > 0 && (
            <label className="search">
              <Search size={16} />
              <input aria-label="Search projects" placeholder="Search projects" value={search} onChange={(e) => setSearch(e.target.value)} />
            </label>
          )}
          <Button variant="primary" icon={<Plus size={16} />} onClick={() => setShowForm((v) => !v)}>
            {showForm ? 'Cancel' : 'New project'}
          </Button>
        </div>

        {showForm && (
          <Card padding="lg">
            <h3 style={{ fontSize: 'var(--text-lg)', marginBottom: 'var(--space-4)' }}>
              Create a project
            </h3>
            <form
              onSubmit={handleCreate}
              style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)', maxWidth: 460 }}
            >
              <Input
                label="Key (2-5 uppercase letters)"
                value={key}
                onChange={(e) => setKey(e.target.value.toUpperCase())}
                minLength={2}
                maxLength={5}
                pattern="^[A-Z]{2,5}$"
                placeholder="PT"
                required
              />
              <Input
                label="Name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={100}
                placeholder="Sprintly"
                required
              />
              <Textarea
                label="Description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="What is this project for?"
              />
              {createError && (
                <ErrorBanner message="Could not create project — check the key is unique and correctly formatted." />
              )}
              <Button type="submit" variant="primary" loading={isCreating} style={{ alignSelf: 'flex-start' }}>
                Create project
              </Button>
            </form>
          </Card>
        )}

        {isLoading && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 'var(--space-4)' }}>
            <SkeletonCard />
            <SkeletonCard />
            <SkeletonCard />
          </div>
        )}

        {error && <ErrorBanner message="Failed to load your projects. Try refreshing." />}

        {projects && projects.length === 0 && (
          <EmptyState
            title="No projects yet"
            description="Create your first project to start organizing issues and inviting your team."
            action={
              <Button variant="primary" onClick={() => setShowForm(true)}>
                Create a project
              </Button>
            }
          />
        )}

        {shown && shown.length === 0 && search && <p>No project matches “{search}”.</p>}

        <div className="project-grid">
          {shown?.map((project, index) => (
            <ProjectCard key={project.id} project={project} index={index} />
          ))}
          {shown && shown.length > 0 && !search && (
            <button type="button" className="new-tile" onClick={() => { setShowForm(true); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>
              <Plus size={28} />
              Start a new project
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export default ProjectsPage;