import { promises as fs } from 'fs';
import path from 'path';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { PageWrapper } from '@/components/layout/PageWrapper';
import { LessonCard } from '@/components/domain/LessonCard';

interface LessonFrontmatter {
  title: string;
  estimatedMinutes: number;
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  tags: string[];
  slug: string;
  order: number;
}

/**
 * Minimal YAML frontmatter parser — extracts key: value pairs from ---...--- block.
 * No external dependencies.
 */
function parseFrontmatter(raw: string): { frontmatter: Record<string, unknown>; body: string } {
  const fmRegex = /^---\s*\n([\s\S]*?)\n---\s*\n([\s\S]*)$/;
  const match = raw.match(fmRegex);
  if (!match) {
    return { frontmatter: {}, body: raw };
  }

  const yamlBlock = match[1];
  const body = match[2];
  const frontmatter: Record<string, unknown> = {};

  for (const line of yamlBlock.split('\n')) {
    const colonIdx = line.indexOf(':');
    if (colonIdx === -1) continue;
    const key = line.slice(0, colonIdx).trim();
    const rawVal = line.slice(colonIdx + 1).trim();

    // Parse arrays: [item1, item2] or simple values
    if (rawVal.startsWith('[') && rawVal.endsWith(']')) {
      frontmatter[key] = rawVal
        .slice(1, -1)
        .split(',')
        .map((s) => s.trim().replace(/^['"]|['"]$/g, ''));
    } else if (rawVal === 'true') {
      frontmatter[key] = true;
    } else if (rawVal === 'false') {
      frontmatter[key] = false;
    } else if (!isNaN(Number(rawVal)) && rawVal !== '') {
      frontmatter[key] = Number(rawVal);
    } else {
      frontmatter[key] = rawVal.replace(/^['"]|['"]$/g, '');
    }
  }

  return { frontmatter, body };
}

const MODULE_META: Record<string, { title: string; description: string }> = {
  '00-mcu-fundamentals': {
    title: 'MCU Fundamentals',
    description: 'Reset vectors, startup code, stack/heap, and Cortex-M boot sequence',
  },
  '01-osek-vdx': {
    title: 'OSEK/VDX & AUTOSAR OS',
    description: 'OIL config, task states, Priority Ceiling Protocol, alarms, ISR categories',
  },
  '02-can-bus': {
    title: 'CAN / CAN FD Bus',
    description: 'Frame arbitration, bit stuffing, error frames, NRZ encoding',
  },
  '03-j1939': {
    title: 'SAE J1939',
    description: 'PGN structure, SPN decoding, address claiming, transport protocol',
  },
  '04-iso-tp': {
    title: 'ISO-TP (ISO 15765-2)',
    description: 'SF/FF/CF/FC frame types, block size, STmin, flow control',
  },
  '05-uds': {
    title: 'UDS (ISO 14229)',
    description: 'Diagnostic services, SID/NRC, security access, DTCs',
  },
};

async function getLessonsForModule(moduleSlug: string): Promise<LessonFrontmatter[]> {
  const contentDir = path.join(process.cwd(), 'content', 'modules', moduleSlug);

  try {
    const files = await fs.readdir(contentDir);
    const mdFiles = files.filter((f) => f.endsWith('.md')).sort();

    const lessons: LessonFrontmatter[] = [];

    for (const file of mdFiles) {
      const raw = await fs.readFile(path.join(contentDir, file), 'utf-8');
      const { frontmatter } = parseFrontmatter(raw);
      const slug = file.replace(/\.md$/, '');

      lessons.push({
        title: (frontmatter.title as string) || slug,
        estimatedMinutes: (frontmatter.estimatedMinutes as number) || 15,
        difficulty: (frontmatter.difficulty as LessonFrontmatter['difficulty']) || 'intermediate',
        tags: (frontmatter.tags as string[]) || [],
        slug,
        order: (frontmatter.order as number) || 0,
      });
    }

    return lessons.sort((a, b) => a.order - b.order);
  } catch {
    // Module directory doesn't exist yet — return empty array for graceful degradation
    return [];
  }
}

interface PageProps {
  params: { module: string };
}

export async function generateStaticParams() {
  return Object.keys(MODULE_META).map((mod) => ({ module: mod }));
}

export default async function ModulePage({ params }: PageProps) {
  const { module: moduleSlug } = params;
  const meta = MODULE_META[moduleSlug];

  if (!meta) {
    notFound();
  }

  const lessons = await getLessonsForModule(moduleSlug);
  const moduleNumber = moduleSlug.slice(0, 2);

  return (
    <PageWrapper>
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-xs font-mono text-gray-600 mb-6">
        <Link href="/" className="hover:text-cyan-400 transition-colors">Home</Link>
        <span className="text-gray-700">/</span>
        <span className="text-gray-400">Module {moduleNumber}</span>
      </nav>

      {/* Module header */}
      <div className="mb-8">
        <div className="flex items-center gap-3 mb-3">
          <div className="w-8 h-8 rounded bg-amber-500/10 border border-amber-500/30 flex items-center justify-center">
            <span className="text-xs font-mono font-bold text-amber-400">{moduleNumber}</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-mono text-gray-600 uppercase tracking-widest">Module</span>
            <span className="px-2 py-0.5 text-xs font-mono bg-green-500/10 text-green-400 border border-green-500/20 rounded">
              {lessons.length} lessons
            </span>
          </div>
        </div>
        <h1 className="text-2xl font-bold text-gray-100 mb-2">{meta.title}</h1>
        <p className="text-gray-400 text-sm leading-relaxed max-w-2xl">{meta.description}</p>
      </div>

      {/* Lessons list */}
      {lessons.length === 0 ? (
        <div className="bg-[#161b22] border border-white/5 rounded-lg p-8 text-center">
          <p className="text-gray-500 text-sm font-mono mb-2">
            {'/* No lessons found in content/modules/' + moduleSlug + '/ */'}
          </p>
          <p className="text-gray-600 text-xs">
            Lesson markdown files will appear here once added to the content directory.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {lessons.map((lesson, idx) => (
            <Link
              key={lesson.slug}
              href={`/curriculum/${moduleSlug}/${lesson.slug}`}
              className="block group focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500 rounded-lg"
            >
              <LessonCard
                index={idx + 1}
                title={lesson.title}
                estimatedMinutes={lesson.estimatedMinutes}
                difficulty={lesson.difficulty}
                tags={lesson.tags}
                slug={lesson.slug}
              />
            </Link>
          ))}
        </div>
      )}

      {/* Module navigation */}
      <div className="mt-10 pt-6 border-t border-white/5 flex items-center justify-between text-xs font-mono">
        <Link href="/" className="text-gray-500 hover:text-cyan-400 transition-colors">
          ← All Modules
        </Link>
        {lessons.length > 0 && (
          <Link
            href={`/curriculum/${moduleSlug}/${lessons[0].slug}`}
            className="px-4 py-2 bg-cyan-500/10 hover:bg-cyan-500/20 border border-cyan-500/30 text-cyan-400 rounded transition-all"
          >
            Start Module →
          </Link>
        )}
      </div>
    </PageWrapper>
  );
}
