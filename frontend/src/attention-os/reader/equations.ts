interface HastNode { type: string; properties?: Record<string, unknown>; children?: HastNode[] }

/** A long equation scrolls sideways on a phone, so a reader using the keyboard must be able to reach it. */
export function rehypeEquations() {
  const visit = (node: HastNode): void => {
    const names = node.properties?.className;
    if (Array.isArray(names) && names.includes("katex-display")) {
      node.properties = { ...node.properties, tabIndex: 0, role: "group", ariaLabel: "Equation" };
      return;
    }
    node.children?.forEach(visit);
  };
  return (tree: unknown) => visit(tree as HastNode);
}
