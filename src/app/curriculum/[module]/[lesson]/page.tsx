import { promises as fs } from 'fs';
import path from 'path';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { PageWrapper } from '@/components/layout/PageWrapper';
import { QuizBlock } from '@/components/domain/QuizBlock';

interface QuizOption {
  id: string;
  text: string;
}

interface Quiz {
  question: string;
  options: QuizOption[];
  answer: string;
  explanation: string;
}

interface LessonMeta {
  title: string;
  estimatedMinutes: number;
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  tags: string[];
  exercise?: string | undefined;
  quiz?: Quiz | undefined;
  nextLesson?: string | undefined;
  prevLesson?: string | undefined;
}

/**
 * Minimal YAML frontmatter parser — extracts key: value pairs from ---...--- block.
 * Handles: strings, numbers, booleans, inline arrays, and simple nested objects.
 * No external dependencies.
 */
function parseFrontmatter(raw: string): { meta: LessonMeta; body: string } {
  const fmRegex = /^---\s*\n([\s\S]*?)\n---\s*\n([\s\S]*)$/;
  const match = raw.match(fmRegex);
  if (!match) {
    return {
      meta: {
        title: 'Untitled Lesson',
        estimatedMinutes: 15,
        difficulty: 'intermediate',
        tags: [],
      },
      body: raw,
    };
  }

  const yamlBlock = match[1] ?? '';
  const body = match[2] ?? raw;

  function parseValue(val: string): unknown {
    const v = val.trim();
    if (v.startsWith('[') && v.endsWith(']')) {
      return v
        .slice(1, -1)
        .split(',')
        .map((s) => s.trim().replace(/^['"]|['"]$/g, ''))
        .filter(Boolean);
    }
    if (v === 'true') return true;
    if (v === 'false') return false;
    if (!isNaN(Number(v)) && v !== '') return Number(v);
    return v.replace(/^['"]|['"]$/g, '');
  }

  const result: Record<string, unknown> = {};
  const lines = yamlBlock.split('\n');
  let currentKey: string | null = null;
  let nestedLines: string[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i] ?? '';
    if (!line.trim()) continue;

    const indented = line.startsWith('  ');
    if (indented && currentKey) {
      nestedLines.push(line.trim());
      continue;
    }

    // Flush previous nested block
    if (currentKey && nestedLines.length > 0) {
      const nested: Record<string, unknown> = {};
      for (const nl of nestedLines) {
        const ci = nl.indexOf(':');
        if (ci !== -1) {
          nested[nl.slice(0, ci).trim()] = parseValue(nl.slice(ci + 1));
        }
      }
      result[currentKey] = nested;
      nestedLines = [];
      currentKey = null;
    }

    const colonIdx = line.indexOf(':');
    if (colonIdx === -1) continue;
    const key = line.slice(0, colonIdx).trim();
    const rawVal = line.slice(colonIdx + 1).trim();

    if (rawVal === '' || rawVal === '|' || rawVal === '>') {
      currentKey = key;
    } else {
      result[key] = parseValue(rawVal);
    }
  }

  // Flush remaining nested block
  if (currentKey && nestedLines.length > 0) {
    const nested: Record<string, unknown> = {};
    for (const nl of nestedLines) {
      const ci = nl.indexOf(':');
      if (ci !== -1) {
        nested[nl.slice(0, ci).trim()] = parseValue(nl.slice(ci + 1));
      }
    }
    result[currentKey] = nested;
  }

  const meta: LessonMeta = {
    title: (result.title as string) || 'Untitled Lesson',
    estimatedMinutes:
      (result.est_minutes as number) || (result.estimatedMinutes as number) || 15,
    difficulty:
      ((result.level || result.difficulty) as LessonMeta['difficulty']) || 'intermediate',
    tags: (result.tags as string[]) || [],
    exercise:
      typeof result.exercise === 'object' && result.exercise !== null
        ? ((result.exercise as Record<string, unknown>).spec as string | undefined)
        : (result.exercise as string | undefined),
    quiz: result.quiz as Quiz | undefined,
    nextLesson: result.nextLesson as string | undefined,
    prevLesson: result.prevLesson as string | undefined,
  };

  return { meta, body };
}

/**
 * Minimal markdown-to-HTML renderer for the lesson body.
 * Handles: headings, bold, inline code, fenced code blocks, horizontal rules, paragraphs.
 */
function renderMarkdown(md: string): string {
  let html = '';
  const lines = md.split('\n');
  let inCodeBlock = false;
  let codeLang = '';
  let codeLines: string[] = [];
  let inParagraph = false;

  const escapeHtml = (s: string) =>
    s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

  const inlineFormat = (s: string) => {
    // Inline code
    s = s.replace(/`([^`]+)`/g, '<code class="bg-[#0d1117] text-amber-300 px-1.5 py-0.5 rounded text-sm font-mono border border-white/10">$1</code>');
    // Bold
    s = s.replace(/\*\*([^*]+)\*\*/g, '<strong class="text-gray-100 font-semibold">$1</strong>');
    // Italic
    s = s.replace(/\*([^*]+)\*/g, '<em class="text-gray-300">$1</em>');
    // Links
    s = s.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" class="text-cyan-400 hover:text-cyan-300 underline underline-offset-2">$1</a>');
    return s;
  };

  const closeParagraph = () => {
    if (inParagraph) {
      html += '</p>\n';
      inParagraph = false;
    }
  };

  for (const rawLine of lines) {
    const line = rawLine;

    // Fenced code block
    if (line.startsWith('```')) {
      if (!inCodeBlock) {
        closeParagraph();
        inCodeBlock = true;
        codeLang = line.slice(3).trim();
        codeLines = [];
      } else {
        inCodeBlock = false;
        const escaped = codeLines.map(escapeHtml).join('\n');
        html += `<div class="relative my-4">`;
        if (codeLang) {
          html += `<div class="flex items-center justify-between bg-[#0d1117] border border-white/10 rounded-t px-3 py-1"><span class="text-xs font-mono text-cyan-400">${escapeHtml(codeLang)}</span></div>`;
        }
        html += `<pre class="bg-[#0d1117] border border-white/10 ${codeLang ? 'rounded-b border-t-0' : 'rounded'} p-4 overflow-x-auto text-sm font-mono text-gray-300 leading-relaxed"><code>${escaped}</code></pre></div>\n`;
        codeLines = [];
        codeLang = '';
      }
      continue;
    }

    if (inCodeBlock) {
      codeLines.push(line);
      continue;
    }

    // Headings
    const h3 = line.match(/^###\s+(.*)/);
    const h2 = line.match(/^##\s+(.*)/);
    const h1 = line.match(/^#\s+(.*)/);

    if (h1) {
      closeParagraph();
      html += `<h1 class="text-xl font-bold text-gray-100 mt-8 mb-4 pb-2 border-b border-white/10">${inlineFormat(h1[1] ?? '')}</h1>\n`;
    } else if (h2) {
      closeParagraph();
      html += `<h2 class="text-lg font-semibold text-cyan-400 mt-6 mb-3">${inlineFormat(h2[1] ?? '')}</h2>\n`;
    } else if (h3) {
      closeParagraph();
      html += `<h3 class="text-base font-semibold text-amber-400 mt-4 mb-2">${inlineFormat(h3[1] ?? '')}</h3>\n`;
    } else if (line.match(/^---+$/)) {
      closeParagraph();
      html += '<hr class="border-white/10 my-6" />\n';
    } else if (line.match(/^[-*]\s+(.*)/)) {
      closeParagraph();
      const text = line.match(/^[-*]\s+(.*)/)?.[1] || '';
      html += `<li class="text-gray-300 text-sm ml-4 list-disc leading-relaxed mb-1">${inlineFormat(text)}</li>\n`;
    } else if (line.trim() === '') {
      closeParagraph();
      html += '\n';
    } else {
      if (!inParagraph) {
        html += '<p class="text-gray-300 text-sm leading-relaxed mb-3">';
        inParagraph = true;
      } else {
        html += ' ';
      }
      html += inlineFormat(escapeHtml(line));
    }
  }

  closeParagraph();
  return html;
}

const DIFFICULTY_BADGE: Record<string, string> = {
  beginner: 'bg-green-500/10 text-green-400 border-green-500/20',
  intermediate: 'bg-amber-500/10 text-amber-400 border-amber-500/20',
  advanced: 'bg-red-500/10 text-red-400 border-red-500/20',
};

interface PageProps {
  params: { module: string; lesson: string };
}

export default async function LessonPage({ params }: PageProps) {
  const { module: moduleSlug, lesson: lessonSlug } = params;
  const contentPath = path.join(
    process.cwd(),
    'content',
    'modules',
    moduleSlug,
    `${lessonSlug}.md`
  );

  let raw: string;
  try {
    raw = await fs.readFile(contentPath, 'utf-8');
  } catch {
    notFound();
  }

  const { meta, body } = parseFrontmatter(raw);
  const htmlBody = renderMarkdown(body);

  // Load external quiz JSON if present in content/quizzes/<lesson>.quiz.json
  let externalQuizzes: Array<{
    id: string;
    type: string;
    question: string;
    options?: Array<{ key: string; text: string }>;
    answer: string;
    explanation: string;
  }> = [];
  try {
    const quizPath = path.join(process.cwd(), 'content', 'quizzes', `${lessonSlug}.quiz.json`);
    const quizRaw = await fs.readFile(quizPath, 'utf-8');
    externalQuizzes = JSON.parse(quizRaw);
  } catch {
    // No external quiz file for this lesson
  }

  return (
    <PageWrapper maxWidth="3xl">
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-xs font-mono text-gray-600 mb-6 flex-wrap">
        <Link href="/" className="hover:text-cyan-400 transition-colors">Home</Link>
        <span className="text-gray-700">/</span>
        <Link href={`/curriculum/${moduleSlug}`} className="hover:text-cyan-400 transition-colors capitalize">
          {moduleSlug.replace(/-/g, ' ')}
        </Link>
        <span className="text-gray-700">/</span>
        <span className="text-gray-400 truncate max-w-[200px]">{meta.title}</span>
      </nav>

      {/* Lesson header */}
      <div className="mb-8 pb-6 border-b border-white/10">
        <div className="flex flex-wrap items-center gap-2 mb-3">
          <span className={`px-2 py-0.5 text-xs font-mono rounded border capitalize ${DIFFICULTY_BADGE[meta.difficulty]}`}>
            {meta.difficulty}
          </span>
          <span className="text-xs text-gray-500 font-mono">
            ~{meta.estimatedMinutes} min
          </span>
          {meta.tags.map((tag) => (
            <span
              key={tag}
              className="px-2 py-0.5 text-xs font-mono bg-[#161b22] border border-white/5 text-gray-500 rounded"
            >
              {tag}
            </span>
          ))}
        </div>
        <h1 className="text-2xl font-bold text-gray-100">{meta.title}</h1>
      </div>

      {/* Lesson body */}
      <article
        className="prose-custom mb-10"
        dangerouslySetInnerHTML={{ __html: htmlBody }}
      />

      {/* Exercise block */}
      {meta.exercise && (
        <div className="mb-8 rounded-md border border-amber-500/30 bg-[#11161f] p-5">
          <div className="flex items-center gap-2 mb-2.5">
            <span className="font-mono text-xs font-semibold uppercase tracking-wider text-amber-400">
              STM32F407 Firmware Exercise
            </span>
          </div>
          <p className="text-gray-200 text-sm leading-relaxed whitespace-pre-line">{meta.exercise}</p>
        </div>
      )}

      {/* Quiz block */}
      {meta.quiz && (
        <div className="mb-8">
          <QuizBlock
            question={meta.quiz.question}
            options={meta.quiz.options}
            correctAnswerId={meta.quiz.answer}
            explanation={meta.quiz.explanation}
          />
        </div>
      )}

      {/* External JSON Quiz items */}
      {externalQuizzes
        .filter((q) => q.type === 'single' && Array.isArray(q.options))
        .map((q) => (
          <div key={q.id} className="mb-6">
            <QuizBlock
              question={q.question}
              options={q.options!.map((o) => ({ id: o.key, text: o.text }))}
              correctAnswerId={q.answer}
              explanation={q.explanation}
            />
          </div>
        ))}

      {/* Lesson navigation */}
      <div className="pt-6 border-t border-white/10 flex items-center justify-between gap-4 text-xs font-mono">
        {meta.prevLesson ? (
          <Link
            href={`/curriculum/${moduleSlug}/${meta.prevLesson}`}
            className="flex items-center gap-2 text-gray-500 hover:text-cyan-400 transition-colors"
          >
            ← Prev Lesson
          </Link>
        ) : (
          <Link
            href={`/curriculum/${moduleSlug}`}
            className="text-gray-500 hover:text-cyan-400 transition-colors"
          >
            ← Module Index
          </Link>
        )}
        {meta.nextLesson && (
          <Link
            href={`/curriculum/${moduleSlug}/${meta.nextLesson}`}
            className="px-4 py-2 bg-cyan-500/10 hover:bg-cyan-500/20 border border-cyan-500/30 text-cyan-400 rounded transition-all"
          >
            Next Lesson →
          </Link>
        )}
      </div>
    </PageWrapper>
  );
}
