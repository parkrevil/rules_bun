import db from "./my.db" with { type: "sqlite" };

console.log(JSON.stringify(db.query("SELECT v FROM t").all()));
