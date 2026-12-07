"use client";

import { Fragment, useState } from "react";
import { stripThinking } from "@/lib/strip-markdown";

const INLINE_RE =
  /(`[^`]+`|\[[^\]]+\]\((?:https?:\/\/[^\s)]+|mailto:[^\s)]+)\)|\*\*\*[^*]+?\*\*\*|\*\*[^\n]+?\*\*|__[^_\n]+?__|~~[^~\n]+?~~|\*(?!\s)[^*\n]+?(?<!\s)\*)/g;

function renderInline(str, keyPrefix = "in") {
  if (!str) return null;
  const parts = str.split(INLINE_RE);
  return parts.map((part, idx) => {
    if (!part) return null;
    const key = `${keyPrefix}-${idx}`;

    if (part.startsWith("`") && part.endsWith("`") && part.length >= 2) {
      return <code key={key}>{part.slice(1, -1)}</code>;
    }

    if (part.startsWith("[")) {
      const m = part.match(/^\[([^\]]+)\]\((https?:\/\/[^\s)]+|mailto:[^\s)]+)\)$/);
      if (m) {
        return (
          <a key={key} href={m[2]} target="_blank" rel="noopener noreferrer">
            {renderInline(m[1], `${key}-a`)}
          </a>
        );
      }
    }

    if (part.startsWith("***") && part.endsWith("***") && part.length > 6) {
      return (
        <strong key={key}>
          <em>{renderInline(part.slice(3, -3), `${key}-bi`)}</em>
        </strong>
      );
    }

    if (
      ((part.startsWith("**") && part.endsWith("**")) ||
        (part.startsWith("__") && part.endsWith("__"))) &&
      part.length > 4
    ) {
      return <strong key={key}>{renderInline(part.slice(2, -2), `${key}-b`)}</strong>;
    }

    if (part.startsWith("~~") && part.endsWith("~~") && part.length > 4) {
      return <del key={key}>{renderInline(part.slice(2, -2), `${key}-s`)}</del>;
    }

    if (part.startsWith("*") && part.endsWith("*") && part.length > 2) {
      return <em key={key}>{renderInline(part.slice(1, -1), `${key}-i`)}</em>;
    }

    return <Fragment key={key}>{part}</Fragment>;
  });
}

function renderTextBlocks(segment, keyPrefix, isLastSegment, streaming) {
  const lines = segment.split("\n");
  const nodes = [];
  let paraLines = [];
  let listType = null;
  let listItems = [];

  const flushPara = (isFinal = false) => {
    if (!paraLines.length) return;
    const idx = nodes.length;
    nodes.push(
      <p key={`${keyPrefix}-p-${idx}`}>
        {paraLines.map((line, i) => (
          <Fragment key={i}>
            {i > 0 && <br />}
            {renderInline(line, `${keyPrefix}-p-${idx}-${i}`)}
          </Fragment>
        ))}
        {isFinal && streaming && <span className="stream-cursor" />}
      </p>
    );
    paraLines = [];
  };

  const flushList = (isFinal = false) => {
    if (!listItems.length) return;
    const idx = nodes.length;
    const Tag = listType === "ol" ? "ol" : "ul";
    nodes.push(
      <Tag key={`${keyPrefix}-${listType}-${idx}`}>
        {listItems.map((item, i) => (
          <li key={i}>
            {renderInline(item, `${keyPrefix}-li-${idx}-${i}`)}
            {isFinal && streaming && i === listItems.length - 1 && (
              <span className="stream-cursor" />
            )}
          </li>
        ))}
      </Tag>
    );
    listType = null;
    listItems = [];
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    if (!line.trim()) {
      flushPara(false);
      flushList(false);
      continue;
    }

    const headingMatch = line.match(/^(#{1,6})\s+(.+)$/);
    if (headingMatch) {
      flushPara(false);
      flushList(false);
      const idx = nodes.length;
      nodes.push(
        <div key={`${keyPrefix}-h-${idx}`} className="md-heading">
          {renderInline(headingMatch[2], `${keyPrefix}-h-${idx}`)}
        </div>
      );
      continue;
    }

    const ulMatch = line.match(/^\s*[-*+]\s+(.+)$/);
    if (ulMatch) {
      flushPara(false);
      if (listType && listType !== "ul") flushList(false);
      listType = "ul";
      listItems.push(ulMatch[1]);
      continue;
    }

    const olMatch = line.match(/^\s*\d+\.\s+(.+)$/);
    if (olMatch) {
      flushPara(false);
      if (listType && listType !== "ol") flushList(false);
      listType = "ol";
      listItems.push(olMatch[1]);
      continue;
    }

    flushList(false);
    paraLines.push(line);
  }

  flushPara(isLastSegment);
  flushList(isLastSegment);

  return { nodes, hasCursorTarget: isLastSegment && nodes.length > 0 && (paraLines.length === 0 && listItems.length === 0) };
}

function CodeBlock({ lang = "", code = "" }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      /* clipboard tidak tersedia */
    }
  };

  return (
    <div className="md-code-wrap">
      <div className="md-code-header">
        <span className="md-code-lang">{lang || "code"}</span>
        <button
          type="button"
          className="md-code-copy"
          onClick={handleCopy}
          aria-label="Salin kode"
        >
          <i
            className={`bi ${copied ? "bi-check2" : "bi-clipboard"}`}
            aria-hidden="true"
          />
          <span>{copied ? "Tersalin" : "Salin"}</span>
        </button>
      </div>
      <pre className="md-code-block">
        <code>{code}</code>
      </pre>
    </div>
  );
}

export default function MarkdownContent({
  text = "",
  streaming = false,
  thinking = false,
}) {
  const raw = String(text || "").replace(/\r\n/g, "\n");
  const normalized = stripThinking(raw);

  if (!normalized) {
    if (streaming && (thinking || /<(think|thought|reasoning)>/i.test(raw))) {
      return (
        <div className="md-content">
          <span className="thinking-indicator">Sedang berpikir…</span>
          <span className="stream-cursor" />
        </div>
      );
    }
    return (
      <div className="md-content">
        {streaming && <span className="stream-cursor" />}
      </div>
    );
  }

  // Pisahkan fenced code blocks (termasuk yang belum tertutup saat streaming)
  const segments = [];
  const fenceRe = /```([^\n`]*)\n?([\s\S]*?)(?:```|$)/g;
  let lastIndex = 0;
  let match;

  while ((match = fenceRe.exec(normalized)) !== null) {
    if (match.index > lastIndex) {
      segments.push({ type: "text", value: normalized.slice(lastIndex, match.index) });
    }
    segments.push({
      type: "code",
      lang: (match[1] || "").trim(),
      value: match[2].replace(/\n$/, ""),
    });
    lastIndex = fenceRe.lastIndex;
  }
  if (lastIndex < normalized.length) {
    segments.push({ type: "text", value: normalized.slice(lastIndex) });
  }

  const lastSeg = segments[segments.length - 1];
  const lastIsCode = lastSeg?.type === "code";

  return (
    <div className="md-content">
      {segments.map((seg, i) => {
        const isLast = i === segments.length - 1;
        if (seg.type === "code") {
          return (
            <CodeBlock
              key={`seg-${i}`}
              lang={seg.lang}
              code={seg.value}
            />
          );
        }
        const { nodes } = renderTextBlocks(seg.value, `seg-${i}`, isLast, streaming);
        return <Fragment key={`seg-${i}`}>{nodes}</Fragment>;
      })}
      {streaming && lastIsCode && <span className="stream-cursor" />}
    </div>
  );
}
