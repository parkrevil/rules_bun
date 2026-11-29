import db from "./my.db" with { type: "sqlite", embed: "true" };

console.log(JSON.stringify(db.query("SELECT v FROM t").all()));
