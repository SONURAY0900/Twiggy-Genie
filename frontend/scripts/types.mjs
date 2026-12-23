import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import openapiTS, { astToString } from "openapi-typescript";
const python =
  process.platform === "win32"
    ? ".venv/Scripts/python.exe"
    : ".venv/bin/python";
const schema = execFileSync(
  python,
  [
    "-c",
    "from app.main import app; import json; print(json.dumps(app.openapi()))",
  ],
  { cwd: new URL("../../backend/", import.meta.url), encoding: "utf8" },
);
const types = await openapiTS(JSON.parse(schema));
writeFileSync(
  new URL("../src/api/types.ts", import.meta.url),
  "// Generated from FastAPI by npm run types.\n" + astToString(types),
);
