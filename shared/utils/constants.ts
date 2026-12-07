export const CONSTRAINTS = {
  /** Maximum length of a note title */
  TITLE_MAX_LENGTH: 100,
  /** Maximum length of note content */
  CONTENT_MAX_LENGTH: 10_000,
  /** Maximum number of checklist items per note */
  CHECKLIST_MAX_ITEMS: 100,
  /** Maximum length of a single checklist item text */
  CHECKLIST_ITEM_MAX_LENGTH: 100,
  /** Maximum length of a label name */
  LABEL_MAX_LENGTH: 20,
  /** Maximum length of an attachment filename */
  FILENAME_MAX_LENGTH: 100,
  /** Maximum file upload size in bytes (100 MB) */
  FILE_MAX_SIZE: 100 * 1024 * 1024,
  /** Number of digits in a login code */
  OTP_LENGTH: 6,
  /** Number of notes per page */
  PAGINATION_LIMIT: 20,
} as const

export const NOTE_TYPES = ['text', 'checklist'] as const

/** The list a search runs against. */
export const SEARCH_CONTEXTS = ['notes', 'archive', 'trash'] as const

/** Error messages shown by both the client-side checks and the API. */
export const MESSAGES = {
  FILE_TOO_LARGE: `File is Too Large (Max. ${CONSTRAINTS.FILE_MAX_SIZE / (1024 * 1024)}MB)`,
  FILENAME_TOO_LONG: `Filename Must Be ${CONSTRAINTS.FILENAME_MAX_LENGTH} Characters or Less`,
} as const
