// Mapped to the sqlite loader with --loader and no import attribute: Bun writes the
// source's absolute path into the bundle (research E41).
import db from "./my.xsqlite";

console.log(db);
