import { describe, expect, it } from "vitest";

import { calloutAt, canHold, findUnmarked, isHeldLineAt, keyLineAt, toggleCallout, toggleHeldLine, toggleKeyLine } from "./manuscriptMarks";
import type { MarkdownEdit } from "./markdownEditing";

const at = (source: string, words: string) => source.indexOf(words);
const span = (source: string, words: string): [number, number] => [at(source, words), at(source, words) + words.length];
const selected = (edit: MarkdownEdit) => edit.value.slice(edit.selectionStart, edit.selectionEnd);
const words = (value: string) => value.replace(/[=>*]/g, "").split(/\s+/).filter(Boolean).join(" ");

const TEXT = "First paragraph here.\n\nIt starts with fear. That fear triggers impulse. Then rage.\n\nLast one.";

describe("the author's marks", () => {
  it("takes the sentence at the cursor", () => {
    for (const [cursor, sentence] of [["It starts", "It starts with fear."], ["triggers", "That fear triggers impulse."], ["rage", "Then rage."], ["Last", "Last one."]]) {
      const marked = toggleKeyLine(TEXT, at(TEXT, cursor), at(TEXT, cursor));
      expect(selected(marked)).toBe(sentence);
      expect(marked.value.replaceAll("==", "")).toBe(TEXT);
    }
    expect(selected(toggleKeyLine(TEXT, TEXT.length, TEXT.length))).toBe("Last one.");
  });

  it("marks the selection, and takes the mark off again", () => {
    const marked = toggleKeyLine(TEXT, ...span(TEXT, "fear triggers impulse"));
    expect(marked.value).toContain("That ==fear triggers impulse==. Then");
    expect(selected(marked)).toBe("fear triggers impulse");
    expect(keyLineAt(marked.value, marked.selectionStart, marked.selectionEnd)).not.toBeNull();
    expect(toggleKeyLine(marked.value, marked.selectionStart, marked.selectionEnd).value).toBe(TEXT);
  });

  it("marks the sentence at the cursor when nothing is selected", () => {
    const cursor = at(TEXT, "triggers");
    expect(toggleKeyLine(TEXT, cursor, cursor).value).toContain("==That fear triggers impulse.== Then rage.");
  });

  it("leaves the spaces outside the mark and joins marks it touches", () => {
    const [from, to] = span(TEXT, " triggers impulse. ");
    const once = toggleKeyLine(TEXT, from, to);
    expect(once.value).toContain("fear ==triggers impulse.== Then");
    const wider = toggleKeyLine(once.value, at(once.value, "That fear"), at(once.value, "Then rage"));
    expect(wider.value).toContain("==That fear triggers impulse.== Then");
  });

  it("marks each paragraph's part when a selection crosses a blank line", () => {
    expect(toggleKeyLine("One two.\n\nThree four.", 4, 15).value).toBe("One ==two.==\n\n==Three== four.");
  });

  it("does nothing on an empty page", () => {
    expect(toggleKeyLine("", 0, 0)).toEqual({ value: "", selectionStart: 0, selectionEnd: 0 });
    expect(toggleHeldLine("  \n", 1, 1).value).toBe("  \n");
  });

  it("gives a sentence its own paragraph, then returns it to prose", () => {
    const cursor = at(TEXT, "triggers");
    const held = toggleHeldLine(TEXT, cursor, cursor);
    expect(held.value).toBe("First paragraph here.\n\nIt starts with fear.\n\n==That fear triggers impulse.==\n\nThen rage.\n\nLast one.");
    expect(isHeldLineAt(held.value, held.selectionStart)).toBe(true);
    expect(words(held.value)).toBe(words(TEXT));
    expect(toggleHeldLine(held.value, held.selectionStart, held.selectionEnd).value).toContain("\n\nThat fear triggers impulse.\n\n");
  });

  it("holds an existing key line without doubling its mark", () => {
    const source = "Before. ==The line.== After.";
    expect(toggleHeldLine(source, at(source, "line"), at(source, "line")).value).toBe("Before.\n\n==The line.==\n\nAfter.");
  });

  it("sets the paragraph as a callout, changes its kind, and returns it to prose", () => {
    const cursor = at(TEXT, "triggers");
    const idea = toggleCallout(TEXT, cursor, cursor, "plain-language");
    expect(idea.value).toContain("\n\n> **In plain language**\n>\n> It starts with fear. That fear triggers impulse. Then rage.\n\nLast one.");
    expect(calloutAt(idea.value, idea.selectionStart)?.form).toBe("plain-language");
    const asked = toggleCallout(idea.value, idea.selectionStart, idea.selectionStart, "ask-yourself");
    expect(asked.value).toContain("> **Ask yourself**\n>\n> It starts with fear.");
    expect(asked.value).not.toContain("In plain language");
    expect(toggleCallout(asked.value, asked.selectionStart, asked.selectionStart, "ask-yourself").value).toBe(TEXT);
  });

  it("turns a plain quotation into a callout and keeps its paragraphs", () => {
    const source = "> One.\n>\n> Two.";
    expect(toggleCallout(source, 3, 3, "said-and-done").value).toBe("> **Said and done**\n>\n> **Said:** One.\n>\n> **Done:** Two.");
  });

  it("names both sides of Said and done, and gives the words back without the names", () => {
    const pair = toggleCallout("They promise.\n\nNext.", 3, 3, "said-and-done");
    expect(pair.value).toBe("> **Said and done**\n>\n> **Said:** They promise.\n>\n> **Done:** \n\nNext.");
    expect(pair.value.slice(0, pair.selectionStart)).toMatch(/\*\*Done:\*\* $/);
    const blank = toggleCallout("", 0, 0, "said-and-done");
    expect(blank.value.slice(0, blank.selectionStart)).toMatch(/\*\*Said:\*\* $/);
    const source = "> **Said and done**\n>\n> **Said:** One.\n>\n> **Done:** Two.";
    expect(toggleCallout(source, 5, 5, "said-and-done").value).toBe("One.\n\nTwo.");
  });

  it("sets someone else's words as a quotation and back", () => {
    const quotation = toggleCallout("They said it.\n\nNext.", 3, 3, "quotation");
    expect(quotation.value).toBe("> They said it.\n\nNext.");
    expect(toggleCallout(quotation.value, 3, 3, "quotation").value).toBe("They said it.\n\nNext.");
  });

  it("holds a line he had set as a quotation", () => {
    expect(toggleHeldLine("Before.\n\n> You learn it early.\n\nAfter.", 14, 14).value).toBe("Before.\n\n==You learn it early.==\n\nAfter.");
  });

  it("keeps a claim's level outside the mark", () => {
    expect(toggleKeyLine("**Hypothesis:** Awareness grows here.", 20, 20).value).toBe("**Hypothesis:** ==Awareness grows here.==");
  });

  it("leaves headings alone, because their words are addresses", () => {
    expect(toggleKeyLine("## One Doorway\n\nText.", 5, 5).value).toBe("## One Doorway\n\nText.");
    expect(toggleHeldLine("## One Doorway\n\nText.", 5, 5).value).toBe("## One Doorway\n\nText.");
  });

  it("finds a claimed passage after part of it was marked", () => {
    const source = "Start. The ==fear triggers== impulse. End.";
    const found = findUnmarked(source, "The fear triggers impulse.")!;
    expect(source.slice(found.from, found.to)).toBe("The ==fear triggers== impulse.");
    expect(findUnmarked(source, "not here")).toBeNull();
  });

  /** The mark goes where the cursor is, and the same act takes it off again. */
  const there = (source: string, cursor: string) => {
    const once = toggleKeyLine(source, at(source, cursor), at(source, cursor));
    expect(toggleKeyLine(once.value, once.selectionEnd, once.selectionEnd).value).toBe(source);
    return once.value;
  };

  it("marks the words of a list item, a quotation or a callout, never their markers", () => {
    expect(there("- One thing.\n- Two things.\n- Three things.", "Two")).toBe("- One thing.\n- ==Two things.==\n- Three things.");
    expect(there("> **Ask yourself**\n>\n> What would change this?", "would")).toBe("> **Ask yourself**\n>\n> ==What would change this?==");
    expect(there("> One here.\n> Two here.", "Two")).toBe("> One here.\n> ==Two here.==");
  });

  it("marks each paragraph and list item a selection covers, leaves the headings, and undoes them together", () => {
    const source = "Text one.\n\n## Title here\n\n- One thing.\n- Two things.\n\n```\ncode\n```\n\nMore text.";
    const once = toggleKeyLine(source, 0, source.length);
    expect(once.value).toBe("==Text one.==\n\n## Title here\n\n- ==One thing.==\n- ==Two things.==\n\n```\ncode\n```\n\n==More text.==");
    expect(once.keepSelection).toBe(true);
    expect(toggleKeyLine(once.value, once.selectionStart, once.selectionEnd).value).toBe(source);
  });

  it("never cuts italics, a link or a wrapped sentence in two", () => {
    expect(there("*I came. I saw.* He left.", "came")).toBe("==*I came. I saw.*== He left.");
    expect(there("A long sentence that is wrapped\nonto the next line. Then another.", "long")).toBe("==A long sentence that is wrapped\nonto the next line.== Then another.");
    const linked = "Read [the first act](https://x.org/a) now.";
    expect(toggleKeyLine(linked, ...span(linked, "Read [the first")).value).toBe("==Read [the first act](https://x.org/a)== now.");
    expect(toggleKeyLine(linked, ...span(linked, "first")).value).toBe("Read [the ==first== act](https://x.org/a) now.");
    expect(toggleHeldLine(linked, ...span(linked, "first")).value).toBe("Read\n\n==[the first act](https://x.org/a)==\n\nnow.");
  });

  it("marks inside bold, and around code, so that the page and the Studio agree", () => {
    const bold = "This is **very important** to us.";
    expect(toggleKeyLine(bold, ...span(bold, "important")).value).toBe("This is **very ==important==** to us.");
    const code = "Then use `git push` first.";
    const once = toggleKeyLine(code, ...span(code, "use `git push`"));
    expect(once.value).toBe("Then ==use `git push`== first.");
    expect(toggleKeyLine(once.value, once.selectionEnd, once.selectionEnd).value).toBe(code);
  });

  it("leaves code, formulas, tables and rules as they are", () => {
    for (const [source, cursor] of [["```js\nconst a = 1;\n```", "const"], ["```js\nconst a = 1;\n```", "```"], ["$$\nx = y\n$$", "x ="], ["| A |\n| - |\n| x |", "x"], ["One.\n\n---\n\nTwo.", "---"]]) {
      expect(toggleKeyLine(source, at(source, cursor), at(source, cursor)).value).toBe(source);
      expect(toggleHeldLine(source, at(source, cursor), at(source, cursor)).value).toBe(source);
    }
  });

  it("holds each selected paragraph on its own and leaves the heading between them", () => {
    const source = "Text one.\n\n## Title here\n\nMore text.";
    const once = toggleHeldLine(source, 0, source.length);
    expect(once.value).toBe("==Text one.==\n\n## Title here\n\n==More text.==");
    expect(toggleHeldLine(once.value, once.selectionStart, once.selectionEnd).value).toBe(source);
    expect(toggleHeldLine("> One said.\n>\n> Two said.", 4, 4).value).toBe("==One said.==\n\n==Two said.==");
  });

  it("keeps a list whole: an item cannot stand alone", () => {
    const list = "Intro.\n\n- One thing.\n- Two things.";
    expect(toggleHeldLine(list, at(list, "One"), at(list, "One")).value).toBe(list);
    expect(canHold(list, at(list, "One"), at(list, "One"))).toBe(false);
    expect(canHold(list, 0, 0)).toBe(true);
    const asked = "> **Ask yourself**\n>\n> What now?";
    expect(canHold(asked, at(asked, "What"), at(asked, "What"))).toBe(false);
  });

  it("keeps a claim's level with every line made from it", () => {
    const one = "**Hypothesis:** Awareness grows here.";
    const held = toggleHeldLine(one, 20, 20);
    expect(held.value).toBe("==**Hypothesis:** Awareness grows here.==");
    expect(toggleHeldLine(held.value, held.selectionEnd, held.selectionEnd).value).toBe(one);
    const two = "**Speculation:** T × E made this. It is not known. More.";
    expect(toggleHeldLine(two, at(two, "not"), at(two, "not")).value).toBe("**Speculation:** T × E made this.\n\n==**Speculation:** It is not known.==\n\n**Speculation:** More.");
  });

  it("keeps a line that begins with a year a line", () => {
    const source = "Before. 1984. The year it began. After.";
    const held = toggleHeldLine(source, ...span(source, "1984. The year it began."));
    expect(toggleHeldLine(held.value, held.selectionEnd, held.selectionEnd).value).toBe("Before.\n\n1984\\. The year it began.\n\nAfter.");
  });

  it("sets whole blocks as a callout, and starts an empty one on a blank line", () => {
    const list = "Intro.\n\n- One.\n\n- Two.\n\nEnd.";
    expect(toggleCallout(list, at(list, "Two"), at(list, "Two"), "plain-language").value).toBe("Intro.\n\n> **In plain language**\n>\n> - One.\n>\n> - Two.\n\nEnd.");
    const blank = toggleCallout("One para.\n\nTwo para.", 10, 10, "ask-yourself");
    expect(blank.value).toBe("One para.\n\n> **Ask yourself**\n>\n> \n\nTwo para.");
    expect(blank.value.slice(0, blank.selectionStart)).toMatch(/>\n> $/);
    expect(toggleCallout("Text.\n\n## Title\n\nMore.", 0, 20, "ask-yourself").value).toBe("Text.\n\n## Title\n\nMore.");
  });

  it("never takes a quotation's own bold words for a label", () => {
    const source = "> **In plain language, the state lies.** They know it.";
    expect(calloutAt(source, 5)?.form).toBeUndefined();
    expect(toggleCallout(source, 5, 5, "ask-yourself").value).toBe("> **Ask yourself**\n>\n> **In plain language, the state lies.** They know it.");
    expect(toggleCallout(source, 5, 5, "quotation").value).toBe("**In plain language, the state lies.** They know it.");
  });

  it("makes no mark the page could not read back", () => {
    const reference = "Sources.\n\n[https://example.org/a/)\n\nAfter.";
    for (const toggle of [toggleKeyLine, toggleHeldLine]) {
      expect(toggle(reference, at(reference, "example"), at(reference, "example")).value).toBe(reference);
    }
    const address = "Read (https://example.org/a) twice. Then stop.";
    expect(toggleKeyLine(address, 2, 2).value).toBe("==Read (https://example.org/a) twice.== Then stop.");
  });

  it("puts Said and done only around plain paragraphs", () => {
    for (const source of ["They promise.\n\n> A quotation.\n\nEnd.", "They promise.\n\n- One.\n- Two.", "```\ncode\n```"]) {
      expect(toggleCallout(source, 0, source.length, "said-and-done").value).toBe(source);
      expect(toggleCallout(source, 0, source.length, "plain-language").value).not.toBe(source);
    }
  });
});
