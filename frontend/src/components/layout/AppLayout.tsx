import { Outlet, useLocation, useParams, useSearchParams } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { ProjectTabs } from './ProjectTabs';
import { CreateProjectModal } from '../CreateProjectModal';
import { CommandPalette } from '../CommandPalette';

export function AppLayout() {
  const location = useLocation();
  const { projectId } = useParams<{ projectId: string }>();

  // Moving between issues must not remount the page, or the panel loses its size.
  const from = (location.state as { from?: string } | null)?.from ?? 'board';
  const pageKey = location.pathname.replace(/\/issues\/(?!new$)[^/]+$/, from === 'issues' ? '/issues' : `/panel-${from}`);

  const [search, setSearch] = useSearchParams();
  const closeModal = () => setSearch((p) => { p.delete('new'); return p; }, { replace: true });

  return (
    <div style={{ display: 'flex', minHeight: '100vh', background: 'var(--bg-canvas)' }}>
      <Sidebar />
      <main style={{ flex: 1, minWidth: 0 }}>
        {projectId && <ProjectTabs projectId={projectId} />}
        <div key={pageKey} className="route-transition">
          <Outlet />
        </div>
      </main>
      {search.get('new') === 'project' && <CreateProjectModal onClose={closeModal} />}
      <CommandPalette />
      <style>{`
        .route-transition {
          animation: route-enter 0.28s ease-out;
        }
        @keyframes route-enter {
          from { opacity: 0.35; }
          to { opacity: 1; }
        }
        @media (prefers-reduced-motion: reduce) {
          .route-transition { animation: none; }
        }
      `}</style>
    </div>
  );
}