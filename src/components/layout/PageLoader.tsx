import Paw from "@/components/brand/Paw";

const PageLoader = () => (
  <div className="grid min-h-[50vh] place-items-center" role="status" aria-label="Loading">
    <div className="flex gap-2">
      {[0, 1, 2].map((i) => (
        <Paw key={i} className="h-5 w-5 animate-paw-bob text-petal" />
      ))}
    </div>
  </div>
);

export default PageLoader;
