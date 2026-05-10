import { describe, it, expect } from "vitest";
import { chunkNote } from "../../src/semantic/chunker";

describe("chunkNote", () => {
  it("splits a note on h2 headings", () => {
    const content = `# Title

Intro paragraph.

## Section A

Content of A.

## Section B

Content of B.
`;
    const chunks = chunkNote("Engineering/test.md", "Title", content);
    expect(chunks).toHaveLength(2);
    expect(chunks[0].sectionTitle).toBe("Section A");
    expect(chunks[1].sectionTitle).toBe("Section B");
    expect(chunks[0].chunkIndex).toBe(0);
    expect(chunks[1].chunkIndex).toBe(1);
  });

  it("prefixes each chunk's content with note title and section title", () => {
    const content = `# Title\n\n## Section A\n\nBody.\n`;
    const chunks = chunkNote("Engineering/test.md", "Title", content);
    expect(chunks[0].content.startsWith("Title — Section A\n")).toBe(true);
    expect(chunks[0].content.includes("Body.")).toBe(true);
  });

  it("falls back to a single whole-note chunk if no h2 is present", () => {
    const content = `Just a flat note. No headings here.`;
    const chunks = chunkNote("Daily/2026-05-10.md", "2026-05-10", content);
    expect(chunks).toHaveLength(1);
    expect(chunks[0].sectionTitle).toBe("");
    expect(chunks[0].chunkIndex).toBe(0);
  });

  it("strips the YAML frontmatter before chunking", () => {
    const content = `---
tags: [test]
---
# Title

## Section A

Body.
`;
    const chunks = chunkNote("test.md", "Title", content);
    expect(chunks[0].content).not.toContain("tags:");
    expect(chunks[0].content).not.toContain("---");
  });

  it("preserves code blocks as-is inside their parent chunk", () => {
    const content = `# Title

## Code

\`\`\`python
def f(): return 1
\`\`\`
`;
    const chunks = chunkNote("test.md", "Title", content);
    expect(chunks[0].content).toContain("def f(): return 1");
  });

  it("computes a stable MD5 hash of the chunk content", () => {
    const content = `# T\n\n## A\n\nBody.\n`;
    const a = chunkNote("p.md", "T", content);
    const b = chunkNote("p.md", "T", content);
    expect(a[0].contentHash).toBe(b[0].contentHash);
    expect(a[0].contentHash).toMatch(/^[a-f0-9]{32}$/);
  });
});
