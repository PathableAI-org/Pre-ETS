export default {
  failFast: false,
  format: ["summary", ["html", "reports/acceptance.html"]],
  import: ["support/world.ts", "support/hooks.ts", "support/parameter-types.ts", "steps/*.ts"],
  paths: ["startup/**/*.feature"],
  strict: true
}
