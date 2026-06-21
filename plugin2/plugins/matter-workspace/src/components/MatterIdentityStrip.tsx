import type { ReactNode } from "react";
import { Badge, PageHeader, Text } from "@plugin/ui";
import type { MatterIdentity, MatterStatusPill } from "../mockData.js";

interface MatterIdentityStripProps {
  readonly matter: MatterIdentity;
  readonly statusPills: readonly MatterStatusPill[];
  readonly breadcrumb?: ReactNode;
}

export function MatterIdentityStrip(
  props: MatterIdentityStripProps,
): ReactNode {
  const { matter, statusPills } = props;
  const hasGrade = matter.grade.trim().length > 0 && matter.grade !== "—";
  const hasSchool = matter.school.trim().length > 0 && matter.school !== "—";
  const gradeAndSchool: ReactNode[] = [];
  if (hasGrade) {
    gradeAndSchool.push(
      <Text key="grade" role="meta" as="span">
        {matter.grade}
      </Text>,
    );
  }
  if (hasSchool) {
    if (gradeAndSchool.length > 0) {
      gradeAndSchool.push(
        <Text key="sep" role="meta" as="span" color="var(--ui-subtle)">
          ·
        </Text>,
      );
    }
    gradeAndSchool.push(
      <Text key="school" role="meta" as="span">
        {matter.school}
      </Text>,
    );
  }
  return (
    <PageHeader
      title={matter.title}
      {...(props.breadcrumb !== undefined ? { breadcrumb: props.breadcrumb } : {})}
      metaLine={
        <>
          {gradeAndSchool}
          {gradeAndSchool.length > 0 && statusPills.length > 0 && (
            <Text role="meta" as="span" color="var(--ui-subtle)">
              ·
            </Text>
          )}
          {statusPills.map((pill) => (
            <Badge key={pill.label} tone={pill.tone}>
              {pill.label}
            </Badge>
          ))}
        </>
      }
    />
  );
}
