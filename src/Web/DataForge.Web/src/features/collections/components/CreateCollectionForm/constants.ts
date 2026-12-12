import { z } from "zod";

export const collectionFormSchema = z.object({
  name: z
    .string()
    .min(1, "Collection name is required")
    .regex(/^[a-z_]+$/, "Only lowercase letters and underscores"),
  singleton: z.boolean().default(false),
  primaryKey: z.string().default("id"),
  pkType: z.enum(["auto-increment", "uuid", "string"]).default("auto-increment"),
  status: z.boolean().default(false),
  sort: z.boolean().default(false),
  dateCreated: z.boolean().default(false),
  userCreated: z.boolean().default(false),
  dateUpdated: z.boolean().default(false),
  userUpdated: z.boolean().default(false),
});

export type FormData = z.infer<typeof collectionFormSchema>;

export const COLLECTION_FORM_TABS = [
  { id: "setup", label: "Collection Setup" },
  { id: "optional", label: "Optional Field" },
] as const;

export type TabId = (typeof COLLECTION_FORM_TABS)[number]["id"];
