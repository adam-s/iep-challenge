import type { ReactNode } from "react";
import { isFamilyReader } from "@plugin/core";
import { profileBody, type Document } from "@plugin/document";
import { KeyValueField } from "@plugin/ui";
import type { IepProfile } from "./iepProfile.js";
import styles from "./IepRenderer.module.css";

interface RegisterStrings {
  readonly headings: {
    readonly concerns: string;
    readonly vision: string;
    readonly plaafp: string;
    readonly annualGoals: string;
    readonly services: string;
    readonly accommodations: string;
    readonly placement: string;
    readonly transition: string;
    readonly progressMeasurement: string;
  };
  readonly empty: string;
}

const STAFF_REGISTER: RegisterStrings = {
  headings: {
    concerns: "Parent & student concerns",
    vision: "Team vision",
    plaafp: "Present levels (PLAAFP)",
    annualGoals: "Annual goals",
    services: "Services",
    accommodations: "Accommodations",
    placement: "Placement & LRE",
    transition: "Transition (§300.320(b))",
    progressMeasurement: "Progress measurement",
  },
  // "—" reads as "intentional blank" to staff; an unfilled §300.320
  // field is the opposite — it's missing legally-required content.
  // Match the family register's posture: name the gap, don't hide it.
  empty: "Not entered yet",
};

const FAMILY_REGISTER: RegisterStrings = {
  headings: {
    concerns: "What you and the team are thinking about",
    vision: "Where you and the team want to be a year from now",
    plaafp: "Where things are now",
    annualGoals: "What we're working toward this year",
    services: "What support the school will provide",
    accommodations: "How tests and class work will be adjusted",
    placement: "Where instruction will happen",
    transition: "Planning for after high school",
    progressMeasurement: "How we'll check progress",
  },
  empty: "Not filled in yet",
};

function registerFor(personaKind?: string): RegisterStrings {
  return isFamilyReader(personaKind) ? FAMILY_REGISTER : STAFF_REGISTER;
}

export function renderIepBody(
  document: Document,
  ctx: { readonly personaKind?: string } = {},
): ReactNode {

  
  
  const profile = profileBody<IepProfile>(document);
  const register = registerFor(ctx.personaKind);
  const empty = register.empty;

  

  
  return (
    <div data-component="iep-body" className={styles.body}>
      <section className={styles.section}>
        <KeyValueField
          label={register.headings.concerns}
          value={profile.concerns ?? empty}
          prose
        />
        <KeyValueField
          label={register.headings.vision}
          value={profile.vision ?? empty}
          prose
        />
        <KeyValueField
          label={register.headings.plaafp}
          value={profile.plaafp ?? empty}
          prose
        />
      </section>

      <section className={styles.section}>
        <h3 className={styles.sectionHeading}>{register.headings.annualGoals}</h3>
        {profile.annualGoals && profile.annualGoals.length > 0 ? (
          <ul className={styles.list}>
            {profile.annualGoals.map((g) => (
              <li key={g.id} className={styles.listItem}>
                <div className={styles.listItemTitle}>{g.text}</div>
                {(g.baseline !== undefined || g.target !== undefined) && (
                  <div className={styles.listItemDetail}>
                    {g.baseline !== undefined && (
                      <span>Baseline: {g.baseline}. </span>
                    )}
                    {g.target !== undefined && <span>Target: {g.target}.</span>}
                  </div>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className={styles.empty}>{empty}</p>
        )}
      </section>

      <section className={styles.section}>
        <h3 className={styles.sectionHeading}>{register.headings.services}</h3>
        {profile.services && profile.services.length > 0 ? (
          <ul className={styles.list}>
            {profile.services.map((s) => (
              <li key={s.id} className={styles.listItem}>
                <div className={styles.listItemTitle}>{s.type}</div>
                <div className={styles.listItemDetail}>
                  {s.minutesPerWeek !== undefined &&
                    `${String(s.minutesPerWeek)} min/wk`}
                  {s.frequency !== undefined && ` · ${s.frequency}`}
                  {s.location !== undefined && ` · ${s.location}`}
                  {s.providerRole !== undefined && ` · ${s.providerRole}`}
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className={styles.empty}>{empty}</p>
        )}
      </section>

      <section className={styles.section}>
        <h3 className={styles.sectionHeading}>{register.headings.accommodations}</h3>
        {profile.accommodations && profile.accommodations.length > 0 ? (
          <ul className={styles.list}>
            {profile.accommodations.map((a) => (
              <li key={a.id} className={styles.listItem}>
                <div className={styles.listItemTitle}>{a.text}</div>
                {a.rationale !== undefined && (
                  <div className={styles.listItemDetail}>{a.rationale}</div>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className={styles.empty}>{empty}</p>
        )}
      </section>

      <section className={styles.section}>
        <KeyValueField
          label={register.headings.placement}
          value={
            <>
              {profile.placement?.setting ?? empty}
              {profile.placement?.lreNonparticipationPercentage !==
                undefined && (
                <span className={styles.placementNote}>
                  {" · "}
                  {String(profile.placement.lreNonparticipationPercentage)}%
                  time outside general ed
                </span>
              )}
            </>
          }
        />
        {profile.placement?.lreExplanation !== undefined && (
          <p className={styles.placementExplanation}>
            {profile.placement.lreExplanation}
          </p>
        )}
      </section>

      {profile.transition !== undefined && (
        <section className={styles.section}>
          <h3 className={styles.sectionHeading}>{register.headings.transition}</h3>
          <KeyValueField
            label="Postsecondary goals"
            value={profile.transition.postSecondaryGoals.join("; ") || empty}
            prose
          />
          <KeyValueField
            label="Transition services"
            value={profile.transition.transitionServices.join("; ") || empty}
            prose
          />
        </section>
      )}

      {profile.progressMeasurement !== undefined && (
        <section className={styles.section}>
          <KeyValueField
            label={register.headings.progressMeasurement}
            value={profile.progressMeasurement}
            prose
          />
        </section>
      )}
    </div>
  );
}
