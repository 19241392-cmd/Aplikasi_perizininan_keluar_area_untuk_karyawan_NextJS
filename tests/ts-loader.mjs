import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';

const PROJECT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC_ROOT = path.join(PROJECT_ROOT, 'src');

function resolveCandidate(absPath) {
  const candidates = [
    absPath,
    `${absPath}.ts`,
    `${absPath}.tsx`,
    `${absPath}.js`,
    `${absPath}.mjs`,
    path.join(absPath, 'index.ts'),
    path.join(absPath, 'index.js'),
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
      return pathToFileURL(candidate).href;
    }
  }
  return null;
}

export async function resolve(specifier, context, nextResolve) {
  if (specifier === 'next/server') {
    return nextResolve('next/server.js', context);
  }

  if (specifier.startsWith('@/')) {
    const absPath = path.join(SRC_ROOT, specifier.slice(2));
    const found = resolveCandidate(absPath);
    if (found) return { url: found, shortCircuit: true };
  }

  if ((specifier.startsWith('./') || specifier.startsWith('../')) && !path.extname(specifier)) {
    const parentPath = context.parentURL ? fileURLToPath(context.parentURL) : PROJECT_ROOT;
    const absPath = path.resolve(path.dirname(parentPath), specifier);
    const found = resolveCandidate(absPath);
    if (found) return { url: found, shortCircuit: true };
  }

  return nextResolve(specifier, context);
}
