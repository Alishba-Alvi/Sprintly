import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Plus, Search } from 'lucide-react';
import { useGetMyProjectsQuery } from '../app/api';
import './projects.css';
import { ProjectCard } from '../components/ProjectCard';
import { Button } from '../components/ui/Button';
import { ErrorBanner } from '../components/ui/ErrorBanner';
import { EmptyState } from '../components/ui/EmptyState';
import { SkeletonCard } from '../components/ui/Skeleton';
import { useDocumentTitle } from '../hooks/useDocumentTitle';

function ProjectsPage() {
  useDocumentTitle('Projects');

  const { data: projects, isLoading, error } = useGetMyProjectsQuery();
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const shown = projects?.filter((p) => `${p.name} ${p.key}`.toLowerCase().includes(search.toLowerCase()));
  return (
    <div>
      <div style={{ padding: 'var(--space-6)', display: 'flex', flexDirection: 'column', gap: 'var(--space-5)' }}>
        <div className="pj-head">
          <h1>Projects</h1>
          {projects && projects.length > 0 && (
            <label className="search">
              <Search size={16} />
              <input aria-label="Search projects" placeholder="Search projects" value={search} onChange={(e) => setSearch(e.target.value)} />
            </label>
          )}
          <Link className="pj-new" to={{ search: '?new=project' }}>New project</Link>
        </div>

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
              <Button variant="primary" onClick={() => navigate({ search: '?new=project' })}>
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
            <button type="button" className="new-tile" onClick={() => navigate({ search: '?new=project' })}>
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