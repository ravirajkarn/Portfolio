export interface RawVaultNote {
  relativePath: string;
  raw: string;
}

export interface RawVaultAsset {
  relativePath: string;
  assetUrl: string;
  ext: string;
  content?: string;
}

export interface RawVaultInput {
  notes: readonly RawVaultNote[];
  assets: readonly RawVaultAsset[];
}

export interface NoteTocItem {
  depth: 2 | 3;
  id: string;
  text: string;
}

export interface NoteSummary {
  slug: string;
  href: string;
  sourcePath: string;
  title: string;
  description: string;
  folder: string;
  folderLabel: string;
  tags: string[];
  createdAt?: string;
  updatedAt?: string;
  lang: string;
  published: boolean;
  readingMinutes: number;
  outgoingSlugs: string[];
  backlinkSlugs: string[];
}

export interface NoteDocument extends NoteSummary {
  html: string;
  rawBody: string;
  toc: NoteTocItem[];
  outgoingNotes: NoteSummary[];
  backlinks: NoteSummary[];
  relatedNotes: NoteSummary[];
}

export interface NoteFolderGroup {
  folder: string;
  label: string;
  count: number;
  notes: NoteSummary[];
}

export interface NotesGraph {
  notes: NoteDocument[];
  bySlug: Map<string, NoteDocument>;
  folderGroups: NoteFolderGroup[];
  assets: RawVaultAsset[];
  totalConnections: number;
  entrySlug?: string;
}
