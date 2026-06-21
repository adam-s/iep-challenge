import { sources } from "@/data/source-registry";

const byJurisdiction = sources.reduce<Record<string, number>>((acc, source) => {
  acc[source.jurisdiction] = (acc[source.jurisdiction] ?? 0) + 1;
  return acc;
}, {});

const byRights = sources.reduce<Record<string, number>>((acc, source) => {
  acc[source.rightsStatus] = (acc[source.rightsStatus] ?? 0) + 1;
  return acc;
}, {});

console.log(
  JSON.stringify(
    {
      sourceCount: sources.length,
      byJurisdiction,
      byRights,
    },
    null,
    2,
  ),
);
