import { LibrarySkeleton } from "@/components/ui/library/LibraryUI";

export default function RootLoading() {
  return (
    <div className="space-y-6 px-4 py-6 sm:px-6 sm:py-8">
      <LibrarySkeleton className="h-64 w-full" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 8 }).map((_, idx) => (
          <LibrarySkeleton key={idx} className="h-56 w-full" />
        ))}
      </div>
    </div>
  );
}
