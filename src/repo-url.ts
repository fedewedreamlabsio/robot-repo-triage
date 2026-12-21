// First path segments on github.com that are site pages, not repository owners.
const RESERVED_OWNERS = new Set([
  "about",
  "apps",
  "collections",
  "customer-stories",
  "enterprise",
  "events",
  "explore",
  "features",
  "issues",
  "join",
  "login",
  "marketplace",
  "notifications",
  "orgs",
  "pricing",
  "pulls",
  "readme",
  "resources",
  "search",
  "security",
  "settings",
  "site",
  "solutions",
  "sponsors",
  "team",
  "topics",
  "trending",
  "user-attachments",
  "users",
]);

// Lower-case owner/name for a GitHub repository URL, or null for anything else.
// Project websites (including *.github.io) need research to find their repo.
export function githubRepoFromUrl(value: string): string | null {
  let url: URL;
  try {
    url = new URL(value.trim());
  } catch {
    return null;
  }
  if (!["https:", "http:"].includes(url.protocol)) return null;
  const host = url.hostname.toLowerCase().replace(/^www\./, "");
  if (host !== "github.com" && host !== "raw.githubusercontent.com")
    return null;
  const [owner, rawName] = url.pathname.split("/").filter(Boolean);
  if (!owner || !rawName || RESERVED_OWNERS.has(owner.toLowerCase()))
    return null;
  const name = rawName.replace(/\.git$/i, "");
  if (
    !/^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/.test(owner) ||
    !/^[A-Za-z0-9._-]{1,100}$/.test(name) ||
    /^\.+$/.test(name)
  )
    return null;
  return `${owner}/${name}`.toLowerCase();
}

export function candidateKey(repoFullName: string) {
  return `gh:${repoFullName.toLowerCase()}`;
}
export function githubRepoUrl(repoFullName: string) {
  return `https://github.com/${repoFullName}`;
}
