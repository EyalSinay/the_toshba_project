/** What JSON can hold, for values whose fields are not known in advance. */
export type JsonValue = string | number | boolean | null | JsonValue[] | JsonObject;

export interface JsonObject {
  // JSON leaves out a field that is undefined.
  [key: string]: JsonValue | undefined;
}
