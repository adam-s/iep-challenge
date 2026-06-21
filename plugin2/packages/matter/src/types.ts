export interface Matter {
  readonly id: string;
  readonly type: string;
  readonly title: string;
  readonly identifiers: Readonly<Record<string, unknown>>;
  readonly createdAt: string;
  readonly updatedAt: string;
}
