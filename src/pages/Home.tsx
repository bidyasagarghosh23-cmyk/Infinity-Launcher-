import { useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  ArrowRight,
  Boxes,
  Check,
  ChevronDown,
  Coffee,
  Compass,
  Cpu,
  Download,
  Flag,
  FolderOpen,
  Gauge,
  Newspaper,
  Palette,
  Play,
  Plus,
  Puzzle,
  Shirt,
  Square,
  Star,
  WifiOff,
  Wrench,
  Zap,
} from 'lucide-react';
import { useLauncher, selectSelectedInstance } from '../store/launcher';
import { Badge, Card, SectionHeading } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { BlockIcon } from '../components/brand/BlockIcon';
import { LoaderBadge } from '../components/brand/LoaderBadge';
import { Progress } from '../components/ui/Progress';
import { CreateInstanceModal } from '../components/features/CreateInstanceModal';
import { api } from '../lib/api';
import { openExternal } from '../lib/bridge';
import { cn, formatPlaytime, formatRelative, javaLaunchLimitation, LOADER_LABEL, requiredJava } from '../lib/util';
import type { Route } from '../store/launcher';
import type { AppearanceProfile } from '../lib/types';

const NEWS = [
  {
    tag: '2.0',
    title: 'Infinity Client 2.0 is here',
    body: 'New dashboard, command palette, favorites, screenshots, world backups and modpack import.',
    tone: 'brand' as const,
    image: '/images/news-20.jpg',
  },
  {
    tag: 'Android',
    title: 'Amethyst engine handoff',
    body: 'Open the Amethyst Android engine from the Engine page. In-app Java gameplay is still being verified.',
    tone: 'warn' as const,
    image: '/images/news-amethyst.jpg',
  },
  {
    tag: 'Content',
    title: 'Modrinth + CurseForge',
    body: 'Browse mods, packs, shaders, worlds and modpacks. CurseForge needs an owner-configured API key.',
    tone: 'info' as const,
    image: '/images/news-content.jpg',
  },
];

const PROFILE_BLURBS: Record<string, string> = {
  battery: 'Stretch battery life and keep frames steady on lighter hardware.',
  balanced: 'A great balance of performance and visual quality.',
  quality: 'Push render distance, particles and visuals to the max.',
};

/** Small glass chip used inside the hero. */
function HeroChip({ icon, children, className }: { icon: ReactNode; children: ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-black/40 px-3 py-1.5 text-[12px] font-medium text-white/75 backdrop-blur-sm',
        className,
      )}
    >
      <span className="text-white/45">{icon}</span>
      {children}
    </span>
  );
}

export function Home() {
  const instances = useLauncher((s) => s.instances);
  const settings = useLauncher((s) => s.settings);
  const system = useLauncher((s) => s.system);
  const progress = useLauncher((s) => s.progress);
  const running = useLauncher((s) => s.running);
  const selected = useLauncher(selectSelectedInstance);
  const play = useLauncher((s) => s.play);
  const stop = useLauncher((s) => s.stop);
  const install = useLauncher((s) => s.install);
  const setRoute = useLauncher((s) => s.setRoute);
  const selectInstance = useLauncher((s) => s.selectInstance);
  const patchSettings = useLauncher((s) => s.patchSettings);
  const toast = useLauncher((s) => s.toast);
  const [createOpen, setCreateOpen] = useState(false);
  const [handoffBusy, setHandoffBusy] = useState(false);
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [modCount, setModCount] = useState(0);
  const [look, setLook] = useState<AppearanceProfile | null>(null);

  const limitation = javaLaunchLimitation(system);
  const isRunning = selected ? running[selected.id]?.running ?? false : false;
  const installing = selected ? progress[selected.id] : undefined;
  const favorites = settings?.favoriteInstances ?? [];
  const recent = useMemo(
    () => [...instances].sort((a, b) => (b.lastPlayed ?? 0) - (a.lastPlayed ?? 0)).slice(0, 4),
    [instances],
  );
  const profile = settings?.performanceProfile ?? 'balanced';
  const profileId = ['battery', 'balanced', 'quality'].includes(profile) ? profile : 'balanced';

  // Mods installed in the selected instance — surfaced as a hero chip.
  useEffect(() => {
    let alive = true;
    if (!selected) {
      setModCount(0);
      return;
    }
    api
      .listContent(selected.id, 'mod')
      .then((items) => { if (alive) setModCount(items.length); })
      .catch(() => { if (alive) setModCount(0); });
    return () => { alive = false; };
  }, [selected]);

  // First saved look powers the "Your Look" card.
  useEffect(() => {
    let alive = true;
    api.listAppearance()
      .then((profiles) => { if (alive) setLook(profiles[0] ?? null); })
      .catch(() => { if (alive) setLook(null); });
    return () => { alive = false; };
  }, []);

  async function toggleFavorite(id: string) {
    try {
      const next = await api.setFavoriteInstance(id, !favorites.includes(id));
      await patchSettings(next);
    } catch (err) { toast({ title: 'Could not update favorite', description: String(err), tone: 'error' }); }
  }

  async function androidHandoff() {
    setHandoffBusy(true);
    try {
      await api.openAndroidEngine();
      toast({ title: 'Opening Amethyst', description: 'Select or import your instance there. Infinity keeps your library, content and looks in sync on this device.', tone: 'info' });
    } catch (err) {
      toast({ title: 'Amethyst not available', description: 'Install the Amethyst Android engine, then try again. ' + String(err), tone: 'error' });
    } finally { setHandoffBusy(false); }
  }

  const quick: Array<{ route: Route; label: string; icon: typeof Boxes; blurb: string }> = [
    { route: 'discover', label: 'Discover', icon: Compass, blurb: 'Mods · packs · shaders' },
    { route: 'content', label: 'Content', icon: Puzzle, blurb: 'Toggle & update' },
    { route: 'tools', label: 'Tools', icon: Wrench, blurb: 'Screenshots · backups' },
    { route: 'appearance', label: 'Your look', icon: Palette, blurb: 'Skins · capes' },
  ];

  const orderedRecent = [...recent].sort(
    (a, b) => Number(favorites.includes(b.id)) - Number(favorites.includes(a.id)),
  );

  return (
    <div className="mx-auto flex w-full max-w-[1400px] flex-col gap-5">
      {/* Hero ------------------------------------------------------------- */}
      <Card className="relative min-h-[330px] overflow-hidden border-white/[0.08]">
        <img src="/images/infinity-hero.jpg" alt="" className="absolute inset-0 h-full w-full animate-slow-zoom object-cover opacity-80" />
        <div className="absolute inset-0 bg-gradient-to-r from-ink-950/95 via-ink-950/65 to-ink-950/10" />
        <div className="absolute inset-0 bg-gradient-to-t from-ink-950/85 via-transparent to-ink-950/25" />
        <div className="relative flex h-full flex-col justify-between gap-6 p-6 sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-[10.5px] font-semibold uppercase tracking-[0.18em] text-violet-200/85">
                <Zap className="h-3 w-3" /> Selected instance
              </div>
              <h2 className="mt-2 text-[30px] font-semibold leading-[1.06] tracking-tight text-white sm:text-[40px]">
                {selected?.name ?? 'Create your first instance'}
              </h2>
              {selected ? (
                <div className="mt-3.5 flex flex-wrap items-center gap-2">
                  <HeroChip icon={<BlockIcon name={selected.icon} size={16} className="drop-shadow-none" />}>
                    Minecraft {selected.mcVersion}
                  </HeroChip>
                  <LoaderBadge
                    loader={selected.loader}
                    version={selected.loaderVersion}
                    className="border-white/10 bg-black/40 py-1.5 pl-2.5 pr-3.5 text-[12px]"
                  />
                  {modCount > 0 ? (
                    <HeroChip icon={<Puzzle className="h-3.5 w-3.5" />}>
                      {modCount} mod{modCount === 1 ? '' : 's'}
                    </HeroChip>
                  ) : null}
                  <HeroChip icon={<Star className="h-3.5 w-3.5" />}>{formatPlaytime(selected.playtimeSecs)}</HeroChip>
                </div>
              ) : (
                <p className="mt-3 text-[13.5px] text-white/55">Pick a version, add mods, and press play.</p>
              )}
            </div>
            {selected ? (
              <button
                onClick={() => toggleFavorite(selected.id)}
                aria-label="Toggle favorite"
                className={cn(
                  'rounded-2xl border p-2.5 transition',
                  favorites.includes(selected.id)
                    ? 'border-amber-300/40 bg-amber-400/15 text-amber-200'
                    : 'border-white/10 bg-black/30 text-white/50 hover:border-white/25 hover:text-white',
                )}
              >
                <Star className="h-4 w-4" fill={favorites.includes(selected.id) ? 'currentColor' : 'none'} />
              </button>
            ) : null}
          </div>

          <div className="flex flex-col gap-4">
            {/* Actions: split PLAY + helpers */}
            <div className="flex flex-wrap items-center gap-2.5">
              {selected && !selected.installed && !installing ? (
                <Button variant="ghost" size="lg" icon={<Download className="h-4 w-4" />} onClick={() => install(selected.id)}>
                  Install
                </Button>
              ) : null}

              {limitation && system?.os === 'android' ? (
                <Button variant="primary" size="lg" loading={handoffBusy} icon={<Play className="h-5 w-5" />} onClick={androidHandoff} className="min-w-[180px] shadow-glow">
                  Open Android engine
                </Button>
              ) : isRunning ? (
                <Button variant="danger" size="lg" icon={<Square className="h-5 w-5" />} onClick={() => selected && stop(selected.id)} className="min-w-[180px]">
                  Stop
                </Button>
              ) : (
                <div className="relative flex h-[52px] items-stretch">
                  <button
                    onClick={() => selected && play(selected.id)}
                    disabled={!selected || !selected.installed || Boolean(limitation)}
                    title={limitation ?? undefined}
                    className="btn btn-primary gap-3 rounded-l-2xl rounded-r-none border-none px-8 text-[15px] font-bold tracking-wide shadow-glow"
                  >
                    <Play className="h-5 w-5 fill-current" /> PLAY
                  </button>
                  <button
                    onClick={() => setSwitcherOpen((open) => !open)}
                    disabled={!selected || instances.length < 2}
                    aria-label="Switch instance"
                    className="btn btn-primary rounded-l-none rounded-r-2xl border-l border-white/25 px-4 shadow-none"
                  >
                    <ChevronDown className={cn('h-4 w-4 transition-transform duration-200', switcherOpen && 'rotate-180')} />
                  </button>

                  {switcherOpen && selected ? (
                    <>
                      <button
                        className="fixed inset-0 z-30 cursor-default"
                        onClick={() => setSwitcherOpen(false)}
                        aria-label="Close instance switcher"
                      />
                      <div className="absolute bottom-[calc(100%+10px)] left-0 z-40 w-64 animate-scale-in overflow-hidden rounded-2xl border border-white/10 bg-ink-800/95 p-1 shadow-card backdrop-blur-2xl">
                        <div className="px-2.5 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-white/35">
                          Switch instance
                        </div>
                        <div className="max-h-56 overflow-y-auto">
                          {instances.map((instance) => (
                            <button
                              key={instance.id}
                              onClick={() => { void selectInstance(instance.id); setSwitcherOpen(false); }}
                              className={cn(
                                'flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left transition',
                                instance.id === selected.id
                                  ? 'bg-violet-500/15 text-white'
                                  : 'text-white/65 hover:bg-white/[0.07] hover:text-white',
                              )}
                            >
                              <BlockIcon name={instance.icon} size={22} />
                              <span className="min-w-0 flex-1">
                                <span className="block truncate text-[12.5px] font-semibold">{instance.name}</span>
                                <span className="block text-[10.5px] text-white/40">
                                  {instance.mcVersion} · {LOADER_LABEL[instance.loader]}
                                </span>
                              </span>
                              {instance.id === selected.id ? <Check className="h-3.5 w-3.5 flex-none text-violet-300" /> : null}
                            </button>
                          ))}
                        </div>
                      </div>
                    </>
                  ) : null}
                </div>
              )}

              <Button variant="ghost" size="lg" icon={<Plus className="h-4 w-4" />} onClick={() => setCreateOpen(true)}>
                New
              </Button>
            </div>

            {/* Meta chips */}
            <div className="flex flex-wrap items-center gap-2">
              <HeroChip icon={<Coffee className="h-3.5 w-3.5" />}>
                Java {selected ? requiredJava(selected.mcVersion) : 21}
              </HeroChip>
              <HeroChip icon={<Gauge className="h-3.5 w-3.5" />} className="capitalize">{profileId}</HeroChip>
              <HeroChip icon={<span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />}>Modrinth</HeroChip>
              {selected?.installed ? (
                <HeroChip icon={<Check className="h-3.5 w-3.5 text-emerald-300" />} className="text-emerald-100/90">Installed</HeroChip>
              ) : selected ? (
                <HeroChip icon={<Cpu className="h-3.5 w-3.5" />} className="text-amber-100/90">Not installed</HeroChip>
              ) : null}
              {selected ? (
                <span className="ml-auto hidden text-[11.5px] text-white/40 sm:block">
                  Last played {formatRelative(selected.lastPlayed)}
                </span>
              ) : null}
            </div>
          </div>

          {installing && installing.stage !== 'done' && installing.stage !== 'error' ? (
            <div className="max-w-md">
              <Progress value={installing.total ? (installing.current / installing.total) * 100 : 0} />
              <div className="mt-1 text-[11px] text-white/50">{installing.message}</div>
            </div>
          ) : null}
        </div>
      </Card>

      {limitation ? (
        <Card className="flex flex-col gap-3 border-amber-400/20 bg-amber-400/[0.05] p-4 sm:flex-row sm:items-center">
          <Cpu className="h-5 w-5 flex-none text-amber-300" />
          <div className="flex-1 text-[12.5px] leading-relaxed text-amber-100/80">
            {limitation} On Android you can hand off to the installed Amethyst engine.
          </div>
          <Button size="sm" onClick={() => setRoute('engine')}>Engine status</Button>
        </Card>
      ) : null}

      {/* Dashboard --------------------------------------------------------- */}
      <div className="grid gap-5 xl:grid-cols-[1.6fr_1fr]">
        <div className="flex flex-col gap-5">
          <div>
            <SectionHeading
              title="Recent instances"
              subtitle="Favorites first, then most recently played"
              action={
                <Button size="sm" variant="quiet" icon={<ArrowRight className="h-3.5 w-3.5" />} onClick={() => setRoute('instances')}>
                  View all
                </Button>
              }
            />
            {orderedRecent.length === 0 ? (
              <Card className="flex flex-col items-center gap-3 p-8 text-center">
                <Boxes className="h-8 w-8 text-white/25" />
                <p className="text-[13px] text-white/45">No instances yet. Create one or import a modpack from Tools.</p>
                <Button variant="primary" size="sm" icon={<Plus className="h-4 w-4" />} onClick={() => setCreateOpen(true)}>
                  Create instance
                </Button>
              </Card>
            ) : (
              <div className="flex flex-col gap-2">
                {orderedRecent.map((instance) => {
                  const active = selected?.id === instance.id;
                  const isFavorite = favorites.includes(instance.id);
                  const isLive = running[instance.id]?.running ?? false;
                  return (
                    <button
                      key={instance.id}
                      onClick={() => void selectInstance(instance.id)}
                      className={cn(
                        'group relative flex items-center gap-3.5 rounded-2xl border p-3 pr-4 text-left transition-all duration-200',
                        active
                          ? 'border-violet-400/35 bg-gradient-to-r from-violet-500/[0.16] to-violet-500/[0.04] shadow-glow-sm'
                          : 'border-white/[0.07] bg-white/[0.03] hover:-translate-y-px hover:border-white/15 hover:bg-white/[0.055]',
                      )}
                    >
                      <div className="relative flex h-12 w-12 flex-none items-center justify-center rounded-xl border border-white/[0.06] bg-black/30">
                        <BlockIcon name={instance.icon} size={34} />
                        {isLive ? (
                          <span className="absolute -bottom-1 -right-1 h-3 w-3 animate-pulse rounded-full bg-emerald-400 ring-2 ring-ink-900" />
                        ) : null}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate text-[13.5px] font-semibold text-white">{instance.name}</span>
                          {isFavorite ? <Star className="h-3.5 w-3.5 flex-none text-amber-300" fill="currentColor" /> : null}
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11.5px] text-white/40">
                          <span className="font-pixel text-[9.5px] uppercase tracking-wider text-white/55">
                            {instance.mcVersion}
                          </span>
                          <span className="h-1 w-1 rounded-full bg-white/20" />
                          <span>{LOADER_LABEL[instance.loader]}</span>
                          <span className="h-1 w-1 rounded-full bg-white/20" />
                          <span>{formatRelative(instance.lastPlayed)}</span>
                          {!instance.installed ? (
                            <span className="rounded-md bg-amber-400/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-300">
                              not installed
                            </span>
                          ) : null}
                        </div>
                      </div>
                      {active ? (
                        <span className="flex flex-none items-center gap-1 rounded-full bg-violet-500/20 px-2 py-0.5 text-[9.5px] font-semibold uppercase tracking-[0.12em] text-violet-200">
                          <Zap className="h-2.5 w-2.5" /> ready
                        </span>
                      ) : isLive ? (
                        <span className="flex flex-none items-center gap-1 rounded-full bg-emerald-400/15 px-2 py-0.5 text-[9.5px] font-semibold uppercase tracking-[0.12em] text-emerald-300">
                          running
                        </span>
                      ) : (
                        <ArrowRight className="h-4 w-4 flex-none text-white/20 transition group-hover:translate-x-0.5 group-hover:text-white/70" />
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div>
            <SectionHeading title="Content quick access" subtitle="Jump straight into your library tools" />
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              {quick.map((q) => (
                <button
                  key={q.route}
                  onClick={() => setRoute(q.route)}
                  className="card-hover group relative rounded-2xl border border-white/[0.07] bg-white/[0.03] p-4 text-left transition hover:border-violet-400/30 hover:bg-violet-500/[0.07]"
                >
                  <ArrowRight className="absolute right-3 top-3 h-3.5 w-3.5 text-transparent transition group-hover:text-white/50" />
                  <q.icon className="h-5 w-5 text-violet-300" />
                  <div className="mt-3 text-[13px] font-semibold text-white">{q.label}</div>
                  <div className="mt-0.5 text-[11px] text-white/40">{q.blurb}</div>
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-5">
          {/* Performance profile */}
          <Card className="p-5">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-[15px] font-semibold tracking-tight text-white">Performance profile</h2>
              <button
                onClick={() => setRoute('engine')}
                className="inline-flex items-center gap-1 text-[11.5px] font-medium text-violet-300 transition hover:text-violet-200"
              >
                Manage <ArrowRight className="h-3 w-3" />
              </button>
            </div>
            <div className="mt-4 flex items-center gap-3.5">
              <div className="relative flex h-14 w-14 flex-none items-center justify-center rounded-full border border-violet-400/25 bg-brand-soft">
                <Gauge className="h-6 w-6 text-violet-200" />
              </div>
              <div className="min-w-0">
                <div className="text-[15px] font-semibold capitalize text-white">{profileId}</div>
                <p className="mt-0.5 text-[12px] leading-snug text-white/45">
                  {PROFILE_BLURBS[profileId] ?? PROFILE_BLURBS.balanced}
                </p>
              </div>
            </div>
            <div className="mt-4 grid grid-cols-3 gap-2">
              {(['battery', 'balanced', 'quality'] as const).map((p) => (
                <button
                  key={p}
                  onClick={() => void patchSettings({ performanceProfile: p })}
                  className={cn(
                    'rounded-xl border px-2 py-2.5 text-[11.5px] font-semibold capitalize transition',
                    profileId === p
                      ? 'border-violet-400/40 bg-violet-500/15 text-violet-100 shadow-glow-sm'
                      : 'border-white/[0.07] bg-white/[0.02] text-white/50 hover:border-white/20 hover:text-white',
                  )}
                >
                  {p}
                </button>
              ))}
            </div>
          </Card>

          {/* Latest news */}
          {settings?.showNews !== false ? (
            <Card className="p-5">
              <div className="flex items-center justify-between gap-3">
                <h2 className="flex items-center gap-2 text-[15px] font-semibold tracking-tight text-white">
                  <Newspaper className="h-4 w-4 text-violet-300" /> Latest news
                </h2>
                <span className="font-pixel text-[9px] uppercase tracking-wider text-white/30">v2.0</span>
              </div>
              <div className="mt-3.5 flex flex-col gap-2.5">
                {NEWS.map((n) => (
                  <div
                    key={n.title}
                    className="group flex gap-3 rounded-2xl border border-white/[0.06] bg-black/20 p-2.5 transition hover:border-white/15 hover:bg-black/30"
                  >
                    <img
                      src={n.image}
                      alt=""
                      loading="lazy"
                      className="h-16 w-24 flex-none rounded-xl object-cover ring-1 ring-white/10"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <Badge tone={n.tone}>{n.tag}</Badge>
                        <span className="truncate text-[13px] font-semibold text-white">{n.title}</span>
                      </div>
                      <p className="mt-1 line-clamp-2 text-[11.5px] leading-snug text-white/45">{n.body}</p>
                    </div>
                  </div>
                ))}
              </div>
              <button
                onClick={() => openExternal('https://github.com/AngelAuraMC/Amethyst-Android')}
                className="mt-3 inline-flex items-center gap-1 text-[11.5px] text-violet-300 transition hover:text-violet-200"
              >
                <FolderOpen className="h-3 w-3" /> Amethyst on GitHub
              </button>
            </Card>
          ) : null}

          {/* Your look */}
          <Card className="relative overflow-hidden p-5">
            <div className="absolute -right-10 -top-10 h-36 w-36 rounded-full bg-violet-500/20 blur-3xl" aria-hidden />
            <div className="relative flex items-center justify-between gap-3">
              <h2 className="text-[15px] font-semibold tracking-tight text-white">Your look</h2>
              <button
                onClick={() => setRoute('appearance')}
                className="inline-flex items-center gap-1 text-[11.5px] font-medium text-violet-300 transition hover:text-violet-200"
              >
                Customize <ArrowRight className="h-3 w-3" />
              </button>
            </div>
            <div className="relative mt-2 flex items-center gap-4">
              <img
                src="/images/look-character.jpg"
                alt="Character preview"
                className="h-32 w-auto flex-none object-contain drop-shadow-[0_12px_28px_rgba(139,92,246,0.35)]"
              />
              <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                <div className="flex items-center justify-between gap-2 rounded-xl bg-white/[0.03] px-3 py-2">
                  <span className="flex items-center gap-2 text-[11.5px] text-white/45">
                    <Shirt className="h-3.5 w-3.5" /> Skin
                  </span>
                  <span className="truncate text-[12px] font-medium text-white/85">{look?.name ?? 'Classic'}</span>
                </div>
                <div className="flex items-center justify-between gap-2 rounded-xl bg-white/[0.03] px-3 py-2">
                  <span className="flex items-center gap-2 text-[11.5px] text-white/45">
                    <Flag className="h-3.5 w-3.5" /> Cape
                  </span>
                  <span className="text-[12px] font-medium text-white/85">
                    {look ? (look.capeEnabled ? 'Equipped' : 'None') : 'None'}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 rounded-xl bg-white/[0.03] px-3 py-2">
                  <span className="flex items-center gap-2 text-[11.5px] text-white/45">
                    <WifiOff className="h-3.5 w-3.5" /> Status
                  </span>
                  <span className="flex items-center gap-1.5 text-[12px] font-medium text-white/85">
                    <span className="h-1.5 w-1.5 rounded-full bg-amber-400" /> Local preview
                  </span>
                </div>
              </div>
            </div>
          </Card>
        </div>
      </div>

      <CreateInstanceModal open={createOpen} onClose={() => setCreateOpen(false)} />
    </div>
  );
}
