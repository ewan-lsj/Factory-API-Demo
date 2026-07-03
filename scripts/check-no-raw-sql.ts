import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const routesDir = join(process.cwd(), "src/routes");
const sqlPattern =
  /(`|['"])\s*(SELECT|INSERT|UPDATE|DELETE)\b|\b(SELECT|INSERT|UPDATE|DELETE)\s+[a-z_]+/i;

const files = readdirSync(routesDir).filter((file) => file.endsWith(".ts"));
const violations: string[] = [];

for (const file of files) {
  const lines = readFileSync(join(routesDir, file), "utf8").split("\n");
  const hasViolation = lines.some((line) => {
    const trimmed = line.trim();
    if (trimmed.startsWith("import ") || trimmed.startsWith("export ")) {
      return false;
    }
    return sqlPattern.test(line);
  });

  if (hasViolation) {
    violations.push(file);
  }
}

if (violations.length > 0) {
  console.error("Raw SQL detected in route handlers:");
  for (const file of violations) {
    console.error(`  - src/routes/${file}`);
  }
  process.exit(1);
}

console.log("No raw SQL detected in route handlers.");
