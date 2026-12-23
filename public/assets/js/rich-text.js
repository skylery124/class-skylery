import katex from "../vendor/katex/katex.mjs";

const TOKEN_NUMBER = /^\d+$/;

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function isEscaped(text, index) {
  let slashes = 0;
  for (let cursor = index - 1; cursor >= 0 && text[cursor] === "\\"; cursor -= 1) {
    slashes += 1;
  }
  return slashes % 2 === 1;
}

function chooseTokenDelimiters(source) {
  let open = "\uE000";
  let close = "\uE001";
  while (source.includes(open) || source.includes(close)) {
    open += "\uE000";
    close += "\uE001";
  }
  return { open, close };
}

function createTokenStore(source) {
  const { open, close } = chooseTokenDelimiters(source);
  const tokens = [];
  const tokenPattern = new RegExp(`${escapeRegExp(open)}(\\d+)${escapeRegExp(close)}`, "g");

  return {
    open,
    close,
    tokens,
    add(html, kind) {
      const index = tokens.length;
      tokens.push({ html, kind });
      return `${open}${index}${close}`;
    },
    sole(line) {
      const match = tokenPattern.exec(line.trim());
      tokenPattern.lastIndex = 0;
      if (!match || match[0] !== line.trim()) return null;
      const index = Number(match[1]);
      return TOKEN_NUMBER.test(match[1]) ? tokens[index] || null : null;
    },
    restore(html) {
      return html.replace(tokenPattern, (match, rawIndex) => {
        const index = Number(rawIndex);
        return tokens[index]?.html ?? "";
      });
    },
  };
}

function findDelimiterEnd(source, start, closeDelimiter) {
  let cursor = start;
  while (cursor < source.length) {
    const found = source.indexOf(closeDelimiter, cursor);
    if (found === -1) return -1;
    if (!isEscaped(source, found)) return found + closeDelimiter.length;
    cursor = found + 1;
  }
  return -1;
}

function findBackslashDelimiterEnd(source, start, closeDelimiter) {
  let cursor = start;
  while (cursor < source.length) {
    const found = source.indexOf(closeDelimiter, cursor);
    if (found === -1) return -1;
    if (!isEscaped(source, found)) return found + closeDelimiter.length;
    cursor = found + closeDelimiter.length;
  }
  return -1;
}

function findInlineDollarEnd(source, start) {
  let cursor = start;
  let crossedDollar = false;
  while (cursor < source.length) {
    const found = source.indexOf("$", cursor);
    if (found === -1) return -1;
    if (isEscaped(source, found)) {
      cursor = found + 1;
      continue;
    }
    if (
      source[found + 1] !== "$" &&
      !/\s/.test(source[found - 1] || "") &&
      !/\d/.test(source[found + 1] || "")
    ) {
      return crossedDollar ? -1 : found + 1;
    }
    crossedDollar = true;
    cursor = found + 1;
  }
  return -1;
}

function renderMath(tex, displayMode) {
  const source = tex.trim();
  if (!source) return "";
  try {
    const rendered = katex.renderToString(source, {
      displayMode,
      throwOnError: true,
      strict: "ignore",
      trust: false,
      output: "htmlAndMathml",
    });
    if (displayMode) {
      return `<span class="rich-math-display" role="math" aria-label="${escapeHtml(source)}">${rendered}</span>`;
    }
    return `<span class="rich-math-inline" role="math" aria-label="${escapeHtml(source)}">${rendered}</span>`;
  } catch (_error) {
    return `<code class="rich-math-fallback" title="公式源码">${escapeHtml(source)}</code>`;
  }
}

function lineAt(source, start) {
  const end = source.indexOf("\n", start);
  if (end === -1) return { line: source.slice(start), next: source.length };
  return { line: source.slice(start, end).replace(/\r$/, ""), next: end + 1 };
}

function closingFenceLine(line, marker) {
  const trimmed = line.trim();
  return trimmed.length >= marker.length && [...trimmed].every((char) => char === marker[0]);
}

function tryCodeFence(source, start, tokens) {
  const opening = lineAt(source, start);
  const match = opening.line.match(/^ {0,3}(`{3,}|~{3,})[ \t]*([^\r\n]*)$/);
  if (!match) return null;
  const marker = match[1];
  if (marker[0] === "`" && match[2].includes("`")) return null;

  let cursor = opening.next;
  let contentStart = cursor;
  while (cursor < source.length) {
    const current = lineAt(source, cursor);
    if (closingFenceLine(current.line, marker)) {
      const content = source
        .slice(contentStart, cursor)
        .replace(/\r?\n$/, "");
      const language = match[2].trim().split(/\s+/)[0];
      const languageClass = language ? ` data-language="${escapeHtml(language)}"` : "";
      const languageLabel = language
        ? `<span class="rich-code-language">${escapeHtml(language)}</span>`
        : "";
      const html = `<div class="rich-code-block"${languageClass}>${languageLabel}<pre><code>${escapeHtml(content)}</code></pre></div>`;
      return {
        end: current.next,
        token: tokens.add(html, "block"),
      };
    }
    cursor = current.next;
  }
  return null;
}

function tryInlineCode(source, start, tokens) {
  let runEnd = start;
  while (source[runEnd] === "`") runEnd += 1;
  const marker = source.slice(start, runEnd);
  let cursor = runEnd;
  while (cursor < source.length) {
    const found = source.indexOf(marker, cursor);
    if (found === -1) return null;
    if (source[found - 1] !== "`" && source[found + marker.length] !== "`") {
      const value = source.slice(runEnd, found).replace(/\s*\n\s*/g, " ");
      return {
        end: found + marker.length,
        token: tokens.add(`<code class="rich-code-inline">${escapeHtml(value)}</code>`, "inline"),
      };
    }
    cursor = found + 1;
  }
  return null;
}

function tryMath(source, start, tokens) {
  if (isEscaped(source, start)) return null;

  if (source.startsWith("$$", start)) {
    const end = findDelimiterEnd(source, start + 2, "$$");
    if (end === -1) return null;
    const tex = source.slice(start + 2, end - 2);
    return {
      end,
      token: tokens.add(renderMath(tex, true), "display"),
    };
  }

  if (source.startsWith("\\[", start) || source.startsWith("\\(", start)) {
    const displayMode = source[start + 1] === "[";
    const closing = displayMode ? "\\]" : "\\)";
    const end = findBackslashDelimiterEnd(source, start + 2, closing);
    if (end === -1) return null;
    const tex = source.slice(start + 2, end - 2);
    return {
      end,
      token: tokens.add(renderMath(tex, displayMode), displayMode ? "display" : "inline"),
    };
  }

  if (
    source[start] === "$" &&
    source[start + 1] !== "$" &&
    !/\s/.test(source[start + 1] || "")
  ) {
    const end = findInlineDollarEnd(source, start + 1);
    if (end === -1) return null;
    const tex = source.slice(start + 1, end - 1);
    return {
      end,
      token: tokens.add(renderMath(tex, false), "inline"),
    };
  }

  return null;
}

function protectRichSegments(source, tokens) {
  let output = "";
  let cursor = 0;
  while (cursor < source.length) {
    const atLineStart = cursor === 0 || source[cursor - 1] === "\n";
    if (atLineStart) {
      const fence = tryCodeFence(source, cursor, tokens);
      if (fence) {
        output += fence.token;
        cursor = fence.end;
        continue;
      }
    }

    if (source[cursor] === "`") {
      const code = tryInlineCode(source, cursor, tokens);
      if (code) {
        output += code.token;
        cursor = code.end;
        continue;
      }
    }

    if (source[cursor] === "$" || source[cursor] === "\\") {
      const math = tryMath(source, cursor, tokens);
      if (math) {
        output += math.token;
        cursor = math.end;
        continue;
      }
    }

    output += source[cursor];
    cursor += 1;
  }
  return output;
}

function safeHref(encodedHref) {
  const decoded = encodedHref
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
  if (/^(https?:\/\/|mailto:|#|\/(?!\/))/i.test(decoded)) return encodedHref;
  return "";
}

function localToken(html, existingHtml, store) {
  let marker = "\uE002";
  while (existingHtml.includes(marker)) marker += "\uE002";
  store.markers.push(marker);
  const token = `${marker}${store.items.length}${marker}`;
  store.items.push(html);
  return token;
}

function restoreLocalTokens(html, store) {
  let output = html;
  for (let index = 0; index < store.items.length; index += 1) {
    const marker = store.markers[index];
    output = output.split(`${marker}${index}${marker}`).join(store.items[index]);
  }
  return output;
}

function renderInline(raw, tokens) {
  let html = escapeHtml(raw);
  const local = { items: [], markers: [] };

  html = html.replace(/\[([^\]\n]+)\]\(([^)\s]+)\)/g, (match, label, href) => {
    const safe = safeHref(href);
    if (!safe) return label;
    return localToken(
      `<a href="${safe}" target="_blank" rel="noopener noreferrer">${label}</a>`,
      html,
      local,
    );
  });
  html = html.replace(/&lt;(https?:\/\/[^\s&<>]+)&gt;/g, (_match, href) => {
    const safe = safeHref(href);
    const visible = escapeHtml(
      href.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'"),
    );
    return localToken(
      `<a href="${safe}" target="_blank" rel="noopener noreferrer">${visible}</a>`,
      html,
      local,
    );
  });

  html = html
    .replace(/\*\*\*([^*\n]+)\*\*\*/g, "<strong><em>$1</em></strong>")
    .replace(/\*\*([^*\n]+)\*\*/g, "<strong>$1</strong>")
    .replace(/(^|[\s(（[【])\*([^*\n]+)\*(?=$|[\s).,，。！？；:：\]）】])/g, "$1<em>$2</em>")
    .replace(/~~([^~\n]+)~~/g, "<del>$1</del>")
    .replace(/\n/g, "<br>");

  html = restoreLocalTokens(html, local);
  return tokens.restore(html);
}

function isRule(line) {
  return /^\s{0,3}([-*_])(?:\s*\1){2,}\s*$/.test(line);
}

function headingMatch(line) {
  return line.match(/^\s{0,3}(#{1,6})[ \t]+(.+?)[ \t]*#*\s*$/);
}

function listMatch(line) {
  return line.match(/^(\s{0,3})([-+*]|\d+[.)])[ \t]+(.+)$/);
}

function splitTableRow(line) {
  const trimmed = line.trim().replace(/^\|/, "").replace(/\|$/, "");
  const cells = [];
  let current = "";
  for (let cursor = 0; cursor < trimmed.length; cursor += 1) {
    if (trimmed[cursor] === "\\" && trimmed[cursor + 1] === "|") {
      current += "|";
      cursor += 1;
    } else if (trimmed[cursor] === "|") {
      cells.push(current.trim());
      current = "";
    } else {
      current += trimmed[cursor];
    }
  }
  cells.push(current.trim());
  return cells;
}

function tableSeparator(line) {
  if (!line.includes("-")) return null;
  const cells = splitTableRow(line);
  const alignments = [];
  for (const cell of cells) {
    const match = cell.match(/^(:)?-{3,}(:)?$/);
    if (!match) return null;
    alignments.push(match[1] && match[2] ? "center" : match[2] ? "right" : match[1] ? "left" : "");
  }
  return alignments;
}

function isTableStart(lines, index) {
  return (
    typeof lines[index] === "string" &&
    lines[index].includes("|") &&
    typeof lines[index + 1] === "string" &&
    tableSeparator(lines[index + 1]) !== null
  );
}

function startsBlock(lines, index) {
  const line = lines[index] ?? "";
  if (!line.trim()) return true;
  if (headingMatch(line) || isRule(line) || listMatch(line)) return true;
  if (/^\s{0,3}>/.test(line)) return true;
  return isTableStart(lines, index);
}

function renderTable(lines, start, tokens) {
  const headers = splitTableRow(lines[start]);
  const alignments = tableSeparator(lines[start + 1]);
  let cursor = start + 2;
  const rows = [];
  while (cursor < lines.length && lines[cursor].trim() && lines[cursor].includes("|")) {
    rows.push(splitTableRow(lines[cursor]));
    cursor += 1;
  }

  const cell = (tag, content, index) => {
    const alignment = alignments[index];
    const className = alignment ? ` class="is-${alignment}"` : "";
    return `<${tag}${className}>${renderInline(content || "", tokens)}</${tag}>`;
  };
  const head = `<thead><tr>${headers.map((value, index) => cell("th", value, index)).join("")}</tr></thead>`;
  const body = rows.length
    ? `<tbody>${rows
        .map((row) => `<tr>${headers.map((_value, index) => cell("td", row[index] || "", index)).join("")}</tr>`)
        .join("")}</tbody>`
    : "";
  return {
    end: cursor,
    html: `<div class="rich-table-scroll"><table>${head}${body}</table></div>`,
  };
}

function dedentContinuation(lines) {
  const indents = lines
    .filter((line) => line.trim())
    .map((line) => line.match(/^\s*/)?.[0].replace(/\t/g, "  ").length || 0);
  const amount = indents.length ? Math.min(...indents) : 0;
  return lines.map((line) =>
    line
      .replace(/\t/g, "  ")
      .slice(amount)
      .replace(/\s+$/, ""),
  );
}

function renderList(lines, start, tokens) {
  const first = listMatch(lines[start]);
  const ordered = /\d/.test(first[2]);
  const baseIndent = first[1].length;
  const tag = ordered ? "ol" : "ul";
  const items = [];
  let cursor = start;

  while (cursor < lines.length) {
    const match = listMatch(lines[cursor]);
    if (!match || match[1].length !== baseIndent || /\d/.test(match[2]) !== ordered) break;

    const parts = [match[3]];
    cursor += 1;
    while (cursor < lines.length) {
      if (!lines[cursor].trim()) {
        const lookahead = listMatch(lines[cursor + 1] || "");
        if (lookahead && lookahead[1].length === baseIndent) {
          cursor += 1;
          break;
        }
        if (cursor + 1 < lines.length && /^\s{2,}/.test(lines[cursor + 1])) {
          parts.push("");
          cursor += 1;
          continue;
        }
        break;
      }
      const nextMarker = listMatch(lines[cursor]);
      if (nextMarker && nextMarker[1].length === baseIndent) break;
      if (/^\s{2,}/.test(lines[cursor])) {
        parts.push(lines[cursor]);
        cursor += 1;
        continue;
      }
      break;
    }

    const [firstLine, ...continuation] = parts;
    const continuationHtml = continuation.length
      ? renderBlocks(dedentContinuation(continuation).join("\n"), tokens)
      : "";
    items.push(`<li>${renderInline(firstLine, tokens)}${continuationHtml}</li>`);

    if (cursor < lines.length && !lines[cursor].trim()) {
      const next = listMatch(lines[cursor + 1] || "");
      if (next && next[1].length === baseIndent && /\d/.test(next[2]) === ordered) {
        cursor += 1;
      } else {
        break;
      }
    }
  }

  return { end: cursor, html: `<${tag}>${items.join("")}</${tag}>` };
}

function renderBlocks(source, tokens) {
  const lines = source.split(/\r?\n/);
  const output = [];
  let cursor = 0;

  while (cursor < lines.length) {
    const line = lines[cursor] ?? "";
    if (!line.trim()) {
      cursor += 1;
      continue;
    }

    const soleToken = tokens.sole(line);
    if (soleToken && soleToken.kind !== "inline") {
      output.push(soleToken.html);
      cursor += 1;
      continue;
    }

    const heading = headingMatch(line);
    if (heading) {
      const level = heading[1].length;
      output.push(`<h${level}>${renderInline(heading[2], tokens)}</h${level}>`);
      cursor += 1;
      continue;
    }

    if (isRule(line)) {
      output.push('<hr class="rich-rule">');
      cursor += 1;
      continue;
    }

    if (/^\s{0,3}>/.test(line)) {
      const quoteLines = [];
      while (cursor < lines.length && /^\s{0,3}>/.test(lines[cursor])) {
        quoteLines.push(lines[cursor].replace(/^\s{0,3}>[ \t]?/, ""));
        cursor += 1;
      }
      output.push(`<blockquote class="rich-blockquote">${renderBlocks(quoteLines.join("\n"), tokens)}</blockquote>`);
      continue;
    }

    if (isTableStart(lines, cursor)) {
      const table = renderTable(lines, cursor, tokens);
      output.push(table.html);
      cursor = table.end;
      continue;
    }

    if (listMatch(line)) {
      const list = renderList(lines, cursor, tokens);
      output.push(list.html);
      cursor = list.end;
      continue;
    }

    const paragraph = [line];
    cursor += 1;
    while (cursor < lines.length && !startsBlock(lines, cursor)) {
      const token = tokens.sole(lines[cursor]);
      if (token && token.kind !== "inline") break;
      paragraph.push(lines[cursor]);
      cursor += 1;
    }
    output.push(`<p>${renderInline(paragraph.join("\n"), tokens)}</p>`);
  }

  return output.join("");
}

/**
 * Safely render assistant Markdown and LaTeX without external network access.
 *
 * Supported math delimiters: $...$, $$...$$, \(...\), and \[...\].
 * Raw HTML in the source is always escaped before Markdown is formatted.
 */
export function renderRichText(source) {
  const input = String(source ?? "").replace(/\r\n?/g, "\n");
  if (!input.trim()) return '<div class="rich-text"></div>';
  const tokens = createTokenStore(input);
  const protectedSource = protectRichSegments(input, tokens);
  return `<div class="rich-text">${renderBlocks(protectedSource, tokens)}</div>`;
}

/**
 * Convenience helper for the assistant chat bubble.
 */
export function renderAiAnswer(element, source) {
  const html = renderRichText(source);
  if (element) element.innerHTML = html;
  return html;
}
