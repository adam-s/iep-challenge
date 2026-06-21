export type Staff = {
  id: string;
  initials: string;
  name: string;
  role:
    | "Case manager"
    | "General-ed teacher"
    | "Special-ed teacher"
    | "Speech-language pathologist"
    | "School psychologist"
    | "Principal"
    | "District coordinator"
    | "Occupational therapist";
  school: string;
  email: string;
};

export const staff: Staff[] = [
  { id: "ar", initials: "AR", name: "Adam R.", role: "Case manager", school: "Lincoln Elementary", email: "adam.r@district.k12" },
  { id: "sc", initials: "SC", name: "Sarah C.", role: "Special-ed teacher", school: "Lincoln Elementary", email: "sarah.c@district.k12" },
  { id: "mj", initials: "MJ", name: "Marcus J.", role: "General-ed teacher", school: "Lincoln Elementary", email: "marcus.j@district.k12" },
  { id: "lt", initials: "LT", name: "Lena T.", role: "Speech-language pathologist", school: "Lincoln Elementary", email: "lena.t@district.k12" },
  { id: "dk", initials: "DK", name: "Devon K.", role: "School psychologist", school: "Lincoln Elementary", email: "devon.k@district.k12" },
  { id: "pn", initials: "PN", name: "Priya N.", role: "Principal", school: "Lincoln Elementary", email: "priya.n@district.k12" },
  { id: "rm", initials: "RM", name: "Rita M.", role: "District coordinator", school: "District office", email: "rita.m@district.k12" },
  { id: "jh", initials: "JH", name: "Jordan H.", role: "Occupational therapist", school: "Lincoln Elementary", email: "jordan.h@district.k12" },
];

export const me = staff[0]; // The signed-in case manager throughout the prototype.
