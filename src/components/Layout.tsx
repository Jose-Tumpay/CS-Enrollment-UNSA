import { Link, useLocation } from 'wouter';
import { useTheme } from 'next-themes';
import {
  BarChart3,
  GraduationCap,
  GitCompare,
  HelpCircle,
  History,
  LayoutGrid,
  LogOut,
  Moon,
  Sun,
  SquareCheck,
} from 'lucide-react';
import { useStudentStore } from '../hooks/useStudentStore';

interface LayoutProps {
  children: React.ReactNode;
}

const navItems = [
  { href: '/malla', label: 'Malla', icon: LayoutGrid },
  { href: '/simulador', label: 'Simulador', icon: SquareCheck },
  { href: '/historial', label: 'Historial', icon: History },
  { href: '/progreso', label: 'Progreso', icon: BarChart3 },
  { href: '/comparador', label: 'Comparador', icon: GitCompare },
];

function isCurrentPath(location: string, href: string) {
  return location === href || (href === '/dashboard' && location === '/');
}

export function Layout({ children }: LayoutProps) {
  const [location] = useLocation();
  const { theme, setTheme } = useTheme();
  const { resetProfile } = useStudentStore();
  const isDark = theme === 'dark';
  const themeLabel = isDark ? 'Cambiar a tema claro' : 'Cambiar a tema oscuro';
  const ThemeIcon = isDark ? Sun : Moon;

  const themeControl = (mobile = false) => (
    <button
      type="button"
      onClick={() => setTheme(isDark ? 'light' : 'dark')}
      aria-label={themeLabel}
      title={themeLabel}
      className={`group relative flex items-center justify-center rounded-xl text-mut transition-colors hover:bg-surf2 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 ${
        mobile ? 'h-11 w-11 shrink-0' : 'h-11 w-11'
      }`}
    >
      <ThemeIcon aria-hidden="true" className="h-5 w-5" />
      <span
        role="tooltip"
        className="pointer-events-none absolute left-full top-1/2 z-[60] ml-3 -translate-y-1/2 whitespace-nowrap rounded-lg border border-black/10 bg-surf px-3 py-2 text-xs font-medium text-foreground opacity-0 shadow-xl transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100 dark:border-white/10 max-[719px]:hidden"
      >
        {themeLabel}
      </span>
    </button>
  );

  return (
    <div className="app-space flex h-[100dvh] w-full overflow-hidden text-foreground print:h-auto print:overflow-visible print:bg-white">
      <aside
        aria-label="Navegación principal"
        className="dock-glass fixed left-4 top-1/2 z-50 hidden -translate-y-1/2 flex-col items-center rounded-2xl border border-black/10 border-t-black/10 bg-white/70 px-2 py-3 backdrop-blur-xl dark:border-white/10 dark:border-t-white/10 dark:bg-zinc-900/60 min-[720px]:flex print:hidden"
      >
        <Link
          href="/dashboard"
          aria-label="Ir al Dashboard"
          aria-current={isCurrentPath(location, '/dashboard') ? 'page' : undefined}
          className={`group relative mb-3 flex h-11 w-11 items-center justify-center rounded-xl transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 ${
            isCurrentPath(location, '/dashboard')
              ? 'bg-indigo-500/10 text-indigo-700 dark:bg-indigo-400/15 dark:text-indigo-300'
              : 'text-mut hover:bg-surf2 hover:text-foreground'
          }`}
        >
          <GraduationCap aria-hidden="true" className="h-5 w-5" />
          <span
            role="tooltip"
            className="pointer-events-none absolute left-full top-1/2 z-[60] ml-3 -translate-y-1/2 whitespace-nowrap rounded-lg border border-black/10 bg-surf px-3 py-2 text-xs font-medium text-foreground opacity-0 shadow-xl transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100 dark:border-white/10"
          >
            Dashboard
          </span>
        </Link>

        <nav aria-label="Secciones" className="flex flex-col items-center gap-1">
          {navItems.map((item) => {
            const active = isCurrentPath(location, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-label={item.label}
                aria-current={active ? 'page' : undefined}
                className={`group relative flex h-11 w-11 items-center justify-center rounded-xl transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 ${
                  active
                    ? 'bg-indigo-500/10 text-indigo-700 dark:bg-indigo-400/15 dark:text-indigo-300'
                    : 'text-mut hover:bg-surf2 hover:text-foreground'
                }`}
              >
                <item.icon aria-hidden="true" className="h-5 w-5" />
                <span
                  role="tooltip"
                  className="pointer-events-none absolute left-full top-1/2 z-[60] ml-3 -translate-y-1/2 whitespace-nowrap rounded-lg border border-black/10 bg-surf px-3 py-2 text-xs font-medium text-foreground opacity-0 shadow-xl transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100 dark:border-white/10"
                >
                  {item.label}
                </span>
              </Link>
            );
          })}
        </nav>

        <div aria-hidden="true" className="my-2 h-px w-8 bg-line/70" />
        <Link
          href="/ayuda"
          aria-label="Ayuda"
          aria-current={isCurrentPath(location, '/ayuda') ? 'page' : undefined}
          className="group relative flex h-11 w-11 items-center justify-center rounded-xl text-mut transition-colors hover:bg-surf2 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
        >
          <HelpCircle aria-hidden="true" className="h-5 w-5" />
          <span
            role="tooltip"
            className="pointer-events-none absolute left-full top-1/2 z-[60] ml-3 -translate-y-1/2 whitespace-nowrap rounded-lg border border-black/10 bg-surf px-3 py-2 text-xs font-medium text-foreground opacity-0 shadow-xl transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100 dark:border-white/10"
          >
            Ayuda
          </span>
        </Link>

        <div aria-hidden="true" className="my-2 h-px w-8 bg-line/70" />
        {themeControl()}
        <button
          type="button"
          aria-label="Reiniciar perfil de estudiante"
          title="Reiniciar perfil"
          onClick={() => {
            if (window.confirm('¿Estás seguro de reiniciar tu perfil? Se borrará todo tu progreso.')) {
              resetProfile();
            }
          }}
          className="group relative flex h-11 w-11 items-center justify-center rounded-xl text-mut transition-colors hover:bg-rose-500/10 hover:text-rose-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400"
        >
          <LogOut aria-hidden="true" className="h-5 w-5" />
          <span
            role="tooltip"
            className="pointer-events-none absolute left-full top-1/2 z-[60] ml-3 -translate-y-1/2 whitespace-nowrap rounded-lg border border-black/10 bg-surf px-3 py-2 text-xs font-medium text-foreground opacity-0 shadow-xl transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100 dark:border-white/10"
          >
            Reiniciar perfil
          </span>
        </button>
      </aside>

      <main className="relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden min-[720px]:pl-28 print:overflow-visible print:pl-0">
        <header className="flex shrink-0 items-center justify-between border-b border-line/50 bg-surf/70 px-4 py-3 backdrop-blur-md min-[720px]:hidden print:hidden">
          <Link
            href="/dashboard"
            aria-label="UNSA CSync: ir al Dashboard"
            className="flex items-center gap-2 rounded-lg font-semibold text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
          >
            <GraduationCap aria-hidden="true" className="h-5 w-5 text-indigo-400" />
            UNSA CSync
          </Link>
          <Link
            href="/ayuda"
            aria-label="Ayuda"
            className="flex h-10 w-10 items-center justify-center rounded-xl text-mut hover:bg-surf2 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
          >
            <HelpCircle aria-hidden="true" className="h-5 w-5" />
          </Link>
        </header>

        <div className="min-h-0 flex-1 overflow-auto bg-transparent [padding-bottom:calc(6rem+env(safe-area-inset-bottom))] min-[720px]:pb-0 print:overflow-visible print:bg-white">
          {children}
        </div>

        <nav
          aria-label="Navegación principal"
          className="dock-glass fixed bottom-0 left-0 right-0 z-50 flex w-full max-w-none translate-x-0 items-center justify-center gap-0.5 rounded-t-2xl rounded-b-none border-x-0 border-b-0 border-t border-black/10 bg-white/90 px-1.5 pb-[calc(env(safe-area-inset-bottom)+0.5rem)] pt-2 backdrop-blur-xl sm:gap-1 sm:px-2 dark:border-t-white/10 dark:bg-zinc-950/90 min-[720px]:hidden print:hidden"
        >
          {navItems.map((item) => {
            const active = isCurrentPath(location, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-label={item.label}
                aria-current={active ? 'page' : undefined}
                className={`flex min-w-11 flex-col items-center justify-center gap-1 rounded-xl px-2 py-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 ${
                  active
                    ? 'bg-indigo-500/10 text-indigo-700 dark:bg-indigo-400/15 dark:text-indigo-300'
                    : 'text-mut hover:bg-surf2 hover:text-foreground'
                }`}
              >
                <item.icon aria-hidden="true" className="h-5 w-5" />
                {active && <span className="max-w-16 truncate text-[10px] font-medium max-[399px]:hidden">{item.label}</span>}
              </Link>
            );
          })}
          {themeControl(true)}
        </nav>
      </main>
    </div>
  );
}
