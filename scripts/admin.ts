import { createInterface } from "node:readline/promises";
import { loadEnvConfig } from "@next/env";
import { register, setAdmin } from "../src/server/accounts";

async function readPassword() {
  if (process.env.ADMIN_PASSWORD) return process.env.ADMIN_PASSWORD;
  if (!process.stdin.isTTY)
    throw new Error(
      "Use a terminal or set ADMIN_PASSWORD for this command only.",
    );

  const input = createInterface({ input: process.stdin, terminal: true });
  try {
    process.stdout.write("New admin password (hidden) ");
    const value = await input.question("");
    process.stdout.write("\nRepeat password ");
    const confirm = await input.question("");
    if (!value || value !== confirm)
      throw new Error("Passwords did not match.");
    return value;
  } finally {
    input.close();
    process.stdout.write("\n");
  }
}

async function main() {
  loadEnvConfig(process.cwd());
  const [action, email, name] = process.argv.slice(2);
  if (action === "create" && email && name) {
    const user = await register(
      { name, email, password: await readPassword() },
      true,
    );
    console.log(`Created administrator @${user.handle}.`);
  } else if ((action === "promote" || action === "demote") && email) {
    const user = setAdmin(email, action === "promote");
    console.log(
      `@${user.handle} is now ${user.admin ? "an administrator" : "a member"}. Sessions revoked.`,
    );
  } else {
    throw new Error(
      'Usage: npm run admin -- create email "Name" | promote email | demote email',
    );
  }
}

main().catch((error) => {
  console.error(
    error instanceof Error ? error.message : "Admin command failed.",
  );
  process.exitCode = 1;
});
