#!/usr/bin/env node
/**
 * Content CI Validation Script (Node.js engine)
 * Validates all lesson Markdown files and Quiz JSON files against schema rules.
 */

const fs = require('fs');
const path = require('path');

const VALID_MODULES = [
  "program-lifecycle",
  "firmware-c-cpp",
  "mcu-fundamentals",
  "rtos-osek-trampoline",
  "automotive-networks",
  "diagnostics-uds",
  "autosar-classic",
  "safety-and-quality"
];

const VALID_LEVELS = ["beginner", "intermediate", "advanced"];
const VALID_QUIZ_TYPES = ["single", "multi", "order", "fill-hex", "decode-frame", "code-review", "true-false"];
const VALID_DIFFICULTIES = ["recall", "apply", "analyse", "design"];
const VALID_SIMULATORS = [
  "osek-scheduler", "can-frame-builder", "j1939-decoder",
  "uds-playground", "cortex-m-register", "isotp-transport",
  "linker-map-viewer", "none"
];
const VALID_LANGUAGES = ["c", "cpp", "python", "oil", "linker-script", "bash"];

const ID_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*-[0-9]{2}$/;
const QUIZ_ID_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*-q[0-9]{2}$/;

const workspaceRoot = path.resolve(__dirname, '..');
const contentDir = path.join(workspaceRoot, 'content');

console.log("\n============================================================");
console.log("  Automotive Embedded Learning App - Content CI Validator   ");
console.log("============================================================");
console.log(`Content Directory: ${contentDir}\n`);

const allErrors = [];
const discoveredLessons = {};
const discoveredQuizzes = {};

function parseFrontmatter(rawContent, filePath) {
  if (!rawContent.startsWith('---')) {
    return { data: null, error: "File does not start with '---'" };
  }
  const parts = rawContent.split('---');
  if (parts.length < 3) {
    return { data: null, error: "Frontmatter not closed with '---'" };
  }
  const yamlText = parts[1];
  const lines = yamlText.split('\n');
  const data = {};
  let currentKey = null;
  let inMultiline = false;
  let multilineBuf = [];

  for (let line of lines) {
    const stripped = line.trim();
    if (!stripped || stripped.startsWith('#')) continue;

    if (inMultiline) {
      if (line.startsWith('    ') || line.startsWith('  ') || !stripped) {
        multilineBuf.push(line);
        continue;
      } else {
        if (currentKey) data[currentKey] = multilineBuf.join('\n').trim();
        inMultiline = false;
        multilineBuf = [];
      }
    }

    if (stripped.startsWith('- ')) {
      const item = stripped.slice(2).trim().replace(/^["']|["']$/g, '');
      if (Array.isArray(data[currentKey])) {
        data[currentKey].push(item);
      } else {
        data[currentKey] = [item];
      }
      continue;
    }

    if (line.includes(':') && !line.startsWith(' ')) {
      const idx = line.indexOf(':');
      const key = line.slice(0, idx).trim();
      const val = line.slice(idx + 1).trim();
      currentKey = key;

      if (val === '|') {
        inMultiline = true;
        multilineBuf = [];
      } else if (val.startsWith('[') && val.endsWith(']')) {
        data[key] = val.slice(1, -1).split(',').map(s => s.trim().replace(/^["']|["']$/g, '')).filter(Boolean);
      } else if (val === 'true' || val === 'false') {
        data[key] = val === 'true';
      } else if (!isNaN(Number(val)) && val !== '') {
        data[key] = Number(val);
      } else if (val === '') {
        data[key] = [];
      } else {
        data[key] = val.replace(/^["']|["']$/g, '');
      }
    } else if (line.startsWith('  ') && line.includes(':') && currentKey) {
      const idx = line.indexOf(':');
      const subKey = line.slice(0, idx).trim();
      const subVal = line.slice(idx + 1).trim();
      if (typeof data[currentKey] !== 'object' || Array.isArray(data[currentKey])) {
        data[currentKey] = {};
      }
      if (subVal === '|') {
        inMultiline = true;
        multilineBuf = [];
        data[currentKey][subKey] = '';
      } else if (subVal.startsWith('[') && subVal.endsWith(']')) {
        data[currentKey][subKey] = subVal.slice(1, -1).split(',').map(s => s.trim().replace(/^["']|["']$/g, '')).filter(Boolean);
      } else {
        data[currentKey][subKey] = subVal.replace(/^["']|["']$/g, '');
      }
    }
  }

  if (inMultiline && currentKey) {
    if (typeof data[currentKey] === 'object' && !Array.isArray(data[currentKey])) {
      const keys = Object.keys(data[currentKey]);
      const lastKey = keys[keys.length - 1];
      data[currentKey][lastKey] = multilineBuf.join('\n').trim();
    } else {
      data[currentKey] = multilineBuf.join('\n').trim();
    }
  }

  return { data, error: null };
}

// 1. Scan and validate all lessons
const modulesDir = path.join(contentDir, 'modules');
function findFiles(dir, filterRegex) {
  let results = [];
  const list = fs.readdirSync(dir);
  for (let file of list) {
    const fullPath = path.join(dir, file);
    const stat = fs.statSync(fullPath);
    if (stat && stat.isDirectory()) {
      results = results.concat(findFiles(fullPath, filterRegex));
    } else if (filterRegex.test(file)) {
      results.push(fullPath);
    }
  }
  return results;
}

const lessonFiles = findFiles(modulesDir, /\.md$/);
console.log(`[1/3] Validating Lessons (${lessonFiles.length} files found)...`);

for (let file of lessonFiles) {
  const content = fs.readFileSync(file, 'utf8');
  const { data, error } = parseFrontmatter(content, file);
  const relPath = path.relative(workspaceRoot, file);

  if (error || !data) {
    allErrors.push(`${relPath}: ${error || 'Empty frontmatter'}`);
    console.log(`  [FAIL] ${path.basename(file)}: ${error}`);
    continue;
  }

  const fileErrors = [];
  const required = ["id", "module", "title", "level", "tags", "est_minutes", "sources"];
  for (let req of required) {
    if (data[req] === undefined) fileErrors.push(`Missing required field '${req}'`);
  }

  if (data.id && !ID_PATTERN.test(data.id)) {
    fileErrors.push(`Invalid ID pattern '${data.id}'`);
  }
  if (data.module && !VALID_MODULES.includes(data.module)) {
    fileErrors.push(`Invalid module '${data.module}'`);
  }
  if (data.level && !VALID_LEVELS.includes(data.level)) {
    fileErrors.push(`Invalid level '${data.level}'`);
  }
  if (data.est_minutes !== undefined && (data.est_minutes < 5 || data.est_minutes > 90)) {
    fileErrors.push(`est_minutes (${data.est_minutes}) must be between 5 and 90`);
  }
  if (data.tags && (!Array.isArray(data.tags) || data.tags.length === 0)) {
    fileErrors.push(`tags must be non-empty array`);
  }
  if (data.sources && (!Array.isArray(data.sources) || data.sources.length === 0)) {
    fileErrors.push(`sources must be non-empty array`);
  }

  if (data.id) {
    if (discoveredLessons[data.id]) {
      fileErrors.push(`Duplicate lesson ID '${data.id}'`);
    }
    discoveredLessons[data.id] = { ...data, _path: relPath };
  }

  if (fileErrors.length > 0) {
    fileErrors.forEach(e => allErrors.push(`${relPath}: ${e}`));
    console.log(`  [FAIL] ${path.basename(file)} (${data.id})`);
  } else {
    console.log(`  [PASS] ${path.basename(file)} (${data.id})`);
  }
}

// 2. Scan and validate all quizzes
const quizzesDir = path.join(contentDir, 'quizzes');
const quizFiles = findFiles(quizzesDir, /\.quiz\.json$/);
console.log(`\n[2/3] Validating Quizzes (${quizFiles.length} files found)...`);

let totalQuizItems = 0;
for (let file of quizFiles) {
  const relPath = path.relative(workspaceRoot, file);
  let items;
  try {
    items = JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (err) {
    allErrors.push(`${relPath}: Invalid JSON (${err.message})`);
    console.log(`  [FAIL] ${path.basename(file)}: Invalid JSON`);
    continue;
  }

  if (!Array.isArray(items)) {
    allErrors.push(`${relPath}: Must be an array of quiz items`);
    continue;
  }

  let fileErrors = [];
  for (let idx = 0; idx < items.length; idx++) {
    totalQuizItems++;
    const item = items[idx];
    const itemReq = ["id", "lesson_id", "module", "type", "question", "answer", "explanation", "difficulty", "source"];
    for (let req of itemReq) {
      if (item[req] === undefined || item[req] === "") {
        fileErrors.push(`item[${idx}]: Missing '${req}'`);
      }
    }
    if (item.id && !QUIZ_ID_PATTERN.test(item.id)) {
      fileErrors.push(`item[${idx}]: Invalid quiz ID '${item.id}'`);
    }
    if (item.module && !VALID_MODULES.includes(item.module)) {
      fileErrors.push(`item[${idx}]: Invalid module '${item.module}'`);
    }
    if (item.type && !VALID_QUIZ_TYPES.includes(item.type)) {
      fileErrors.push(`item[${idx}]: Invalid type '${item.type}'`);
    }
    if (item.difficulty && !VALID_DIFFICULTIES.includes(item.difficulty)) {
      fileErrors.push(`item[${idx}]: Invalid difficulty '${item.difficulty}'`);
    }
    if (item.explanation && item.explanation.length < 20) {
      fileErrors.push(`item[${idx}]: Explanation must be at least 20 chars`);
    }

    if (item.id) {
      if (discoveredQuizzes[item.id]) {
        fileErrors.push(`item[${idx}]: Duplicate quiz ID '${item.id}'`);
      }
      discoveredQuizzes[item.id] = { ...item, _path: relPath };
    }
  }

  if (fileErrors.length > 0) {
    fileErrors.forEach(e => allErrors.push(`${relPath}: ${e}`));
    console.log(`  [FAIL] ${path.basename(file)} (${items.length} items)`);
  } else {
    console.log(`  [PASS] ${path.basename(file)} (${items.length} items)`);
  }
}

// 3. Cross-reference checks
console.log(`\n[3/3] Checking Cross-Reference Referential Integrity...`);
const crossErrors = [];

for (let [lessonId, lData] of Object.entries(discoveredLessons)) {
  if (Array.isArray(lData.quiz_ids)) {
    for (let qid of lData.quiz_ids) {
      if (!discoveredQuizzes[qid]) {
        crossErrors.push(`${lData._path}: References missing quiz_id '${qid}'`);
      } else if (discoveredQuizzes[qid].module !== lData.module) {
        crossErrors.push(`${lData._path}: Module mismatch with quiz '${qid}'`);
      }
    }
  }
  if (Array.isArray(lData.prereqs)) {
    for (let prereqId of lData.prereqs) {
      if (!discoveredLessons[prereqId]) {
        crossErrors.push(`${lData._path}: Prerequisite lesson '${prereqId}' not found`);
      }
    }
  }
}

for (let [qid, qData] of Object.entries(discoveredQuizzes)) {
  if (qData.lesson_id && !discoveredLessons[qData.lesson_id]) {
    crossErrors.push(`${qData._path}: Quiz references non-existent lesson_id '${qData.lesson_id}'`);
  }
}

crossErrors.forEach(e => allErrors.push(e));
console.log(`  [${crossErrors.length === 0 ? 'PASS' : 'FAIL'}] Cross-reference check: ${Object.keys(discoveredLessons).length} lessons, ${Object.keys(discoveredQuizzes).length} quizzes`);

console.log("\n============================================================");
console.log("                    VALIDATION SUMMARY                      ");
console.log("============================================================");
console.log(`Total Lessons Validated: ${Object.keys(discoveredLessons).length}`);
console.log(`Total Quizzes Validated: ${totalQuizItems}`);
console.log(`Total Errors Found:      ${allErrors.length}`);

if (allErrors.length > 0) {
  console.log("\nERROR DETAILS:");
  allErrors.forEach(e => console.log(`  x ${e}`));
  console.log(`\n[FAILED] Content validation failed with ${allErrors.length} errors.\n`);
  process.exit(1);
} else {
  console.log("\n[SUCCESS] All curriculum content and quizzes passed 100% validation!\n");
  process.exit(0);
}
