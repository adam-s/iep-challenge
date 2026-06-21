/**
 * Print-only header strip. Hidden on screen (display:none in globals.css);
 * surfaced under @media print so stapled paper packets carry unambiguous
 * student + document identity at the top of every page.
 */
export function PrintHeader({
  studentLegalName,
  dob,
  gradeLevel,
  documentLabel,
  documentDate,
}: {
  studentLegalName: string;
  dob: string | null;
  gradeLevel: string | null;
  documentLabel: string;
  documentDate: Date | string | null;
}) {
  const dobLabel = dob
    ? new Date(dob).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    : "—";
  const docDate = documentDate
    ? typeof documentDate === "string"
      ? new Date(documentDate)
      : documentDate
    : null;
  return (
    <div
      data-print-header
      className="grid grid-cols-3 gap-4 text-label text-fg-default"
    >
      <div>
        <p className="font-medium uppercase tracking-wide">Student</p>
        <p>{studentLegalName}</p>
      </div>
      <div>
        <p className="font-medium uppercase tracking-wide">DOB · Grade</p>
        <p>
          {dobLabel} · {gradeLevel ?? "—"}
        </p>
      </div>
      <div className="text-right">
        <p className="font-medium uppercase tracking-wide">{documentLabel}</p>
        <p>
          {docDate
            ? docDate.toLocaleDateString("en-US", {
                month: "short",
                day: "numeric",
                year: "numeric",
              })
            : "—"}
        </p>
      </div>
    </div>
  );
}
