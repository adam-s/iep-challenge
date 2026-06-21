export type School = {
  id: string;
  name: string;
  grades: string;
  caseload: number;
};

export const schools: School[] = [
  { id: "lincoln", name: "Lincoln Elementary", grades: "K–5", caseload: 38 },
  { id: "harbor", name: "Harbor Middle", grades: "6–8", caseload: 41 },
  { id: "westridge", name: "Westridge High", grades: "9–12", caseload: 27 },
  { id: "early", name: "Early Learning Center", grades: "Pre-K", caseload: 9 },
];
