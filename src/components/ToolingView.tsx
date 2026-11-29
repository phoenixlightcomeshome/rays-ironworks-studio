import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  Camera,
  HelpCircle,
  Search,
  Wrench,
} from 'lucide-react';
import {
  TOOLS_BUY_ORDER,
  TOOLS_LESSONS,
  TOOLS_NEEDS_FROM_RAY,
  assertOpenMeasurement,
  type LessonTeacher,
  type ToolsProvenance,
} from '../tools/shopTools';

export type SupportFocusMode = 'tooling' | 'shooting-guide' | 'help';

interface ToolingViewProps {
  initialFocus?: SupportFocusMode;
  onChangeFocus?: (mode: SupportFocusMode) => void;
  onBackToPortal?: () => void;
  onGoToDeskew?: () => void;
}

const TOPICS: string[] = Array.from(new Set(TOOLS_LESSONS.map((l) => l.topic)));

const TEACHER_FILTERS: Array<'All' | LessonTeacher> = [
  'All',
  'Claude',
  'Gemini',
  'Vendor',
];

function ProvenanceBadge({ status }: { status: ToolsProvenance }) {
  const cls =
    status === 'SOURCED'
      ? 'bg-emerald-950/80 text-emerald-300 border-emerald-700'
      : status === 'DERIVED'
        ? 'bg-sky-950/80 text-sky-300 border-sky-700'
        : status === 'CONCEPT'
          ? 'bg-amber-950/80 text-amber-300 border-amber-700'
          : status === 'VENDOR CLAIM'
            ? 'bg-violet-950/80 text-violet-300 border-violet-700'
            : 'bg-rose-950/80 text-rose-300 border-rose-700';
  return (
    <span
      className={`inline-block px-1.5 py-0.5 text-[10px] font-semibold rounded border align-middle ${cls}`}
    >
      {status}
    </span>
  );
}

function TeacherBadge({ teacher }: { teacher: LessonTeacher }) {
  const cls =
    teacher === 'Claude'
      ? 'bg-sky-950/80 text-sky-300 border-sky-700'
      : teacher === 'Gemini'
        ? 'bg-emerald-950/80 text-emerald-300 border-emerald-700'
        : 'bg-violet-950/80 text-violet-300 border-violet-700';
  return (
    <span className={`px-1.5 py-0.5 text-[10px] font-semibold rounded border ${cls}`}>
      {teacher}
    </span>
  );
}

function SectionCard({
  title,
  blurb,
  badge,
  children,
}: {
  title: string;
  blurb: string;
  badge?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-xl border border-[#2a2a2e] bg-[#101014] p-4 sm:p-5 space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="text-sm sm:text-base font-semibold text-[#f2efe8] m-0">
            {title}
          </h3>
          <p className="text-xs text-[#a8a29a] mt-1 mb-0">{blurb}</p>
        </div>
        {badge && (
          <span
            className={`px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.06em] rounded border shrink-0 ${
              badge === 'Engine Work'
                ? 'bg-[#1f162a] text-[#d8b4fe] border-[#6b21a8]'
                : 'bg-[#1c1a14] text-[#e8a317] border-[#c9883d]/60'
            }`}
          >
            {badge}
          </span>
        )}
      </div>
      {children}
    </section>
  );
}

export function ToolingView({
  initialFocus = 'tooling',
  onChangeFocus,
  onBackToPortal,
  onGoToDeskew,
}: ToolingViewProps) {
  const [focusMode, setFocusMode] = useState<SupportFocusMode>(initialFocus);
  const [topicFilter, setTopicFilter] = useState<string>('All');
  const [teacherFilter, setTeacherFilter] = useState<'All' | LessonTeacher>('All');
  const [searchQuery, setSearchQuery] = useState('');

  // Keep synced when parent opens a specific Support dropdown item
  const activeMode = onChangeFocus ? initialFocus : focusMode;
  const setMode = (next: SupportFocusMode) => {
    setFocusMode(next);
    onChangeFocus?.(next);
  };

  const data = useMemo(() => {
    const totalBullets = TOOLS_LESSONS.reduce((n, l) => n + l.bullets.length, 0);
    let guardMessage = '';
    try {
      assertOpenMeasurement('UNV_PORT_SPACING');
      guardMessage = 'Guard did NOT throw — unexpected.';
    } catch (e) {
      guardMessage = e instanceof Error ? e.message : String(e);
    }
    return { totalBullets, guardMessage };
  }, []);

  const visibleLessons = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return TOOLS_LESSONS.filter((lesson) => {
      if (topicFilter !== 'All' && lesson.topic !== topicFilter) return false;
      if (teacherFilter !== 'All' && !lesson.teachers.includes(teacherFilter)) {
        return false;
      }
      if (!q) return true;
      const inHeader =
        lesson.topic.toLowerCase().includes(q) ||
        lesson.title.toLowerCase().includes(q) ||
        lesson.blurb.toLowerCase().includes(q) ||
        (lesson.domainNote || '').toLowerCase().includes(q);
      if (inHeader) return true;
      return lesson.bullets.some((b) => b.text.toLowerCase().includes(q));
    });
  }, [topicFilter, teacherFilter, searchQuery]);

  const filterBtn = (active: boolean) =>
    `px-2.5 py-1 text-xs rounded-md border transition-colors cursor-pointer ${
      active
        ? 'bg-[#c9883d] text-[#141210] border-[#e8a317] font-bold'
        : 'bg-[#18181b] text-[#cfc9bf] border-[#2a2a2e] hover:border-[#c9883d]/70'
    }`;

  return (
    <div className="mt-4 bg-[#141418] border border-[#2a2a2e] rounded-xl p-4 sm:p-6 space-y-5">
      {/* Header & Support Sub-Navigation */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#2a2a2e] pb-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Wrench className="w-4 h-4 text-[#e8a317]" aria-hidden="true" />
            <h2 className="font-display uppercase tracking-[0.08em] text-lg sm:text-xl text-[#f2efe8] m-0">
              Ironworks Tooling &amp; Shop Support
            </h2>
          </div>
          <p className="text-xs text-[#a8a29a] m-0 max-w-3xl">
            Ray&apos;s metal-shop reference inside the Design Studio: welding, plasma cutting,
            quoting, drawing review, and CNC setup. Browser-only &amp; static-safe — zero
            invented numbers, zero vendor signups, nothing stamped shop-ready unless Ray
            has measured it.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setMode('tooling')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer ${
              activeMode === 'tooling'
                ? 'bg-[#c9883d] text-[#141210] border-[#e8a317]'
                : 'bg-[#18181b] text-[#cfc9bf] border-[#2a2a2e] hover:border-[#c9883d]'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
            Tooling Lessons ({TOOLS_LESSONS.length})
          </button>
          <button
            type="button"
            onClick={() => setMode('shooting-guide')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer ${
              activeMode === 'shooting-guide'
                ? 'bg-[#38bdf8] text-[#091526] border-[#38bdf8]'
                : 'bg-[#18181b] text-[#7dd3fc] border-[#38bdf8]/40 hover:border-[#38bdf8]'
            }`}
          >
            <Camera className="w-3.5 h-3.5" aria-hidden="true" />
            Shooting Guide
          </button>
          <button
            type="button"
            onClick={() => setMode('help')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer ${
              activeMode === 'help'
                ? 'bg-[#e8a317] text-[#141210] border-[#e8a317]'
                : 'bg-[#18181b] text-[#e8a317] border-[#c9883d]/45 hover:border-[#e8a317]'
            }`}
          >
            <HelpCircle className="w-3.5 h-3.5" aria-hidden="true" />
            Help
          </button>
          {onBackToPortal && (
            <button
              type="button"
              onClick={onBackToPortal}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#2a2a2e] bg-[#101012] text-xs text-[#cfc9bf] hover:text-[#e8a317] cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              Back to 3D Portal
            </button>
          )}
        </div>
      </div>

      {/* MODE 1: TOOLING LESSONS (Tool Chest) */}
      {activeMode === 'tooling' && (
        <div className="space-y-4">
          {/* Legend + Stats */}
          <div className="rounded-lg border border-[#2a2a2e] bg-[#101012] p-3 text-xs text-[#cfc9bf] space-y-2">
            <p className="m-0 leading-relaxed">
              <strong className="text-[#f2efe8]">{TOOLS_LESSONS.length} lessons</strong> across{' '}
              <strong className="text-[#f2efe8]">{TOPICS.length} topics</strong> ·{' '}
              <strong className="text-[#f2efe8]">{data.totalBullets} teaching points</strong>{' '}
              (Nov 27–28, 2026). Ironwork lessons lead; engine-specific lessons are labeled{' '}
              <span className="text-[#d8b4fe] font-semibold">Engine Work</span>. Full lesson
              text lives home in{' '}
              <code className="text-[#e8c97a]">~/workspace/sbc-350-3d-modeler/*-20261127.md</code>.
            </p>
            <div className="flex flex-wrap gap-2 items-center text-[11px] text-[#a8a29a]">
              <span>Provenance tags:</span>
              <ProvenanceBadge status="SOURCED" /> <span>Ray doc</span>
              <ProvenanceBadge status="DERIVED" /> <span>formula check</span>
              <ProvenanceBadge status="CONCEPT" /> <span>design choice</span>
              <ProvenanceBadge status="VENDOR CLAIM" /> <span>unverified ad claim</span>
              <ProvenanceBadge status="NEEDING RAY'S MEASUREMENT" />{' '}
              <span>unknown until Ray measures</span>
            </div>
          </div>

          {/* Search Box + Filters */}
          <div className="bg-[#101012] border border-[#2a2a2e] rounded-xl p-3.5 space-y-3">
            <div className="flex flex-wrap items-center gap-3">
              <div className="relative flex-1 min-w-[220px]">
                <Search
                  className="w-3.5 h-3.5 text-[#a8a29a] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder='Search lessons (e.g. "kerf", "welding", "DXF", "quenching")'
                  aria-label="Search tooling lessons"
                  className="w-full pl-8 pr-3 py-1.5 rounded-md border border-[#2a2a2e] bg-[#18181b] text-xs text-[#f2efe8] placeholder:text-[#71717a]"
                />
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs text-[#a8a29a]">Teacher:</span>
                {TEACHER_FILTERS.map((teacher) => (
                  <button
                    key={teacher}
                    type="button"
                    className={filterBtn(teacherFilter === teacher)}
                    onClick={() => setTeacherFilter(teacher)}
                  >
                    {teacher}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5 items-center">
              <span className="text-xs text-[#a8a29a] mr-1">Topic:</span>
              <button
                type="button"
                className={filterBtn(topicFilter === 'All')}
                onClick={() => setTopicFilter('All')}
              >
                All ({TOOLS_LESSONS.length})
              </button>
              {TOPICS.map((topic) => (
                <button
                  key={topic}
                  type="button"
                  className={filterBtn(topicFilter === topic)}
                  onClick={() => setTopicFilter(topic)}
                >
                  {topic}
                </button>
              ))}
            </div>

            <p className="text-[11px] text-[#a8a29a] m-0">
              Showing <strong className="text-[#f2efe8]">{visibleLessons.length}</strong> of{' '}
              {TOOLS_LESSONS.length} lessons
              {searchQuery.trim() ? ` matching “${searchQuery.trim()}”` : ''}.
            </p>
          </div>

          {/* Lesson Cards */}
          {visibleLessons.length === 0 ? (
            <div className="rounded-xl border border-[#2a2a2e] bg-[#101012] p-6 text-center text-xs text-[#a8a29a]">
              No lessons matched your current topic, teacher, and search filter. Clear the search
              or pick &ldquo;All&rdquo; to see all {TOOLS_LESSONS.length} lessons.
            </div>
          ) : (
            <div className="space-y-3">
              {visibleLessons.map((lesson) => (
                <SectionCard
                  key={lesson.id}
                  title={`${lesson.topic} · ${lesson.title}`}
                  blurb={lesson.blurb}
                  badge={lesson.domainNote || 'Ironwork & Metal Shop'}
                >
                  <div className="flex flex-wrap gap-2 items-center">
                    {lesson.teachers.map((teacher) => (
                      <TeacherBadge key={teacher} teacher={teacher} />
                    ))}
                    <span className="text-[11px] text-[#a8a29a]">
                      Sources:{' '}
                      {lesson.sources.map((source, i) => (
                        <span key={i}>
                          {i > 0 ? '; ' : ''}
                          {source.url ? (
                            <a
                              className="text-[#7dd3fc] underline"
                              href={source.url}
                              target="_blank"
                              rel="noreferrer"
                            >
                              {source.file}
                            </a>
                          ) : (
                            <code className="text-[#cfc9bf]">{source.file}</code>
                          )}
                        </span>
                      ))}
                    </span>
                  </div>

                  <ul className="space-y-1.5 m-0 pl-0 list-none">
                    {lesson.bullets.map((bullet, i) => (
                      <li
                        key={i}
                        className={`text-xs leading-relaxed ${
                          bullet.safety ? 'text-rose-300' : 'text-[#e2ded5]'
                        }`}
                      >
                        <span className="text-[#71717a] mr-1.5">•</span>
                        {bullet.safety && (
                          <span className="font-bold text-rose-300 mr-1">SAFETY:</span>
                        )}
                        {bullet.text}{' '}
                        {bullet.provenance && <ProvenanceBadge status={bullet.provenance} />}
                      </li>
                    ))}
                  </ul>
                </SectionCard>
              ))}
            </div>
          )}

          {/* Buy Order Section */}
          <SectionCard
            title="Buy order — what to buy first"
            blurb="Gemini's ladder, Level 0 to Level 6. Prices are retail ranges for budgeting, never catalog quotes; Claude quotes no prices. Machine choice at Level 5 is NEEDING RAY'S MEASUREMENT."
          >
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {TOOLS_BUY_ORDER.map((level) => (
                <div
                  key={level.level}
                  className="rounded-lg border border-[#2a2a2e] bg-[#18181b] p-3"
                >
                  <div className="flex flex-wrap gap-2 items-baseline">
                    <span className="text-xs font-bold text-[#e8a317]">{level.level}</span>
                    <span className="text-xs font-semibold text-[#f2efe8]">{level.name}</span>
                    <span className="text-[11px] text-[#a8a29a] ml-auto">
                      Retail range for budgeting: {level.costRange}
                    </span>
                  </div>
                  <p className="text-xs text-[#cfc9bf] mt-1.5 mb-0 leading-relaxed">
                    {level.items}
                  </p>
                </div>
              ))}
            </div>
          </SectionCard>

          {/* Needs From Ray Section */}
          <SectionCard
            title="Needs from Ray — the open questions"
            blurb="Shop facts and part measurements only Ray can close. Until these land, the affected work stays a concept and the shop gate stays closed."
          >
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {TOOLS_NEEDS_FROM_RAY.map((group) => (
                <div
                  key={group.group}
                  className="rounded-lg border border-[#2a2a2e] bg-[#18181b] p-3 space-y-1.5"
                >
                  <h4 className="text-xs font-semibold text-[#e8a317] m-0">{group.group}</h4>
                  <ul className="space-y-1 m-0 pl-0 list-none">
                    {group.items.map((item, i) => (
                      <li key={i} className="text-xs text-[#e2ded5] leading-relaxed">
                        <span className="text-[#71717a] mr-1.5">•</span>
                        {item}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
            <p className="text-xs text-[#a8a29a] border-t border-[#2a2a2e] pt-2.5 m-0">
              <strong className="text-[#fca5a5]">Guard check</strong> — asking for an open
              measurement throws instead of guessing:{' '}
              <span className="text-[#f2efe8]">{data.guardMessage}</span>
            </p>
          </SectionCard>
        </div>
      )}

      {/* MODE 2: SHOOTING GUIDE */}
      {activeMode === 'shooting-guide' && (
        <div className="space-y-4">
          <SectionCard
            title="Field Shooting Guide — Photos for Deskew, Calibration & Live Site Stage"
            blurb="How to photograph a gate opening, porch railing, or sculpture site cleanly on a phone so 4-point perspective deskew and 2-point scale calibration give useful concept sizing."
          >
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs text-[#e2ded5]">
              <div className="rounded-lg border border-[#2a2a2e] bg-[#18181b] p-3.5 space-y-2">
                <h4 className="text-xs font-bold uppercase tracking-[0.06em] text-[#e8a317] m-0">
                  1. Include a Real Known Reference in the Opening Plane
                </h4>
                <ul className="space-y-1.5 m-0 pl-0 list-none">
                  <li>
                    • Place a <strong>48&quot; level</strong>, a piece of <strong>painter&apos;s tape marked at 36&quot;</strong>,
                    or measure directly pier-to-pier at the jobsite and write the span down.
                  </li>
                  <li>
                    • Put the reference squarely in the same plane where the gate/railing will sit — never
                    foreground closer to the lens than the piers.
                  </li>
                </ul>
              </div>

              <div className="rounded-lg border border-[#2a2a2e] bg-[#18181b] p-3.5 space-y-2">
                <h4 className="text-xs font-bold uppercase tracking-[0.06em] text-[#7dd3fc] m-0">
                  2. Framing for Clean Deskew &amp; Pier Masking
                </h4>
                <ul className="space-y-1.5 m-0 pl-0 list-none">
                  <li>
                    • Step back <strong>12–20 ft</strong> so you use the main 1× lens rather than an
                    ultra-wide 0.5× lens (avoids barrel distortion).
                  </li>
                  <li>
                    • Keep both masonry piers / mounting posts fully visible inside the frame so the{' '}
                    <strong>Left / Right Pier Mask</strong> and <strong>4-Point Deskew Pins</strong> snap cleanly.
                  </li>
                  <li>
                    • Overcast sky or open shade avoids harsh shadows that fool plasma brightness thresholds.
                  </li>
                </ul>
              </div>
            </div>

            <div className="flex flex-wrap gap-2 pt-1">
              {onGoToDeskew && (
                <button
                  type="button"
                  onClick={onGoToDeskew}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#38bdf8] hover:bg-[#7dd3fc] text-[#091526] font-bold text-xs cursor-pointer"
                >
                  Open Photo Deskew &amp; Calibrate
                </button>
              )}
              {onBackToPortal && (
                <button
                  type="button"
                  onClick={onBackToPortal}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#2a2a2e] bg-[#18181b] text-[#f2efe8] hover:border-[#e8a317] text-xs font-semibold cursor-pointer"
                >
                  Return to 3D Live Portal
                </button>
              )}
            </div>
          </SectionCard>
        </div>
      )}

      {/* MODE 3: STUDIO HELP */}
      {activeMode === 'help' && (
        <div className="space-y-4">
          <SectionCard
            title="Ray's Ironworks Studio Next — Quick Reference"
            blurb="Everything runs locally in your browser. No server uploads, no paid AI APIs, no invented shop specs."
          >
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs text-[#e2ded5]">
              <div className="rounded-lg border border-[#2a2a2e] bg-[#18181b] p-3.5 space-y-2">
                <h4 className="text-xs font-bold uppercase tracking-[0.06em] text-[#e8a317] m-0">
                  Tools Drop-Down System
                </h4>
                <ul className="space-y-1.5 m-0 pl-0 list-none">
                  <li>
                    • <strong>Measure:</strong> Tape Measure (3D click-to-click), Calipers, Angle
                    Finder, Level — always displayed with <strong>inches first, mm alongside</strong>.
                  </li>
                  <li>
                    • <strong>Draw:</strong> Dimension, Section View, Detail View, and Title Block
                    jump directly into <em>Technical Drawings &amp; Spec</em> without clearing your design.
                  </li>
                  <li>
                    • <strong>Fabricate:</strong> <em>Plasma Cut</em> (side-by-side TYPE + UPLOAD with
                    extruded 3D see-through plate, island detection &amp; DXF/Cut-List flow), plus Weld,
                    Grind, and Drill panels.
                  </li>
                  <li>
                    • <strong>Retractable Menus:</strong> Press <kbd className="px-1 py-0.5 rounded bg-[#27272a]">H</kbd>{' '}
                    or click <em>Hide menus</em> to expand the 3D viewport; click the top-left{' '}
                    <em>Show menus</em> pill or press <kbd className="px-1 py-0.5 rounded bg-[#27272a]">H</kbd> to restore.
                  </li>
                </ul>
              </div>

              <div className="rounded-lg border border-[#2a2a2e] bg-[#18181b] p-3.5 space-y-2">
                <h4 className="text-xs font-bold uppercase tracking-[0.06em] text-[#fca5a5] m-0 flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                  Honest Concept Status Rules
                </h4>
                <ul className="space-y-1.5 m-0 pl-0 list-none">
                  <li>
                    • Any shop parameter without Ray&apos;s verified shop value is marked{' '}
                    <ProvenanceBadge status="NEEDING RAY'S MEASUREMENT" /> — including plasma kerf width,
                    minimum safe bridge width, weld code, and raw stock on hand.
                  </li>
                  <li>
                    • Placeholder thin-web checks (`0.125&quot;` reference) help spot fragile lettering or
                    floating centers before cutting, never claiming an uncalibrated part is{' '}
                    <em>shop-ready</em>.
                  </li>
                </ul>
              </div>
            </div>
          </SectionCard>
        </div>
      )}
    </div>
  );
}
