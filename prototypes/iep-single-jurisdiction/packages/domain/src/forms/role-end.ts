import { z } from "zod";

// End an active role grant. `id` is the role_assignment row id.

export const roleEndSchema = z.object({ id: z.string().uuid() });

export type RoleEndInput = z.infer<typeof roleEndSchema>;
