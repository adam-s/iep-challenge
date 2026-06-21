export type FileItem = {
  id: string;
  name: string;
  kind: "folder" | "pdf" | "doc" | "image" | "audio" | "sheet";
  size?: string;
  modified: string; // ISO
  modifiedBy: string;
  studentRef?: string;
  tags?: string[];
};

export const fileTree: { path: string; items: FileItem[] }[] = [
  {
    path: "/",
    items: [
      { id: "fd-students", name: "Students", kind: "folder", modified: "2026-05-13T08:00:00Z", modifiedBy: "AR" },
      { id: "fd-evals", name: "Evaluations", kind: "folder", modified: "2026-05-12T14:00:00Z", modifiedBy: "DK" },
      { id: "fd-meetings", name: "Meetings", kind: "folder", modified: "2026-05-11T17:30:00Z", modifiedBy: "AR" },
      { id: "fd-compliance", name: "Compliance", kind: "folder", modified: "2026-05-08T10:00:00Z", modifiedBy: "RM" },
      { id: "fd-templates", name: "Templates", kind: "folder", modified: "2026-04-20T11:00:00Z", modifiedBy: "RM" },
    ],
  },
  {
    path: "/Students",
    items: [
      { id: "f-1", name: "Alex R. — current plan.pdf", kind: "pdf", size: "1.2 MB", modified: "2026-05-12T14:18:00Z", modifiedBy: "AR", studentRef: "alex-r", tags: ["plan", "current"] },
      { id: "f-2", name: "Maria S. — running record May.pdf", kind: "pdf", size: "412 KB", modified: "2026-05-12T14:18:00Z", modifiedBy: "SC", studentRef: "maria-s", tags: ["evaluation"] },
      { id: "f-3", name: "Noah C. — draft plan v3.docx", kind: "doc", size: "84 KB", modified: "2026-05-13T08:00:00Z", modifiedBy: "AR", studentRef: "noah-c", tags: ["draft"] },
      { id: "f-4", name: "Jordan P. — consent forms (signed).pdf", kind: "pdf", size: "228 KB", modified: "2026-05-11T11:02:00Z", modifiedBy: "Family", studentRef: "jordan-p", tags: ["consent"] },
      { id: "f-5", name: "Theo B. — behavior log.xlsx", kind: "sheet", size: "62 KB", modified: "2026-05-10T07:45:00Z", modifiedBy: "MJ", studentRef: "theo-b" },
      { id: "f-6", name: "Inés D. — math work samples.zip", kind: "doc", size: "3.4 MB", modified: "2026-05-09T10:00:00Z", modifiedBy: "AR", studentRef: "ines-d" },
    ],
  },
  {
    path: "/Evaluations",
    items: [
      { id: "f-e1", name: "Jordan P. — observation 1.pdf", kind: "pdf", size: "240 KB", modified: "2026-05-12T14:22:00Z", modifiedBy: "DK", studentRef: "jordan-p" },
      { id: "f-e2", name: "Jordan P. — observation 2.pdf", kind: "pdf", size: "256 KB", modified: "2026-05-13T11:00:00Z", modifiedBy: "DK", studentRef: "jordan-p" },
      { id: "f-e3", name: "Kai W. — vision report.pdf", kind: "pdf", size: "1.8 MB", modified: "2026-04-22T09:00:00Z", modifiedBy: "External", studentRef: "kai-w" },
    ],
  },
  {
    path: "/Meetings",
    items: [
      { id: "f-mt1", name: "Alex R. — annual review notice.pdf", kind: "pdf", size: "112 KB", modified: "2026-05-09T15:00:00Z", modifiedBy: "AR", studentRef: "alex-r" },
      { id: "f-mt2", name: "Theo B. — meeting notice draft.pdf", kind: "pdf", size: "108 KB", modified: "2026-05-11T17:30:00Z", modifiedBy: "AR", studentRef: "theo-b" },
      { id: "f-mt3", name: "Recording — eligibility team Apr 2026.m4a", kind: "audio", size: "44 MB", modified: "2026-04-18T16:00:00Z", modifiedBy: "AR" },
    ],
  },
  {
    path: "/Compliance",
    items: [
      { id: "f-c1", name: "Year-end checklist.pdf", kind: "pdf", size: "1.2 MB", modified: "2026-05-08T10:00:00Z", modifiedBy: "RM" },
      { id: "f-c2", name: "Quarterly audit log.pdf", kind: "pdf", size: "640 KB", modified: "2026-04-30T17:00:00Z", modifiedBy: "RM" },
    ],
  },
];

export function getFolder(path: string) {
  return fileTree.find((f) => f.path === path);
}
