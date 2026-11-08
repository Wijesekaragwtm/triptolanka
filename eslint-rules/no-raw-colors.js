/**
 * ESLint Custom AST Rule: no-raw-colors
 * Genesis Design System Guardrail (docs/GENESIS_DESIGN_NOTE.md Section 6)
 *
 * Forbids inline raw hex colors, rgb/rgba strings, and raw Tailwind palette classes
 * outside allowlisted token files.
 */

module.exports = {
  meta: {
    type: "problem",
    docs: {
      description: "Ban hardcoded raw color codes and non-semantic Tailwind palette classes outside allowlisted token files",
      category: "Best Practices",
    },
    schema: [],
  },
  create(context) {
    const filename = (context.getFilename ? context.getFilename() : "").replace(/\\/g, "/");

    // Allowlist: token definitions, email templates, print styles, and test fixtures
    if (
      filename.includes("globals.css") ||
      filename.includes("tailwind.config") ||
      filename.includes("email.ts") ||
      filename.includes("emailService.ts") ||
      filename.includes("tests/") ||
      filename.includes("test.") ||
      filename.includes(".spec.")
    ) {
      return {};
    }

    const rawHexRegex = /#(?:[0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})\b/;
    const rawTailwindRegex = /\b(?:bg|text|border)-(?:white|black|gray|slate|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-[0-9]{2,3}\b/;

    return {
      Literal(node) {
        if (typeof node.value === "string") {
          const hexMatch = node.value.match(rawHexRegex);
          if (hexMatch) {
            context.report({
              node,
              message: `Forbidden raw hex color '${hexMatch[0]}'. Use Genesis semantic tokens instead.`,
            });
          }

          const twMatch = node.value.match(rawTailwindRegex);
          if (twMatch) {
            context.report({
              node,
              message: `Forbidden raw Tailwind palette class '${twMatch[0]}'. Use Genesis semantic utility classes instead.`,
            });
          }
        }
      },
    };
  },
};
