"use client";

import { memo, useState } from "react";
import MarkdownContent from "./markdown-content";
import { stripThinking } from "@/lib/strip-markdown";

const MessageItem = memo(function MessageItem({
  message,
  grouped = false,
  isLastAssistant = false,
  isStreaming = false,
  onRegenerate,
}) {
  const [copied, setCopied] = useState(false);

  const roleClass =
    message.role === "user"
      ? "user"
      : message.role === "error"
        ? "error"
        : "assistant";

  const cleanText =
    message.role === "assistant" ? stripThinking(message.content) : "";
  const showActions =
    message.role === "assistant" && !isStreaming && cleanText.length > 0;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(cleanText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard tidak tersedia */
    }
  };

  return (
    <div className={`message ${roleClass}${grouped ? " grouped" : ""}`}>
      {message.images?.length > 0 && (
        <div>
          {message.images.map((src, j) => (
            <img key={j} src={src} alt={`lampiran ${j}`} />
          ))}
        </div>
      )}

      {message.role === "assistant" ? (
        <MarkdownContent
          text={message.content}
          streaming={isStreaming}
          thinking={Boolean(message.thinking)}
        />
      ) : (
        message.content
      )}

      {showActions && (
        <div className="msg-actions">
          <button
            type="button"
            className="msg-action-btn"
            onClick={handleCopy}
            title="Salin jawaban"
            aria-label="Salin jawaban"
          >
            <i
              className={`bi ${copied ? "bi-check2" : "bi-clipboard"}`}
              aria-hidden="true"
            />
            <span>{copied ? "Tersalin" : "Salin"}</span>
          </button>
          {isLastAssistant && onRegenerate && (
            <button
              type="button"
              className="msg-action-btn"
              onClick={onRegenerate}
              title="Buat ulang jawaban"
              aria-label="Buat ulang jawaban"
            >
              <i className="bi bi-arrow-clockwise" aria-hidden="true" />
              <span>Ulangi</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
});

export default MessageItem;
