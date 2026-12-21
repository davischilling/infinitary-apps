import { describe, expect, it } from "vitest";
import { leaveRunnerSession, withoutRunnerSession } from "./runnerSession";

const shell = {
  PATH: "/usr/bin:/bin",
  HOME: "/Users/someone",
  GEMINI_API_KEY: "gemini-key-in-the-shell",
  OPENAI_API_KEY: "openai-key-in-the-shell",
  OPENROUTER_API_KEY: "openrouter-key-in-the-shell",
  HF_TOKEN: "hugging-face-token-in-the-shell",
  COPILOT_GITHUB_TOKEN: "copilot-token-in-the-shell",
  GOOGLE_APPLICATION_CREDENTIALS: "/Users/someone/adc.json",
  GITHUB_TOKEN: "a-forge-token",
  INFINITARY_AXI_KEY: "an-app-tool-key",
};

const kept = {
  PATH: shell.PATH,
  HOME: shell.HOME,
  GITHUB_TOKEN: shell.GITHUB_TOKEN,
  INFINITARY_AXI_KEY: shell.INFINITARY_AXI_KEY,
};

describe("a test run started from a shell that holds model provider keys", () => {
  it("builds an app's environment with none of them", () => {
    expect(withoutRunnerSession(shell)).toEqual(kept);
  });

  it("drops them from the runner itself before any worker starts", () => {
    const env: NodeJS.ProcessEnv = { ...shell };
    leaveRunnerSession(env);
    expect(env).toEqual(kept);
  });
});
