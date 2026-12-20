// CGI mark + name. `parts` renders the mark as 10 stacked layers (sprite /brand/mark_parts.webp) so the
// opening can assemble it; otherwise it's the single mark image. Both draw the same pixels.
export function Lockup({ parts, className = "" }: { parts?: boolean; className?: string }) {
  return (
    <div className={`cgi-lock ${className}`}>
      <span className={`cgi-mark${parts ? " cgi-parts" : ""}`}>
        {parts && Array.from({ length: 10 }, (_, k) => <i key={k} className={`mp mp-${k}`} />)}
      </span>
      <span className="cgi-name"><b>CGI</b> Homeschool</span>
    </div>
  );
}
