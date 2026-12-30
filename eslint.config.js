import js from "@eslint/js";
import tseslint from "typescript-eslint";
export default tseslint.config(
  {ignores:["**/public/**","upstream/**","dist/**",".local/**",".npm-cache/**","node_modules/**","scripts/*.mjs","eslint.config.js"]},
  {files:["**/*.ts","**/*.tsx"],extends:[js.configs.recommended,...tseslint.configs.recommended],rules:{"@typescript-eslint/no-unused-vars":["error",{"argsIgnorePattern":"^_"}]}}
);
