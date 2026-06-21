// Directory sample data — the flat "everyone in the system" registry the admin
// People table works from (distinct from the 3-pane /people directory, which is a
// per-case lens). A deliberately long list (54 rows) so the table demonstrates a
// real pager: 25 per page over three pages, with the body scrolling within a page.
// Fictional, person-first fixtures.

export type DirectoryRole =
  | "Case manager"
  | "Family"
  | "Teacher"
  | "Evaluator"
  | "Service provider"
  | "Administrator"
  | "Student";

export const DIRECTORY_ROLES: DirectoryRole[] = [
  "Case manager",
  "Family",
  "Teacher",
  "Evaluator",
  "Service provider",
  "Administrator",
  "Student",
];

export type DirectoryPerson = {
  id: string;
  name: string;
  initials: string;
  role: DirectoryRole;
  email: string;
  // Soft-delete: a deactivated person stays in the registry (relationships and
  // history intact) but is hidden from pickers. The table flips a status badge.
  active: boolean;
};

const FIRST = [
  "Aisha", "Marco", "Elena", "Sarah", "Daniel", "Priya", "Liam", "Noah", "Maya",
  "Owen", "Sofia", "Ethan", "Aria", "Lucas", "Nina", "Diego", "Chloe", "Mateo",
  "Ivy", "Caleb", "Zoe", "Omar", "Hana", "Theo", "Lena", "Ravi", "Mia", "Jonah",
];
const LAST = [
  "Roberts", "Rivera", "Choi", "Nguyen", "Patel", "Okafor", "Kim", "Alvarez",
  "Brooks", "Delgado", "Fischer", "Greene", "Haddad", "Ito", "Jensen",
  "Kowalski", "Lambert", "Mensah",
];

function build(): DirectoryPerson[] {
  const out: DirectoryPerson[] = [];
  for (let i = 0; i < 54; i++) {
    const first = FIRST[i % FIRST.length]!;
    const last = LAST[(i * 5 + 1) % LAST.length]!;
    out.push({
      id: `${first}-${last}-${i}`.toLowerCase(),
      name: `${first} ${last}`,
      initials: (first[0]! + last[0]!).toUpperCase(),
      role: DIRECTORY_ROLES[i % DIRECTORY_ROLES.length]!,
      email: `${first}.${last}@lincoln.k12`.toLowerCase(),
      active: i % 9 !== 4,
    });
  }
  return out;
}

export const directory: DirectoryPerson[] = build();
