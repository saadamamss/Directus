// Single mirror of the backend wire contract (R-021).
// Bottom of the type graph: imports nothing from `@/lib/api/*`.

// ── Collections ─────────────────────────────────────────────────────────────

export interface CollectionMeta {
  id: number;
  name: string;
  tableName: string;
  singleton: boolean;
  primaryKey: string;
  pkType: string;
  createdAt: string;
  updatedAt: string;
}

export interface CollectionSchema {
  [key: string]: unknown;
}

export interface CollectionResponse {
  collection: string;
  meta: CollectionMeta;
  schema: CollectionSchema;
}

export interface CreateCollectionMetaPayload {
  primaryKey?: string;
  pkType?: "auto-increment" | "uuid" | "string";
}

export interface CreateCollectionSchemaPayload {
  status?: boolean;
  sort?: boolean;
  dateCreated?: boolean;
  userCreated?: boolean;
  dateUpdated?: boolean;
  userUpdated?: boolean;
}

export interface CreateCollectionPayload {
  collection: string;
  meta?: CreateCollectionMetaPayload;
  schema?: CreateCollectionSchemaPayload;
}

// ── Fields ──────────────────────────────────────────────────────────────────

export interface FieldMeta {
  id: number;
  collectionId: number;
  name: string;
  label: string;
  required: boolean;
  sortOrder: number;
  hidden: boolean;
  readonly: boolean;
  searchable: boolean;
  width: string;
  note: string | null;
  interface: string | null;
  special: string | null;
  options: Record<string, unknown> | null;
  isSystem: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface FieldSchema {
  dbType: string;
  defaultValue: string | null;
  maxLength: number | null;
  isUnique: boolean;
  isIndexed: boolean;
  isNullable: boolean;
}

export interface FieldResponse {
  collection: string;
  field: string;
  type: string;
  meta: FieldMeta;
  schema: FieldSchema;
}

export interface ReorderFieldDto {
  id: number;
  sortOrder: number;
}

export interface FieldMetaPayload {
  interface?: string;
  width?: string;
  required?: boolean;
  readonly?: boolean;
  hidden?: boolean;
  searchable?: boolean;
  note?: string;
  options?: Record<string, unknown>;
}

export interface FieldSchemaPayload {
  name?: string;
  table?: string;
  dataType?: string;
  defaultValue?: string;
  maxLength?: number;
  isNullable?: boolean;
  isUnique?: boolean;
  isIndexed?: boolean;
}

export interface RelationDto {
  type: string;
  relatedCollection: string;
  foreignKey?: string;
  junctionCollection?: string;
  junctionField?: string;
  relatedJunctionField?: string;
  onDeselect?: string;
  onDelete?: string;
  onDeleteRelated?: string;
}

export interface CreateFieldPayload {
  field: string;
  type: string;
  meta?: FieldMetaPayload;
  schema?: FieldSchemaPayload;
  relation?: RelationDto;
}

export interface UpdateFieldPayload {
  field?: string;
  type?: string;
  label?: string;
  meta?: FieldMetaPayload;
  schema?: FieldSchemaPayload;
}

// ── Relations ───────────────────────────────────────────────────────────────

export interface RelationMeta {
  id: number;
  manyCollection: string;
  manyField: string;
  oneCollection: string;
  oneField: string | null;
  oneDeselectAction: string | null;
  junctionField: string | null;
}

export interface RelationSchema {
  constraintName: string | null;
  table: string | null;
  column: string | null;
  foreignKeySchema: string | null;
  foreignKeyTable: string | null;
  foreignKeyColumn: string | null;
  onUpdate: string | null;
  onDelete: string | null;
  junctionCollection: string | null;
  junctionField: string | null;
  relatedJunctionField: string | null;
}

export interface RelationResponse {
  collection: string;
  field: string;
  relatedCollection: string;
  meta: RelationMeta;
  schema: RelationSchema;
}

// ── Folders ─────────────────────────────────────────────────────────────────

export interface FolderMeta {
  id: string;
  name: string;
  parentId: string | null;
  sortOrder: number;
  createdAt: string;
  children: FolderMeta[];
}

// ── Files ───────────────────────────────────────────────────────────────────

export interface FileInfo {
  id: string;
  filename_disk: string;
  filename_download: string;
  type: string;
  filesize: number;
  width: number | null;
  height: number | null;
  url: string;
}

// ── Users ───────────────────────────────────────────────────────────────────

export interface User {
  id: string;
  name: string;
  email: string;
  avatar: string | null;
  isActive: boolean;
  emailVerified: boolean;
  roles: string[];
  createdAt: string;
}

export interface UpdateUserPayload {
  name?: string;
  avatar?: string;
}

// ── Auth ────────────────────────────────────────────────────────────────────

export interface LoginPayload {
  email: string;
  password: string;
}

// ── Help ────────────────────────────────────────────────────────────────────

export interface FieldType {
  id: number;
  value: string;
  label: string;
  dbType: string;
  formComponent: string;
  inputType: string;
}

// ── Items ───────────────────────────────────────────────────────────────────

// Filter wire contract — mirrors the backend in `docs/archive/filters-api.md`:
// operators are sent as nested JSON through `?filter=<json>`; `_and`/`_or` take
// arrays, and relational paths wrap a leaf in `_some` / `_none`, with `_count`
// for cardinality.

export type FilterOperator =
  | "_eq"
  | "_neq"
  | "_lt"
  | "_lte"
  | "_gt"
  | "_gte"
  | "_in"
  | "_nin"
  | "_null"
  | "_nnull"
  | "_contains"
  | "_ncontains"
  | "_starts_with"
  | "_ends_with"
  | "_between"
  | "_empty"
  | "_nempty";

export type FilterLogic = "and" | "or";

export interface Item {
  id: number;
  [key: string]: unknown;
}

export interface PaginatedResult<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  hasNext: boolean;
  hasPrev: boolean;
}
