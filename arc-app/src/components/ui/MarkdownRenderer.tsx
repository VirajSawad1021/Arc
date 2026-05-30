'use client';
/**
 * MarkdownRenderer — lightweight markdown-to-JSX renderer with no external deps.
 * Supports: **bold**, *italic*, `code`, ### headers, - bullet lists,
 *           1. numbered lists, blank-line paragraphs, > blockquotes.
 */
import React from 'react';

interface Props {
  content: string;
  className?: string;
}

function renderInline(text: string): React.ReactNode[] {
  // Split on **bold**, *italic*, `code`
  const tokens: React.ReactNode[] = [];
  const regex = /(\*\*(.+?)\*\*|\*(.+?)\*|`(.+?)`)/g;
  let last = 0;
  let match: RegExpExecArray | null;
  let key = 0;
  while ((match = regex.exec(text)) !== null) {
    if (match.index > last) tokens.push(text.slice(last, match.index));
    if (match[2] !== undefined) {
      tokens.push(<strong key={key++} className="font-semibold">{match[2]}</strong>);
    } else if (match[3] !== undefined) {
      tokens.push(<em key={key++} className="italic">{match[3]}</em>);
    } else if (match[4] !== undefined) {
      tokens.push(
        <code key={key++} className="bg-[#F0EEF8] text-[#5B4EFF] text-[0.85em] px-1 py-0.5 rounded font-mono">
          {match[4]}
        </code>
      );
    }
    last = match.index + match[0].length;
  }
  if (last < text.length) tokens.push(text.slice(last));
  return tokens;
}

export default function MarkdownRenderer({ content, className = '' }: Props) {
  const lines = content.split('\n');
  const elements: React.ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    // Heading h1-h4
    const headingMatch = line.match(/^(#{1,4})\s+(.*)/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const text = headingMatch[2];
      const baseClass = 'font-bold text-[#1A1917] mt-3 mb-1';
      const sizeClass = level === 1 ? 'text-base' : level === 2 ? 'text-sm' : 'text-xs';
      elements.push(
        React.createElement(
          `h${level}` as 'h1' | 'h2' | 'h3' | 'h4',
          { key: i, className: `${baseClass} ${sizeClass}` },
          ...renderInline(text)
        )
      );
      i++;
      continue;
    }

    // Blockquote
    if (line.startsWith('> ')) {
      elements.push(
        <blockquote key={i} className="border-l-2 border-[#5B4EFF]/30 pl-3 my-1.5 text-[#6B6860] italic text-sm">
          {renderInline(line.slice(2))}
        </blockquote>
      );
      i++;
      continue;
    }

    // Unordered list — collect consecutive bullet lines
    if (/^[\*\-]\s/.test(line)) {
      const items: React.ReactNode[] = [];
      while (i < lines.length && /^[\*\-]\s/.test(lines[i])) {
        items.push(
          <li key={i} className="flex gap-1.5 items-start">
            <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-[#5B4EFF]/50 flex-shrink-0" />
            <span>{renderInline(lines[i].replace(/^[\*\-]\s/, ''))}</span>
          </li>
        );
        i++;
      }
      elements.push(
        <ul key={`ul-${i}`} className="my-1.5 flex flex-col gap-0.5 text-sm text-[#1A1917]">
          {items}
        </ul>
      );
      continue;
    }

    // Ordered list
    if (/^\d+\.\s/.test(line)) {
      const items: React.ReactNode[] = [];
      let num = 1;
      while (i < lines.length && /^\d+\.\s/.test(lines[i])) {
        items.push(
          <li key={i} className="flex gap-2 items-start">
            <span className="flex-shrink-0 w-4 text-right text-[#9B9994] text-xs mt-0.5">{num}.</span>
            <span>{renderInline(lines[i].replace(/^\d+\.\s/, ''))}</span>
          </li>
        );
        i++;
        num++;
      }
      elements.push(
        <ol key={`ol-${i}`} className="my-1.5 flex flex-col gap-0.5 text-sm text-[#1A1917]">
          {items}
        </ol>
      );
      continue;
    }

    // Horizontal rule
    if (/^[-*_]{3,}$/.test(line.trim())) {
      elements.push(<hr key={i} className="border-[#E8E5DF] my-2" />);
      i++;
      continue;
    }

    // Empty line — paragraph separator (skip)
    if (line.trim() === '') {
      i++;
      continue;
    }

    // Regular paragraph
    elements.push(
      <p key={i} className="text-sm text-[#1A1917] leading-relaxed">
        {renderInline(line)}
      </p>
    );
    i++;
  }

  return <div className={`space-y-1 ${className}`}>{elements}</div>;
}
