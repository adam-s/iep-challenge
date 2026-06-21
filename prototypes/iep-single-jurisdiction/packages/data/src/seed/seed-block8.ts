import { defaultCalendarRegistry } from "@iep/domain/deadlines";
import {
  computeRecordsDeadline,
  computeReceivingArdDeadline,
} from "@iep/domain/transfer";
import { and, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import {
  graphEdges,
  roleAssignments,
  studentTransfers,
  students,
  users,
} from "../schema";

// Block 8 sample data — covers all three subdomains so the surfaces
// aren't empty when the user inspects them.
//
//   • Transfer  — Margaret: incoming transfer in comparable_services
//                 state with the 30-day receiving-ARD clock running.
//   • Transition — Hedy (age 17, transfer-of-rights window), Katherine
//                  (age 16, federal goals active), Rosalind (age 15,
//                  Texas-only). DOBs stamped here so the per-age gates
//                  trigger.
//   • Surrogate — Grace's appointment under "ward_of_state". The other
//                 un-vetted students surface in the "Needs a surrogate"
//                 bucket organically.

function isoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function yearsAgoIso(years: number): string {
  const now = new Date();
  const target = new Date(
    Date.UTC(now.getUTCFullYear() - years, now.getUTCMonth(), now.getUTCDate()),
  );
  // Nudge a few days earlier so the age has clearly elapsed.
  target.setUTCDate(target.getUTCDate() - 30);
  return isoDate(target);
}

async function main(): Promise<void> {
  const url =
    process.env.DATABASE_URL ??
    "postgres://postgres:postgres@localhost:5438/iep_app";
  const client = postgres(url);
  const db = drizzle(client);
  const registry = defaultCalendarRegistry();

  try {
    const studentRows = await db.select().from(students);
    const byName = new Map(
      studentRows.map(
        (s) => [`${s.givenName} ${s.familyName}`, s] as const,
      ),
    );
    const ada = byName.get("Ada Lovelace");
    const grace = byName.get("Grace Hopper");
    const margaret = byName.get("Margaret Hamilton");
    const katherine = byName.get("Katherine Johnson");
    const hedy = byName.get("Hedy Lamarr");
    const rosalind = byName.get("Rosalind Franklin");

    if (!ada || !grace || !margaret || !katherine || !hedy || !rosalind) {
      console.log(
        "seed-block8: persona students missing — run db:seed:personas first.",
      );
      return;
    }

    // 1) DOBs for transition surfaces.
    await db
      .update(students)
      .set({ dob: yearsAgoIso(17) })
      .where(eq(students.id, hedy.id));
    await db
      .update(students)
      .set({ dob: yearsAgoIso(16) })
      .where(eq(students.id, katherine.id));
    await db
      .update(students)
      .set({ dob: yearsAgoIso(15) })
      .where(eq(students.id, rosalind.id));

    // 2) Backfill Ada's guardian edge with a canonical partyType so the
    //    surrogate-needs query doesn't flag her.
    await db
      .update(graphEdges)
      .set({
        metadata: {
          partyType: "biological_parent",
          source: "seed-block8",
        },
      })
      .where(
        and(
          eq(graphEdges.predicate, "GUARDIAN_OF"),
          eq(graphEdges.objectId, ada.id),
        ),
      );

    // 3) Margaret: incoming transfer mid-flight. Clear any prior to be
    //    idempotent.
    await db
      .delete(studentTransfers)
      .where(eq(studentTransfers.studentId, margaret.id));

    const transferInitiated = new Date();
    transferInitiated.setDate(transferInitiated.getDate() - 14);
    const recordsReceived = new Date(transferInitiated);
    recordsReceived.setDate(recordsReceived.getDate() + 4);
    const comparableStart = new Date(recordsReceived);
    comparableStart.setDate(comparableStart.getDate() + 2);
    const receivingArdDeadline = computeReceivingArdDeadline(comparableStart);

    await db.insert(studentTransfers).values({
      studentId: margaret.id,
      direction: "in",
      status: "comparable_services_in_effect",
      partnerLea: "Round Rock ISD",
      initiatedAt: transferInitiated,
      recordsReceivedAt: recordsReceived,
      comparableServicesStartedAt: comparableStart,
      receivingArdDeadlineAt: isoDate(receivingArdDeadline),
      notes:
        "Family relocated from Round Rock mid-semester. Records arrived "
          + "promptly; comparable services in effect while we convene the "
          + "receiving ARD.",
    });

    // 4) Demonstrate the outgoing path on a separate student so both
    //    flavors are seeded. Use Katherine.
    await db
      .delete(studentTransfers)
      .where(eq(studentTransfers.studentId, katherine.id));
    const outInitiated = new Date();
    outInitiated.setDate(outInitiated.getDate() - 2);
    const recordsDeadline = computeRecordsDeadline(outInitiated, registry);
    await db.insert(studentTransfers).values({
      studentId: katherine.id,
      direction: "out",
      status: "records_requested",
      partnerLea: "Westlake ISD",
      initiatedAt: outInitiated,
      recordsTransmittalDeadlineAt: isoDate(recordsDeadline),
      notes: "Family moved to Westlake last month. Records pending.",
    });

    // 5) Surrogate appointment for Grace under ward_of_state. Idempotent
    //    on the surrogate's email.
    const surrogateEmail = "carol.jensen@surrogate.placeholder.local";
    const existing = await db
      .select()
      .from(users)
      .where(eq(users.email, surrogateEmail))
      .limit(1);
    let surrogateUser = existing[0];
    if (!surrogateUser) {
      const [created] = await db
        .insert(users)
        .values({
          email: surrogateEmail,
          givenName: "Carol",
          familyName: "Jensen",
        })
        .returning();
      surrogateUser = created;
    }

    // Clean prior surrogate edges + role for this user (idempotent).
    await db
      .delete(graphEdges)
      .where(
        and(
          eq(graphEdges.predicate, "GUARDIAN_OF"),
          eq(graphEdges.subjectId, surrogateUser.id),
          eq(graphEdges.objectId, grace.id),
        ),
      );
    await db
      .delete(roleAssignments)
      .where(
        and(
          eq(roleAssignments.personId, surrogateUser.id),
          eq(roleAssignments.scopeKind, "student"),
          eq(roleAssignments.scopeId, grace.id),
        ),
      );

    const appointedAt = new Date();
    appointedAt.setDate(appointedAt.getDate() - 10);
    await db.insert(roleAssignments).values({
      personId: surrogateUser.id,
      role: "guardian",
      scopeKind: "student",
      scopeId: grace.id,
      startAt: appointedAt,
    });
    await db.insert(graphEdges).values({
      predicate: "GUARDIAN_OF",
      subjectKind: "person",
      subjectId: surrogateUser.id,
      objectKind: "student",
      objectId: grace.id,
      startAt: appointedAt,
      metadata: {
        partyType: "surrogate_parent",
        trigger: "ward_of_state",
        appointedAt: appointedAt.toISOString(),
        effectiveDate: isoDate(appointedAt),
        appointedByPersonId: "seed-block8",
        notes: "Seeded — Grace is in DFPS custody. Surrogate vetted by district.",
      },
    });

    console.log("seed-block8:");
    console.log(`  transfer — Margaret: incoming, comparable services, receiving ARD due ${isoDate(receivingArdDeadline)}`);
    console.log(`  transfer — Katherine: outgoing, records deadline ${isoDate(recordsDeadline)}`);
    console.log(`  transition DOBs — Hedy (17), Katherine (16), Rosalind (15)`);
    console.log(`  surrogate — Grace: appointed Carol Jensen (ward_of_state, ${isoDate(appointedAt)})`);
    console.log(`  surrogate-needs bucket — Margaret + Hedy + Rosalind + First Last unvetted`);
  } finally {
    await client.end({ timeout: 5 });
  }
}

main().catch((err) => {
  console.error("seed-block8 failed:", err);
  process.exit(1);
});
