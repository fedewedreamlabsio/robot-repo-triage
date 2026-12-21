import { classifyFiles, triageRepo } from '../dist/index.js';

// Hold everything but the file tree constant.
const meta = {
  fullName: 'maker/bench-arm',
  htmlUrl: 'https://github.com/maker/bench-arm',
  description: 'A tabletop robot arm',
  topics: ['robot-arm'],
  homepage: null,
  stars: 0,
  forks: 0,
  openIssues: 0,
  pushedAt: null,
  archived: false,
  fork: false,
  sourceFullName: null,
  defaultBranch: 'main',
  licenseSpdx: 'MIT',
};

for (const files of [
  ['meshes/link.stl', 'arm.urdf'],
  ['print/link.stl'],
  ['print/link.stl', 'docs/bom.csv', 'assembly_guide.pdf'],
]) {
  const result = triageRepo(meta, classifyFiles(files), null);
  console.log(result.decision.padEnd(10), result.reasons.join(', '));
}
