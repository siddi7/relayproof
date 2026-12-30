import {defineConfig} from "@playwright/test";
export default defineConfig({
  testDir:"tests",testMatch:"**/*.spec.ts",timeout:45000,workers:1,
  use:{baseURL:"http://127.0.0.1:4173",headless:true,launchOptions:{executablePath:process.env.CHROME_PATH||undefined,args:["--no-sandbox"]},trace:"retain-on-failure"},
  reporter:"list"
});
