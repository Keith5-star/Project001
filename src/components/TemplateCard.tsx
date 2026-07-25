import Link from "next/link";

interface TemplateCardProps {
  id: string;
  name: string;
  previewImageUrl: string | null;
  compact?: boolean;
}

export default function TemplateCard({ id, name, previewImageUrl, compact }: TemplateCardProps) {
  return (
    <div className="group relative bg-slate-900 border border-white/5 rounded-2xl overflow-hidden hover:border-lime-400/30 transition duration-300 flex flex-col h-full shadow-lg">
      <div className={`relative w-full bg-slate-950 overflow-hidden border-b border-white/5 ${compact ? "aspect-[4/3]" : "aspect-[3/2]"}`}>
        {previewImageUrl ? (
          <img
            src={previewImageUrl}
            alt={name}
            className="w-full h-full object-cover object-center group-hover:scale-[1.03] transition duration-500"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-slate-900 text-slate-500 text-sm">
            No Preview
          </div>
        )}
      </div>

      <div className="p-5 flex flex-col flex-grow gap-4">
        <h3 className="font-bold text-white leading-snug group-hover:text-lime-400 transition">
          {name}
        </h3>
        <Link
          href={`/template/${id}`}
          className="mt-auto w-full flex items-center justify-center gap-2 bg-lime-400 hover:bg-lime-300 text-slate-950 text-sm font-bold py-3 rounded-xl transition"
        >
          <ZapIcon />
          Use Template
        </Link>
      </div>
    </div>
  );
}

function ZapIcon() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-4 h-4">
      <path fillRule="evenodd" d="M14.615 1.595a.75.75 0 01.359.852L12.982 9.75h7.268a.75.75 0 01.548 1.262l-10.5 11.25a.75.75 0 01-1.272-.71l1.992-7.302H3.75a.75.75 0 01-.548-1.262l10.5-11.25a.75.75 0 01.913-.143z" clipRule="evenodd" />
    </svg>
  );
}
