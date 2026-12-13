/**
 * The edition mark on the cover: the version and the short commit of the build, small, in a
 * corner ("Edition v0.1.0 · 9e8653a"), so anyone can say which build they are looking at.
 *
 * Pure: the title scene reads the build's values and hands them in.
 */

/** What the build may say about itself. Every part is optional; none means no mark. */
export interface BuildStamp {
  /** The package version ("0.1.0" or "v0.1.0"). */
  version?: string;
  /** The commit the build was cut from (any length of hex; the mark prints seven). */
  commit?: string;
  /** The release label of the Pages build ("v0.1.0", "alpha-1", "main-<sha>"). */
  label?: string;
}

const VERSION = /(?:^|[^0-9a-z.])v?(\d+\.\d+(?:\.\d+)?)(?![0-9a-z.])/i;
const COMMIT = /(?:^|[^0-9a-z])([0-9a-f]{7,40})(?![0-9a-z])/i;
const HEX = /^[0-9a-f]{7,40}$/i;

/** The version in a stamp, as "v0.1.0": the version itself, else one found in the label. */
function versionOf(stamp: BuildStamp): string {
  const m = VERSION.exec(stamp.version ?? '') ?? VERSION.exec(stamp.label ?? '');
  return m ? `v${m[1]}` : '';
}

/** The commit in a stamp, cut to seven: the commit itself, else one found in the label. */
function commitOf(stamp: BuildStamp): string {
  const own = (stamp.commit ?? '').trim();
  const hex = HEX.test(own) ? own : (COMMIT.exec(stamp.label ?? '')?.[1] ?? '');
  // A run of digits alone is a number in a label, not a commit ("build-20261212").
  return /[a-f]/i.test(hex) ? hex.slice(0, 7).toLowerCase() : '';
}

/**
 * What the cover prints: "v0.1.0 · 9e8653a", either part alone, or nothing. Only a version
 * number and a short hash ever reach the page: a branch name or free text in a label does not.
 */
export function editionMark(stamp: BuildStamp): string {
  return [versionOf(stamp), commitOf(stamp)].filter(Boolean).join(' · ');
}
