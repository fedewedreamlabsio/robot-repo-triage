import type { RobotCategory } from "./taxonomy.js";

// Cheap, deterministic triage from repository metadata, file paths and the
// README. It ranks candidates for closer review.
export type RepoMeta = {
  fullName: string;
  htmlUrl: string;
  description: string | null;
  homepage: string | null;
  topics: string[];
  stars: number;
  forks: number;
  openIssues: number;
  pushedAt: string | null;
  archived: boolean;
  fork: boolean;
  sourceFullName: string | null;
  defaultBranch: string;
  // null: no license file detected; "NOASSERTION": a license GitHub can't name.
  licenseSpdx: string | null;
};
export type FileEvidence = {
  step: number;
  printable: number;
  meshOnly: number;
  nativeCad: number;
  urdf: number;
  mjcf: number;
  sdf: number;
  pcb: number;
  gerber: number;
  bom: number;
  firmware: number;
  code: number;
  assembly: number;
  licenseFiles: string[];
  total: number;
  truncated: boolean;
};
export type ReadmeEvidence = {
  length: number;
  cadLinks: string[];
  bomMention: boolean;
  guideMention: boolean;
  costMentions: string[];
  mediaLinks: string[];
  ecosystems: string[];
  hardwareLicenseHints: string[];
  nonCommercialMention: boolean;
  comingSoon: boolean;
};
export type RepoTriage = {
  version: 1;
  decision: "eligible" | "watchlist" | "parked" | "rejected";
  reasons: string[];
  category: RobotCategory | null;
  priority: number;
  parts: Record<"cad" | "bom" | "pcb" | "code" | "sim" | "guide", boolean>;
  licenses: {
    repo: string | null;
    hardwareHints: string[];
    nonCommercial: boolean;
    unlicensed: boolean;
  };
  files: FileEvidence;
  readme: ReadmeEvidence;
  repo: {
    stars: number;
    forks: number;
    pushedAt: string | null;
    archived: boolean;
    topics: string[];
    description: string | null;
    homepage: string | null;
  };
};

const DAY = 86_400_000;
// Meshes beside a URDF/MJCF are visual models for simulation, not printable parts.
const SIM_DIR =
  /(^|\/)(meshes|mesh|urdf|xacro|mjcf|mujoco|description|descriptions|sdf|gazebo|isaac|sim|simulation)(\/|$)/;
const NATIVE_CAD = new Set([
  "f3d",
  "f3z",
  "fcstd",
  "sldprt",
  "sldasm",
  "ipt",
  "iam",
  "scad",
  "3dm",
  "catpart",
  "catproduct",
  "x_t",
  "igs",
  "iges",
]);
const CODE = new Set([
  "py",
  "cpp",
  "cc",
  "c",
  "h",
  "hpp",
  "rs",
  "ino",
  "js",
  "ts",
  "go",
  "java",
  "jl",
  "lua",
  "m",
]);
const GERBER = new Set([
  "gbr",
  "gtl",
  "gbl",
  "gto",
  "gbo",
  "gts",
  "gbs",
  "drl",
]);

export function classifyFiles(
  paths: string[],
  truncated = false,
): FileEvidence {
  const files: FileEvidence = {
    step: 0,
    printable: 0,
    meshOnly: 0,
    nativeCad: 0,
    urdf: 0,
    mjcf: 0,
    sdf: 0,
    pcb: 0,
    gerber: 0,
    bom: 0,
    firmware: 0,
    code: 0,
    assembly: 0,
    licenseFiles: [],
    total: paths.length,
    truncated,
  };
  for (const path of paths) {
    const lower = path.toLowerCase();
    const base = lower.slice(lower.lastIndexOf("/") + 1);
    const ext = base.includes(".") ? base.slice(base.lastIndexOf(".") + 1) : "";
    if (ext === "step" || ext === "stp") files.step++;
    else if (ext === "stl" || ext === "3mf") {
      if (SIM_DIR.test(lower)) files.meshOnly++;
      else files.printable++;
    } else if (
      // Printable parts shipped as an archive, e.g. Faze4's STL_V2.zip.
      ["zip", "rar", "7z"].includes(ext) &&
      /(^|[^a-z])(stls?|step|stp|cad|print\w*)([^a-z]|$)/.test(base)
    )
      files.printable++;
    else if (ext === "dae" || ext === "obj") files.meshOnly++;
    else if (NATIVE_CAD.has(ext)) files.nativeCad++;
    else if (ext === "urdf" || ext === "xacro") files.urdf++;
    else if (ext === "xml" && /mjcf|mujoco|(^|\/)scene\.xml$/.test(lower))
      files.mjcf++;
    else if (ext === "sdf") files.sdf++;
    else if (/^kicad_(pcb|sch|pro)$/.test(ext) || ext === "brd") files.pcb++;
    else if (GERBER.has(ext) || /(^|\/)gerbers?(\/|$)/.test(lower))
      files.gerber++;
    if (CODE.has(ext)) files.code++;
    if (
      /(^|[/_. -])(bom|bill[_ -]?of[_ -]?materials|parts[_ -]?list)([/_. -]|$)/.test(
        lower,
      )
    )
      files.bom++;
    if (
      base === "platformio.ini" ||
      ext === "ino" ||
      /(^|\/)firmware(\/|$)/.test(lower)
    )
      files.firmware++;
    if (
      /assembly|build[_ -]?guide|instructions/.test(lower) &&
      /^(pdf|md|html?)$/.test(ext)
    )
      files.assembly++;
    if (
      /^(licen[sc]e|copying)([._-]|$)/.test(base) &&
      files.licenseFiles.length < 10
    )
      files.licenseFiles.push(path);
  }
  return files;
}

const HARDWARE_LICENSES: [string, RegExp][] = [
  ["CC-BY-NC-SA", /\bcc[ -]?by[ -]?nc[ -]?sa\b|licenses\/by-nc-sa\//i],
  ["CC-BY-NC", /\bcc[ -]?by[ -]?nc\b(?![ -]?sa)|licenses\/by-nc\//i],
  ["CC-BY-SA", /\bcc[ -]?by[ -]?sa\b|licenses\/by-sa\//i],
  ["CC-BY", /\bcc[ -]?by\b(?![ -]?(?:nc|sa)\b)|licenses\/by\/\d/i],
  ["CERN-OHL-S", /cern[ -]?ohl[ -]?s\b/i],
  ["CERN-OHL-W", /cern[ -]?ohl[ -]?w\b/i],
  ["CERN-OHL-P", /cern[ -]?ohl[ -]?p\b/i],
  ["CERN-OHL", /cern[ -]?ohl(?![ -]?[swp]\b)/i],
  ["TAPR-OHL", /tapr[ -]?ohl/i],
  ["Solderpad", /solderpad/i],
];
const CAD_HOSTS = [
  "cad.onshape.com",
  "makerworld.com",
  "printables.com",
  "thingiverse.com",
  "cults3d.com",
  "grabcad.com",
  "a360.co",
  "autodesk360.com",
  "hackaday.io",
];
const ECOSYSTEM_PATTERNS: [string, RegExp][] = [
  ["lerobot", /lerobot/i],
  ["ros2", /\bros ?2\b|\bros2\b/i],
  ["mujoco", /mujoco|\bmjx\b|\bmjcf\b/i],
  ["isaac", /isaac ?(sim|lab|gym)/i],
  ["gazebo", /gazebo/i],
  ["pybullet", /pybullet/i],
];
// "Free for non-commercial use" about a CAD tool's plan (Onshape, Fusion 360) says
// nothing about the robot's own terms.
const TOOL = /onshape|fusion ?360|autodesk|solidworks|altium|easyeda|eagle\b/i;
const TOOL_PLAN =
  /\bfree\b|\baccount\b|\bplan\b|\bsubscription\b|\bpersonal\b|\bhobby|\beducation/i;

/** Non-commercial wording about the project itself, sentence by sentence. */
export function mentionsNonCommercialTerms(text: string) {
  return text
    .split(/(?<=[.!?])\s+|\n+/)
    .some(
      (sentence) =>
        /non[- ]?commercial/i.test(sentence) &&
        !(TOOL.test(sentence) && TOOL_PLAN.test(sentence)),
    );
}

const COMING_SOON =
  /coming soon|will be (?:released|published|open[- ]sourced|made (?:public|available))|to be (?:released|open[- ]sourced)|(?:cad|hardware|design|stl|step) files? (?:are|will be) (?:coming|available) soon|release (?:the )?(?:cad|hardware|design|files) (?:soon|later)/i;

export function readmeEvidence(readme: string | null): ReadmeEvidence {
  const text = (readme ?? "").slice(0, 120_000);
  const links = [...text.matchAll(/https?:\/\/[^\s)"'<>\]]+/gi)].map((m) =>
    m[0].replace(/[.,;:!?]+$/, ""),
  );
  const host = (link: string) => {
    try {
      return new URL(link).hostname.toLowerCase().replace(/^www\./, "");
    } catch {
      return "";
    }
  };
  const cadLinks = [
    ...new Set(
      links.filter((link) =>
        CAD_HOSTS.some(
          (cad) => host(link) === cad || host(link).endsWith(`.${cad}`),
        ),
      ),
    ),
  ].slice(0, 8);
  const mediaLinks = [
    ...new Set(
      links
        .filter(
          (link) =>
            /^(x\.com|twitter\.com)$/.test(host(link)) &&
            /\/status\//.test(link),
        )
        .concat(
          links.filter((link) =>
            /(^|\.)youtube\.com$|^youtu\.be$/.test(host(link)),
          ),
        ),
    ),
  ].slice(0, 8);
  const costMentions = [
    ...text.matchAll(
      /(?:[$€£]\s?\d[\d,.]*\s?[kK]?|\b\d[\d,.]*\s?(?:USD|EUR|dollars|euros?)\b)/g,
    ),
  ]
    .map((m) =>
      text
        .slice(Math.max(0, m.index - 60), m.index + m[0].length + 40)
        .replace(/\s+/g, " ")
        .trim(),
    )
    .slice(0, 3);
  return {
    length: text.length,
    cadLinks,
    bomMention: /\bbom\b|bill of materials|parts list/i.test(text),
    guideMention:
      /assembly (?:guide|instructions|manual)|build guide|building instructions|how to build/i.test(
        text,
      ),
    costMentions,
    mediaLinks,
    ecosystems: ECOSYSTEM_PATTERNS.filter(([, re]) => re.test(text)).map(
      ([key]) => key,
    ),
    hardwareLicenseHints: HARDWARE_LICENSES.filter(([, re]) =>
      re.test(text),
    ).map(([key]) => key),
    nonCommercialMention: mentionsNonCommercialTerms(text),
    comingSoon: COMING_SOON.test(text),
  };
}

// A gripper mention counts half: arms often ship with one.
const CATEGORY_PATTERNS: [RobotCategory, RegExp, number][] = [
  ["humanoid", /\bhumanoids?\b(?! hands?\b)/gi, 2],
  [
    "quadruped",
    /quadruped|robot ?dogs?|robodog|four[- ]legged|spot ?micro/gi,
    2,
  ],
  ["biped", /\bbiped|two[- ]legged|wheel[- ]legged/gi, 2],
  [
    "hand",
    /\b(?:robot(?:ic)?|dexterous|humanoid|prosthetic|bionic|anthropomorphic) hands?\b/gi,
    2,
  ],
  ["hand", /\bgrippers?\b/gi, 1],
  [
    "arm",
    /robot(?:ic)? arms?|\bmanipulators?\b|\b\d[- ]?dof arms?|\bso[- ]?(?:10[01]|arm)/gi,
    2,
  ],
  ["rover", /\brovers?\b|rocker[- ]bogie/gi, 2],
  ["drone", /\bdrones?\b|quadcopter|\buavs?\b|multirotor/gi, 2],
  [
    "mobile",
    /mobile (?:robot|base|manipulator)s?|differential drive|omni(?:directional)? (?:base|wheel)s?|lekiwi/gi,
    2,
  ],
];
const ROBOT_WORDS =
  /\b(robots?|robotic|robotics|humanoid|quadruped|biped(?:al)?|manipulator|gripper|rover|exoskeleton|drone|end[- ]effector)\b/gi;

// Name, description and topics weigh three times as much as the README; ties
// go to the earlier category.
export function categoryGuess(
  identity: string,
  readmeHead = "",
): RobotCategory | null {
  const scores = new Map<RobotCategory, number>();
  for (const [category, pattern, weight] of CATEGORY_PATTERNS) {
    const hits =
      (identity.match(pattern)?.length ?? 0) * 3 +
      (readmeHead.match(pattern)?.length ?? 0);
    if (hits) scores.set(category, (scores.get(category) ?? 0) + hits * weight);
  }
  let best: RobotCategory | null = null;
  let bestScore = 0;
  for (const [category, score] of scores)
    if (score > bestScore) {
      best = category;
      bestScore = score;
    }
  return best;
}

export function triageRepo(
  meta: RepoMeta,
  files: FileEvidence,
  readme: string | null,
  options: { signalCount?: number; now?: Date } = {},
): RepoTriage {
  const now = options.now ?? new Date();
  const evidence = readmeEvidence(readme);
  const name = meta.fullName.split("/")[1] ?? meta.fullName;
  const identity = [
    name.replace(/[-_]/g, " "),
    meta.description ?? "",
    meta.topics.join(" "),
  ].join(" ");
  const head = (readme ?? "").slice(0, 5000);
  const category = categoryGuess(identity, head);
  const robotWords =
    (identity.match(ROBOT_WORDS)?.length ?? 0) +
    (head.match(ROBOT_WORDS)?.length ?? 0);
  const robot = category !== null || robotWords >= 2;
  const parts = {
    cad:
      files.step + files.printable + files.nativeCad > 0 ||
      evidence.cadLinks.length > 0,
    bom: files.bom > 0 || evidence.bomMention,
    pcb: files.pcb + files.gerber > 0,
    code: files.code > 0,
    sim: files.urdf + files.mjcf + files.sdf > 0,
    guide: files.assembly > 0 || evidence.guideMention,
  };
  const completeness = Object.values(parts).filter(Boolean).length;
  const nonCommercial =
    evidence.hardwareLicenseHints.some((hint) => hint.includes("-NC")) ||
    evidence.nonCommercialMention;
  const licenses = {
    repo: meta.licenseSpdx,
    hardwareHints: evidence.hardwareLicenseHints,
    nonCommercial,
    unlicensed:
      meta.licenseSpdx === null && evidence.hardwareLicenseHints.length === 0,
  };
  const reasons: string[] = [];
  let decision: RepoTriage["decision"];
  if (
    /^awesome[-_]/i.test(name) ||
    /curated list|awesome list|list of (?:open[- ]source )?(?:robots|projects)/i.test(
      meta.description ?? "",
    )
  ) {
    decision = "rejected";
    reasons.push("list_or_collection");
  } else if (!robot) {
    decision = "rejected";
    reasons.push("not_a_robot");
  } else if (!parts.cad) {
    if (evidence.comingSoon) {
      decision = "watchlist";
      reasons.push("announced_without_files");
    } else {
      decision = "rejected";
      reasons.push(
        files.meshOnly > 0 && parts.sim
          ? "simulation_assets_only"
          : "no_hardware_files",
      );
    }
  } else if (completeness >= 3) {
    decision = "eligible";
    reasons.push("hardware_documented");
  } else {
    decision = "parked";
    reasons.push("thin_hardware_evidence");
  }
  if (meta.archived) reasons.push("archived");
  if (licenses.unlicensed) reasons.push("no_license_detected");
  if (nonCommercial) reasons.push("non_commercial_hint");
  if (files.truncated) reasons.push("file_list_truncated");

  const pushed = meta.pushedAt ? Date.parse(meta.pushedAt) : NaN;
  const age = Number.isNaN(pushed) ? Infinity : (now.getTime() - pushed) / DAY;
  // Research order only: popularity, documented parts, recency, independent mentions.
  const priority = Math.max(
    0,
    Math.min(
      100,
      Math.min(40, Math.round(10 * Math.log10(meta.stars + 1))) +
        completeness * 6 +
        (age <= 90 ? 12 : age <= 365 ? 6 : 0) +
        Math.min(12, Math.max(0, (options.signalCount ?? 1) - 1) * 4),
    ),
  );
  return {
    version: 1,
    decision,
    reasons,
    category,
    priority,
    parts,
    licenses,
    files,
    readme: evidence,
    repo: {
      stars: meta.stars,
      forks: meta.forks,
      pushedAt: meta.pushedAt,
      archived: meta.archived,
      topics: meta.topics.slice(0, 20),
      description: meta.description?.slice(0, 300) ?? null,
      homepage: meta.homepage,
    },
  };
}
