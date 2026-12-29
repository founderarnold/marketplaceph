import type { Fact } from "@/lib/industries";

/** Label and value pairs from lib/industries.ts, for the listing page and the store page. */
export function FactList({ facts }: { facts: Fact[] }) {
  return (
    <dl className="grid gap-x-4 gap-y-3 text-sm sm:grid-cols-2" data-facts>
      {facts.map((f) => (
        <div key={f.key} className={f.value.length > 60 ? "sm:col-span-2" : undefined}>
          <dt className="text-muted-foreground">{f.label}</dt>
          <dd className="whitespace-pre-line break-words font-semibold">
            {f.href ? <a href={f.href} target="_blank" rel="noopener noreferrer nofollow" className="text-brand underline">{f.value}</a> : f.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}
