export function SectionHeading({ eyebrow, title, children, align = "left" }: {
  eyebrow?: string; title: string; children?: React.ReactNode; align?: "left" | "center";
}) {
  return (
    <div className={`mb-10 max-w-2xl space-y-3 ${align === "center" ? "mx-auto text-center" : ""}`}>
      {eyebrow && <p className="eyebrow">{eyebrow}</p>}
      <h2 className="text-3xl sm:text-4xl">{title}</h2>
      {children && <div className="text-bone-300 leading-relaxed">{children}</div>}
    </div>
  );
}
