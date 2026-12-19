import { inLanguage } from "@shared/i18n/current";
import { isPseudoLanguage } from "@shared/i18n/languages";
import * as m from "@shared/i18n/messages.generated";
import { CATALOG_LANGUAGES } from "@shared/i18n/messages.generated";
import { PLATFORM_ATTRIBUTE } from "@shared/platform";
import { expect, test } from "vitest";
import { page } from "vitest/browser";
import { PROMPT_MIN_WIDTH } from "../../src/renderer/src/app/promptGeometry";
import { useShellStore } from "../../src/renderer/src/app/store";
import { fakeBridge } from "./bridge";
import { freshHome, subscribed } from "./freshHome";
import { messageBox } from "./prompt";
import { openSize, openWindow } from "./window";

/**
 * A narrow message box "shows the shorter form rather than cutting the hint
 * off mid-sentence" (docs/composer.md, "Growth and reflow"). The microphone
 * button takes a column of the same box, so the talking hint still has a form
 * that fits, with right Ctrl, the longest dictation key.
 */
test("at the narrowest box, every language's talking hint fits beside the microphone", async () => {
  document.documentElement.setAttribute(PLATFORM_ATTRIBUTE, "linux");
  await openSize();
  await openWindow(fakeBridge(subscribed(freshHome())));
  await expect.poll(() => messageBox() !== null).toBe(true);
  const space = Number.parseFloat(
    getComputedStyle(document.documentElement).getPropertyValue("--space-4"),
  );
  await page.viewport(PROMPT_MIN_WIDTH + 2 * space, 800);
  const dock = document.querySelector<HTMLElement>("[data-prompt-dock]");
  await expect.poll(() => dock?.getBoundingClientRect().width).toBe(PROMPT_MIN_WIDTH);
  useShellStore.setState({
    voiceSupported: true,
    dictation: { enabled: true, key: "ControlRight" },
  });
  await expect.poll(() => document.querySelector("[data-voice-mic]") !== null).toBe(true);

  const shown: { language: string; hint: string; width: number; room: number }[] = [];
  for (const language of CATALOG_LANGUAGES.filter((tag) => !isPseudoLanguage(tag))) {
    const forms = inLanguage(language, () => [
      m.shellPromptVoice({ key: "Ctrl" }),
      m.shellPromptVoiceShort({ key: "Ctrl" }),
      m.shellPromptVoiceShortest({ key: "Ctrl" }),
      m.shellPromptTypeOrTalk(),
    ]);
    useShellStore.setState({ language });
    await expect.poll(() => document.documentElement.lang).toBe(language);
    await expect.poll(() => forms.includes(hint())).toBe(true);
    shown.push({ language, hint: hint(), ...measured() });
  }
  // The words coming back after a click show beside the button too.
  useShellStore.setState({ transcribing: true });
  for (const language of CATALOG_LANGUAGES.filter((tag) => !isPseudoLanguage(tag))) {
    const forms = inLanguage(language, () => [
      m.shellPromptTranscribing(),
      m.shellPromptTranscribingShort(),
    ]);
    useShellStore.setState({ language });
    await expect.poll(() => document.documentElement.lang).toBe(language);
    await expect.poll(() => forms.includes(hint())).toBe(true);
    shown.push({ language, hint: hint(), ...measured() });
  }
  expect(shown.filter(({ width, room }) => width > room)).toEqual([]);

  // An empty box this wide is padded more than a typed one, so emptying it fits
  // the hint again, though neither its width nor its words' language changed.
  useShellStore.setState({ transcribing: false });
  await page.viewport(440 + 2 * space, 800);
  await expect
    .poll(() => document.querySelector("[data-prompt-dock]")?.getBoundingClientRect().width)
    .toBe(440);
  const emptied: typeof shown = [];
  for (const language of CATALOG_LANGUAGES.filter((tag) => !isPseudoLanguage(tag))) {
    useShellStore.setState({ inputText: "typed", language });
    await expect.poll(() => document.documentElement.lang).toBe(language);
    useShellStore.setState({ inputText: "" });
    await expect.poll(() => messageBox()?.value).toBe("");
    await new Promise((painted) => requestAnimationFrame(() => requestAnimationFrame(painted)));
    emptied.push({ language, hint: hint(), ...measured() });
  }
  expect(emptied.filter(({ width, room }) => width > room)).toEqual([]);
});

function hint(): string {
  return messageBox()?.placeholder ?? "";
}

/** The hint's width in the field's own font, beside the room its one line has inside the padding. */
function measured(): { width: number; room: number } {
  const field = messageBox();
  const context = document.createElement("canvas").getContext("2d");
  if (!field || !context) throw new Error("No message box or canvas to measure the hint with");
  const style = getComputedStyle(field);
  context.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
  return {
    width: context.measureText(field.placeholder).width,
    room:
      field.clientWidth -
      Number.parseFloat(style.paddingLeft) -
      Number.parseFloat(style.paddingRight),
  };
}
