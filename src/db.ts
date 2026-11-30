import Dexie, { type EntityTable } from "dexie";
import type { Entry } from "./records";

const db = new Dexie("yifen-workbook") as Dexie & {
  entries: EntityTable<Entry, "id">;
};
db.version(1).stores({ entries: "id, date, kind" });
export default db;
