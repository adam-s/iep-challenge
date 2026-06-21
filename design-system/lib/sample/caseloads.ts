// Caseload sample data — staff and the students they carry, with weekly
// service minutes against a cap. Ported from the prototype's admin sample data;
// fictional, ethics-compliant fixtures.

export type StaffCaseload = {
  staffId: string;
  staffName: string;
  initials: string;
  role: string;
  building: string;
  minutesPerWeek: number;
  cap: number;
  students: Array<{
    studentId: string;
    shortName: string;
    grade: string;
    minutesPerWeek: number;
    needTier: "I" | "II" | "III";
    note?: string;
  }>;
};

export const caseloads: StaffCaseload[] = [
  {
    staffId: "ar",
    staffName: "Aisha Roberts",
    initials: "AR",
    role: "Case manager · Lincoln",
    building: "Lincoln Elementary",
    minutesPerWeek: 1230,
    cap: 1200,
    students: [
      { studentId: "alex-r", shortName: "Alex R.", grade: "3", minutesPerWeek: 240, needTier: "II" },
      { studentId: "maria-s", shortName: "Maria S.", grade: "5", minutesPerWeek: 90, needTier: "I" },
      { studentId: "jordan-p", shortName: "Jordan P.", grade: "2", minutesPerWeek: 180, needTier: "III", note: "Behavior caseload — pull-out + co-teach" },
      { studentId: "rae-l", shortName: "Rae L.", grade: "4", minutesPerWeek: 60, needTier: "I" },
      { studentId: "noah-c", shortName: "Noah C.", grade: "1", minutesPerWeek: 450, needTier: "III" },
      { studentId: "ines-d", shortName: "Inés D.", grade: "3", minutesPerWeek: 150, needTier: "II" },
      { studentId: "theo-b", shortName: "Theo B.", grade: "2", minutesPerWeek: 60, needTier: "I" },
    ],
  },
  {
    staffId: "lt",
    staffName: "Lena Torres",
    initials: "LT",
    role: "Speech-language pathologist",
    building: "Lincoln Elementary",
    minutesPerWeek: 940,
    cap: 1200,
    students: [
      { studentId: "maria-s", shortName: "Maria S.", grade: "5", minutesPerWeek: 60, needTier: "I" },
      { studentId: "kai-w", shortName: "Kai W.", grade: "5", minutesPerWeek: 30, needTier: "II" },
      { studentId: "noah-c", shortName: "Noah C.", grade: "1", minutesPerWeek: 120, needTier: "III" },
      { studentId: "jordan-p", shortName: "Jordan P.", grade: "2", minutesPerWeek: 30, needTier: "III" },
    ],
  },
  {
    staffId: "mj",
    staffName: "Marcus Jensen",
    initials: "MJ",
    role: "Resource teacher · co-teach",
    building: "Lincoln Elementary",
    minutesPerWeek: 1080,
    cap: 1200,
    students: [
      { studentId: "alex-r", shortName: "Alex R.", grade: "3", minutesPerWeek: 120, needTier: "II", note: "Co-teach reading block" },
      { studentId: "kai-w", shortName: "Kai W.", grade: "5", minutesPerWeek: 90, needTier: "II" },
      { studentId: "rae-l", shortName: "Rae L.", grade: "4", minutesPerWeek: 60, needTier: "I" },
      { studentId: "ines-d", shortName: "Inés D.", grade: "3", minutesPerWeek: 120, needTier: "II" },
    ],
  },
  {
    staffId: "dp",
    staffName: "Dr. Park",
    initials: "DP",
    role: "School psychologist · district",
    building: "—",
    minutesPerWeek: 600,
    cap: 1200,
    students: [
      { studentId: "jordan-p", shortName: "Jordan P.", grade: "2", minutesPerWeek: 60, needTier: "III", note: "FBA in progress" },
      { studentId: "noah-c", shortName: "Noah C.", grade: "1", minutesPerWeek: 90, needTier: "III" },
    ],
  },
];
